import fs from "fs";
import path from "path";

const violations = [];

const SECRET_RE =
  /(AIza[0-9A-Za-z_-]{30,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC )?PRIVATE KEY|postgres(?:ql)?:\/\/[^'"\s]+|mysql:\/\/[^'"\s]+|mongodb(?:\+srv)?:\/\/[^'"\s]+)/;
const NEXT_PUBLIC_SENSITIVE_RE =
  /NEXT_PUBLIC_[A-Z0-9_]*(?:SECRET|PRIVATE|PASSWORD|DATABASE|DB_URL|TOKEN|API_KEY)/;
const DYNAMIC_SQL_RE =
  /(?:SELECT|INSERT|UPDATE|DELETE|DROP|ALTER)\s+[^\n]*\$\{|\bsql\.raw\s*\(/i;
const UNSAFE_SINK_RE =
  /\b(?:eval|Function)\s*\(|document\.write\s*\(|\.(?:innerHTML|outerHTML)\s*=/;

function walk(dir, exts) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      results.push(...walk(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

for (const file of [...walk("src", [".ts", ".tsx", ".js", ".mjs"]), ...walk("public", [".js", ".json"])]) {
  const rel = file.split(path.sep).join("/");
  const lines = fs.readFileSync(file, "utf8").split("\n");
  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    if (SECRET_RE.test(line)) {
      violations.push(`[SECRET_LEAK] ${rel}:${lineNo} -> Potential hardcoded secret or DB URI`);
    }
    if (NEXT_PUBLIC_SENSITIVE_RE.test(line)) {
      violations.push(`[ENV_EXPOSURE] ${rel}:${lineNo} -> Sensitive NEXT_PUBLIC_ variable`);
    }
    if (DYNAMIC_SQL_RE.test(line)) {
      violations.push(`[SQL_INJECTION_RISK] ${rel}:${lineNo} -> Dynamic SQL interpolation or sql.raw`);
    }
    if (UNSAFE_SINK_RE.test(line)) {
      violations.push(`[XSS_SINK] ${rel}:${lineNo} -> Unsafe eval/innerHTML/document.write`);
    }
    if (rel.startsWith("src/app/api/") && /error\.(?:message|stack)/.test(line)) {
      violations.push(`[ERROR_LEAK] ${rel}:${lineNo} -> Raw error.message/stack returned in API route`);
    }
  });
}

// Check security headers in next.config.ts
const nextConfig = fs.existsSync("next.config.ts") ? fs.readFileSync("next.config.ts", "utf8") : "";
for (const reqHeader of [
  "poweredByHeader: false",
  "Content-Security-Policy",
  "X-Content-Type-Options",
  "X-Frame-Options",
  "Referrer-Policy",
  "Permissions-Policy",
]) {
  if (!nextConfig.includes(reqHeader)) {
    violations.push(`[MISSING_HEADER] next.config.ts -> Missing "${reqHeader}"`);
  }
}

// Check .gitignore protects .env*
const gitignore = fs.existsSync(".gitignore") ? fs.readFileSync(".gitignore", "utf8") : "";
if (!/^\.env\*/m.test(gitignore)) {
  violations.push(`[GITIGNORE] .gitignore -> Missing ".env*" rule`);
}

if (violations.length > 0) {
  console.error(`Security check FAILED (${violations.length} issues):`);
  for (const v of violations) console.error(" - " + v);
  process.exit(1);
}

console.log("Security check PASSED (0 leaks, 0 unsafe SQL/XSS sinks, all headers & .gitignore verified).");
