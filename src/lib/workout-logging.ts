import type { WorkoutSessionPayload, WorkoutSetType } from "./offline-storage";

export const SET_TYPE_ORDER: readonly WorkoutSetType[] = [
  "working",
  "warmup",
  "drop",
  "failure",
];

export const SET_TYPE_META: Record<
  WorkoutSetType,
  { short: string; label: string }
> = {
  working: { short: "SET", label: "Set Kerja" },
  warmup: { short: "W", label: "Pemanasan" },
  drop: { short: "D", label: "Drop Set" },
  failure: { short: "F", label: "Failure" },
};

export function cycleSetType(current?: WorkoutSetType): WorkoutSetType {
  const safe = current ?? "working";
  const idx = SET_TYPE_ORDER.indexOf(safe);
  return SET_TYPE_ORDER[(idx + 1) % SET_TYPE_ORDER.length];
}

export interface PreviousSetSnapshot {
  weight: number;
  reps: number;
  setType: WorkoutSetType;
}

export interface PreviousExerciseLog {
  sets: PreviousSetSnapshot[];
  note?: string;
  endedAt: number;
}

/** Ambil catatan set & catatan gerakan dari sesi terakhir yang memiliki set selesai untuk gerakan ini. */
export function getPreviousExerciseLog(
  exerciseId: string,
  sessions: readonly WorkoutSessionPayload[]
): PreviousExerciseLog | null {
  if (!sessions || sessions.length === 0) return null;

  const sorted = [...sessions].sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));
  for (const sess of sorted) {
    const match = sess.exercises?.find((e) => e.id === exerciseId);
    if (!match) continue;
    const completed = match.sets.filter((s) => s.completed);
    if (completed.length === 0) continue;
    return {
      sets: completed.map((s) => ({
        weight: Number(s.weight) || 0,
        reps: Number(s.reps) || 0,
        setType: s.setType ?? "working",
      })),
      note: match.note,
      endedAt: sess.endedAt || sess.startedAt || 0,
    };
  }
  return null;
}

export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export interface HistoricalExerciseBests {
  hasHistory: boolean;
  bestWeightKg: number;
  bestE1RM: number;
  bestReps: number;
}

/** Hitung rekor historis terbaik dari semua sesi selesai non-pemanasan untuk satu gerakan. */
export function getHistoricalExerciseBests(
  exerciseId: string,
  sessions: readonly WorkoutSessionPayload[]
): HistoricalExerciseBests {
  let hasHistory = false;
  let bestWeightKg = 0;
  let bestE1RM = 0;
  let bestReps = 0;

  for (const sess of sessions) {
    const match = sess.exercises?.find((e) => e.id === exerciseId);
    if (!match) continue;
    for (const s of match.sets) {
      if (!s.completed || s.setType === "warmup") continue;
      hasHistory = true;
      const w = Number(s.weight) || 0;
      const r = Number(s.reps) || 0;
      if (w > bestWeightKg) bestWeightKg = w;
      if (r > bestReps) bestReps = r;
      const e1rm = estimateOneRepMax(w, r);
      if (e1rm > bestE1RM) bestE1RM = e1rm;
    }
  }

  return { hasHistory, bestWeightKg, bestE1RM, bestReps };
}

export interface LivePRResult {
  kind: "weight" | "e1rm" | "reps";
  headline: string;
}

/** Deteksi rekor baru secara real-time saat satu set ditandai selesai. */
export function detectLivePersonalRecord(
  exerciseId: string,
  candidate: { weight: number; reps: number; setType?: WorkoutSetType },
  sessions: readonly WorkoutSessionPayload[],
  earlierCompletedInCurrentSession: ReadonlyArray<{
    weight: number;
    reps: number;
    setType?: WorkoutSetType;
  }> = []
): LivePRResult | null {
  if (candidate.setType === "warmup") return null;
  const w = Number(candidate.weight) || 0;
  const r = Number(candidate.reps) || 0;
  if (r <= 0) return null;

  const hist = getHistoricalExerciseBests(exerciseId, sessions);
  if (!hist.hasHistory) return null;

  let prevBestWeight = hist.bestWeightKg;
  let prevBestE1RM = hist.bestE1RM;
  let prevBestReps = hist.bestReps;

  for (const prior of earlierCompletedInCurrentSession) {
    if (prior.setType === "warmup") continue;
    const pw = Number(prior.weight) || 0;
    const pr = Number(prior.reps) || 0;
    if (pw > prevBestWeight) prevBestWeight = pw;
    if (pr > prevBestReps) prevBestReps = pr;
    const pe1rm = estimateOneRepMax(pw, pr);
    if (pe1rm > prevBestE1RM) prevBestE1RM = pe1rm;
  }

  if (w > 0 && w > prevBestWeight) {
    return {
      kind: "weight",
      headline: `Rekor beban baru: ${w} kg × ${r}`,
    };
  }

  const curE1RM = estimateOneRepMax(w, r);
  if (w > 0 && curE1RM > prevBestE1RM) {
    return {
      kind: "e1rm",
      headline: `Rekor estimasi 1RM baru: ${curE1RM} kg`,
    };
  }

  if (prevBestWeight === 0 && w === 0 && r > prevBestReps) {
    return {
      kind: "reps",
      headline: `Rekor repetisi baru: ${r} rep`,
    };
  }

  return null;
}

export const STANDARD_PLATES_KG = [20, 15, 10, 5, 2.5, 1.25] as const;

export interface PlateSideResult {
  perSide: Array<{ weight: number; count: number }>;
  achievableWeightKg: number;
  remainderPerSideKg: number;
  barOnly: boolean;
}

/** Hitung kombinasi piringan beban per sisi barbel dari target beban total. */
export function calculateBarbellPlates(
  targetWeightKg: number,
  barWeightKg: number = 20,
  plates: readonly number[] = STANDARD_PLATES_KG
): PlateSideResult {
  const safeTarget = Math.max(0, Number(targetWeightKg) || 0);
  const safeBar = Math.max(0, Number(barWeightKg) || 0);

  if (safeTarget <= safeBar) {
    return {
      perSide: [],
      achievableWeightKg: safeBar,
      remainderPerSideKg: 0,
      barOnly: true,
    };
  }

  let remaining = Math.round(((safeTarget - safeBar) / 2) * 100) / 100;
  const perSide: Array<{ weight: number; count: number }> = [];
  let loadedPerSide = 0;

  for (const plate of plates) {
    if (plate <= 0) continue;
    const count = Math.floor((remaining + 1e-6) / plate);
    if (count > 0) {
      perSide.push({ weight: plate, count });
      loadedPerSide = Math.round((loadedPerSide + count * plate) * 100) / 100;
      remaining = Math.round((remaining - count * plate) * 100) / 100;
    }
  }

  const achievableWeightKg =
    Math.round((safeBar + loadedPerSide * 2) * 100) / 100;

  return {
    perSide,
    achievableWeightKg,
    remainderPerSideKg: remaining,
    barOnly: perSide.length === 0,
  };
}

export interface WarmupSetPlan {
  weight: number;
  reps: number;
  setType: "warmup";
}

function roundToHalfStep(value: number, step: number = 2.5): number {
  return Math.max(step, Math.round(value / step) * step);
}

/** Susun set pemanasan progresif berdasarkan beban kerja utama. */
export function generateWarmupSets(
  workingWeightKg: number,
  minWeightKg: number = 20
): WarmupSetPlan[] {
  const target = Number(workingWeightKg) || 0;
  if (target <= 0) return [];

  const step = target < 20 ? 1 : 2.5;
  const floor = Math.min(target, Math.max(step, minWeightKg));

  if (target <= floor) {
    return [
      {
        weight: Math.max(step, roundToHalfStep(target * 0.5, step)),
        reps: 10,
        setType: "warmup",
      },
    ];
  }

  const rawScheme =
    target <= 40
      ? [
          { pct: 0.5, reps: 8 },
          { pct: 0.75, reps: 5 },
        ]
      : [
          { pct: 0.5, reps: 8 },
          { pct: 0.7, reps: 5 },
          { pct: 0.85, reps: 2 },
        ];

  const seen = new Set<number>();
  const result: WarmupSetPlan[] = [];

  for (const item of rawScheme) {
    const w = Math.min(
      target - step,
      Math.max(floor, roundToHalfStep(target * item.pct, step))
    );
    if (w <= 0 || w >= target || seen.has(w)) continue;
    seen.add(w);
    result.push({ weight: w, reps: item.reps, setType: "warmup" });
  }

  if (result.length === 0) {
    result.push({
      weight: Math.max(step, roundToHalfStep(target * 0.5, step)),
      reps: 8,
      setType: "warmup",
    });
  }

  return result;
}
