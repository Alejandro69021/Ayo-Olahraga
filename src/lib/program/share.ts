import { EXERCISES_DATABASE } from "@/data/exercises";
import {
  GOAL_LABEL_ID,
  type Goal,
  type Level,
  type PlannedExercise,
  type PlannedSession,
  type PlannedWeek,
  type ProgramPlan,
} from "./program-types";

const SHARE_PREFIX = "LOKCIN1_";
const VALID_EXERCISE_IDS = new Set(EXERCISES_DATABASE.map((e) => e.id));
const VALID_GOALS = new Set<Goal>(["otot", "diet", "kekuatan", "umum"]);
const VALID_LEVELS = new Set<Level>(["Pemula", "Menengah", "Lanjutan"]);

// Tuple padat per gerakan: [exerciseId, sets, repMin, repMax, targetRIR, restSeconds]
type CompactExerciseTuple = [string, number, number, number, number, number];
// Tuple sesi: [label, exercises[]]
type CompactSessionTuple = [string, CompactExerciseTuple[]];
// Tuple minggu: [weekIndex, isDeloadFlag, sessions[]]
type CompactWeekTuple = [number, 0 | 1, CompactSessionTuple[]];

interface CompactSharePayloadV1 {
  v: 1;
  n: string;
  g: Goal;
  l: Level;
  d: number;
  m: number;
  w: CompactWeekTuple[];
}

function toBase64Url(input: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(input, "utf8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
  }
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(encoded: string): string {
  const padded = encoded
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(encoded.length / 4) * 4, "=");
  if (typeof Buffer !== "undefined") {
    return Buffer.from(padded, "base64").toString("utf8");
  }
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

/** Ubah ProgramPlan menjadi kode berbagi ringkas yang aman untuk tautan URL maupun chat. */
export function encodeProgramShareCode(plan: ProgramPlan): string {
  const compact: CompactSharePayloadV1 = {
    v: 1,
    n: plan.name.replace(/\s*\([^)]*\)/g, "").slice(0, 80),
    g: plan.goal,
    l: plan.level,
    d: plan.daysPerWeek,
    m: plan.mesocycleWeeks,
    w: plan.weeks.map((week) => [
      week.weekIndex,
      week.isDeload ? 1 : 0,
      week.sessions.map((sess) => [
        sess.label.slice(0, 40),
        sess.exercises.map((ex) => [
          ex.exerciseId,
          ex.sets,
          ex.repMin,
          ex.repMax,
          ex.targetRIR,
          ex.restSeconds,
        ]),
      ]),
    ]),
  };

  return `${SHARE_PREFIX}${toBase64Url(JSON.stringify(compact))}`;
}

/** Bangun tautan berbagi lengkap menuju halaman /program?import=... */
export function buildProgramShareUrl(plan: ProgramPlan, origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/g, "");
  const code = encodeProgramShareCode(plan);
  return `${cleanOrigin}/program?import=${encodeURIComponent(code)}`;
}

function extractRawCode(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith(SHARE_PREFIX)) {
    return trimmed;
  }

  try {
    const parsedUrl = new URL(trimmed);
    const param = parsedUrl.searchParams.get("import");
    if (param && param.trim().startsWith(SHARE_PREFIX)) {
      return param.trim();
    }
  } catch {
    const idx = trimmed.indexOf(SHARE_PREFIX);
    if (idx >= 0) {
      const candidate = trimmed.slice(idx).split(/\s+/)[0];
      if (candidate.startsWith(SHARE_PREFIX)) return candidate;
    }
  }

  return null;
}

/** Dekode tautan atau kode berbagi menjadi ProgramPlan yang sudah divalidasi penuh. */
export function decodeProgramShareCode(codeOrUrl: string): ProgramPlan | null {
  const rawCode = extractRawCode(codeOrUrl);
  if (!rawCode) return null;

  try {
    const jsonText = fromBase64Url(rawCode.slice(SHARE_PREFIX.length));
    const parsed = JSON.parse(jsonText) as Partial<CompactSharePayloadV1>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.w) || parsed.w.length === 0) {
      return null;
    }

    const goal: Goal = VALID_GOALS.has(parsed.g as Goal) ? (parsed.g as Goal) : "otot";
    const level: Level = VALID_LEVELS.has(parsed.l as Level) ? (parsed.l as Level) : "Pemula";
    const daysPerWeek = clampInt(parsed.d, 2, 6, 3);
    const mesocycleWeeks = clampInt(parsed.m, 1, 8, parsed.w.length);

    const weeks: PlannedWeek[] = [];
    for (let wi = 0; wi < Math.min(parsed.w.length, 8); wi++) {
      const wTuple = parsed.w[wi];
      if (!Array.isArray(wTuple) || wTuple.length < 3 || !Array.isArray(wTuple[2])) {
        continue;
      }
      const weekIndex = clampInt(wTuple[0], 1, 8, wi + 1);
      const isDeload = wTuple[1] === 1;
      const sessions: PlannedSession[] = [];

      for (let si = 0; si < Math.min(wTuple[2].length, 7); si++) {
        const sTuple = wTuple[2][si];
        if (!Array.isArray(sTuple) || sTuple.length < 2 || !Array.isArray(sTuple[1])) {
          continue;
        }
        const label =
          typeof sTuple[0] === "string" && sTuple[0].trim().length > 0
            ? sTuple[0].trim().slice(0, 40)
            : `Sesi ${si + 1}`;

        const exercises: PlannedExercise[] = [];
        for (const eTuple of sTuple[1]) {
          if (!Array.isArray(eTuple) || eTuple.length < 6) continue;
          const exerciseId = typeof eTuple[0] === "string" ? eTuple[0] : "";
          if (!VALID_EXERCISE_IDS.has(exerciseId)) continue;
          const repMin = clampInt(eTuple[2], 1, 120, 8);
          const repMax = Math.max(repMin, clampInt(eTuple[3], 1, 180, 12));
          exercises.push({
            exerciseId,
            sets: clampInt(eTuple[1], 1, 10, 3),
            repMin,
            repMax,
            targetRIR: clampInt(eTuple[4], 0, 5, 2),
            restSeconds: clampInt(eTuple[5], 30, 300, 90),
          });
        }

        if (exercises.length > 0) {
          sessions.push({ label, exercises });
        }
      }

      if (sessions.length > 0) {
        weeks.push({ weekIndex, isDeload, sessions });
      }
    }

    if (weeks.length === 0) return null;

    const cleanName =
      typeof parsed.n === "string" && parsed.n.trim().length > 0
        ? parsed.n.trim().replace(/\s*\([^)]*\)/g, "").slice(0, 80)
        : `Program ${daysPerWeek} Hari · ${GOAL_LABEL_ID[goal]}`;

    return {
      id: `shared-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      name: cleanName,
      goal,
      level,
      daysPerWeek,
      mesocycleWeeks,
      weeks,
      rationale: [
        `Program ini diimpor dari tautan berbagi LOKCIN dengan struktur ${daysPerWeek} hari per minggu selama ${mesocycleWeeks} minggu.`,
      ],
      warnings: [],
    };
  } catch {
    return null;
  }
}
