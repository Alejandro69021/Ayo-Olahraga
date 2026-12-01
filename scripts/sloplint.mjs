#!/usr/bin/env node
/**
 * sloplint.mjs — Guardrail Anti-AI-Slop untuk Ayo Olahraga
 * Memeriksa aturan DESIGN_RULES.md di seluruh src/app/ dan src/components/.
 */
import fs from "node:fs";
import path from "node:path";

const ROOTS = ["src/app", "src/components"];
const EXTENSIONS = new Set([".tsx", ".ts", ".css"]);

const RULES = [
  {
    id: "no-ui-emoji",
    message: "Dilarang menggunakan emoji di komponen UI; gunakan lucide-react.",
    pattern: /[\p{Extended_Pictographic}]/u,
  },
  {
    id: "no-neon-glow",
    message: "Dilarang menggunakan neon glow / colored shadow.",
    pattern:
      /shadow-\[#DFFF00\]|shadow-lime-|shadow-amber-|shadow-orange-|drop-shadow-\[0_0_/,
  },
  {
    id: "no-heavy-blur",
    message: "Dilarang menggunakan backdrop-blur-md/lg/xl (glassmorphism berat).",
    pattern: /backdrop-blur-(md|lg|xl|2xl|3xl)/,
  },
  {
    id: "no-gradient-soup",
    message: "Hindari bg-gradient-to-* pada komponen UI; gunakan surface solid.",
    pattern: /bg-gradient-to-(r|l|t|b|tr|tl|br|bl)/,
    allowLine: (line) => line.includes("pointer-events-none"),
  },
];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (EXTENSIONS.has(path.extname(entry.name))) {
      files.push(full);
    }
  }
  return files;
}

const violations = [];
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      for (const rule of RULES) {
        if (rule.pattern.test(line)) {
          if (rule.allowLine && rule.allowLine(line)) continue;
          violations.push({
            file: file.replace(/\\/g, "/"),
            line: idx + 1,
            rule: rule.id,
            message: rule.message,
            snippet: line.trim().slice(0, 100),
          });
        }
      }
    });
  }
}

if (violations.length === 0) {
  console.log("sloplint: 0 pelanggaran ditemukan. UI bersih sesuai DESIGN_RULES.md.");
  process.exit(0);
}

console.error(`sloplint: ${violations.length} pelanggaran ditemukan:\n`);
for (const v of violations) {
  console.error(`  [${v.rule}] ${v.file}:${v.line}`);
  console.error(`    ${v.message}`);
  console.error(`    > ${v.snippet}`);
}
process.exit(1);
