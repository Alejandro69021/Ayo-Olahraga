import { EXERCISES_DATABASE } from "@/data/exercises";
import { MUSCLE_LABEL_ID } from "@/lib/program/volume";
import type { MuscleKey } from "@/lib/program/program-types";
import type { WorkoutSessionPayload } from "./offline-storage";
import { estimateOneRepMax } from "./workout-logging";

const DAY_MS = 24 * 60 * 60 * 1000;
const EXERCISE_BY_ID = new Map(EXERCISES_DATABASE.map((e) => [e.id, e]));

function toLocalDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Kunci minggu berbasis hari Senin lokal agar streak dan grid kalender konsisten Senin–Minggu. */
function getMondayStartMs(ms: number): number {
  const d = new Date(ms);
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayOfWeek = d.getDay();
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  return midnight - diffToMonday * DAY_MS;
}

export interface ConsistencyDayCell {
  dateKey: string;
  dateLabel: string;
  dayNumber: number;
  count: number;
  totalVolumeKg: number;
  sessionTitles: string[];
  isToday: boolean;
  isFuture: boolean;
}

export interface ConsistencySummary {
  currentWeekStreak: number;
  longestWeekStreak: number;
  totalSessions: number;
  totalVolumeKg: number;
  totalSets: number;
  totalDurationMinutes: number;
  activeDaysLast28: ConsistencyDayCell[];
  sessionsLast28: number;
}

export function computeConsistencyAndStreak(
  sessions: readonly WorkoutSessionPayload[],
  nowMs: number = Date.now()
): ConsistencySummary {
  const dayMap = new Map<
    string,
    { count: number; totalVolumeKg: number; titles: string[] }
  >();
  const activeWeekStarts = new Set<number>();

  let totalVolumeKg = 0;
  let totalSets = 0;
  let totalDurationSec = 0;

  for (const s of sessions) {
    const ts = s.endedAt || s.startedAt || 0;
    const vol = Number(s.totalVolumeKg) || 0;
    if (ts > 0) {
      const key = toLocalDateKey(ts);
      const cur = dayMap.get(key) ?? { count: 0, totalVolumeKg: 0, titles: [] };
      cur.count += 1;
      cur.totalVolumeKg += vol;
      if (s.title) cur.titles.push(s.title);
      dayMap.set(key, cur);
      activeWeekStarts.add(getMondayStartMs(ts));
    }
    totalVolumeKg += vol;
    totalDurationSec += Number(s.durationSeconds) || 0;
    for (const ex of s.exercises ?? []) {
      for (const st of ex.sets ?? []) {
        if (st.completed) totalSets += 1;
      }
    }
  }

  // Hitung streak minggu aktif saat ini
  const thisMonday = getMondayStartMs(nowMs);
  const WEEK_MS = 7 * DAY_MS;
  let currentWeekStreak = 0;
  let cursor = activeWeekStarts.has(thisMonday)
    ? thisMonday
    : activeWeekStarts.has(thisMonday - WEEK_MS)
    ? thisMonday - WEEK_MS
    : -1;

  while (cursor > 0 && activeWeekStarts.has(cursor)) {
    currentWeekStreak += 1;
    cursor -= WEEK_MS;
  }

  // Hitung rekor streak minggu terpanjang
  const sortedWeeks = Array.from(activeWeekStarts).sort((a, b) => a - b);
  let longestWeekStreak = 0;
  let running = 0;
  for (let i = 0; i < sortedWeeks.length; i++) {
    if (i === 0 || Math.round((sortedWeeks[i] - sortedWeeks[i - 1]) / WEEK_MS) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestWeekStreak) longestWeekStreak = running;
  }

  // Grid 4 minggu penuh rata Senin–Minggu berakhir di Minggu minggu ini
  const todayDate = new Date(nowMs);
  const todayMidnight = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    todayDate.getDate()
  ).getTime();
  const todayKey = toLocalDateKey(todayMidnight);
  const gridStartMonday = thisMonday - 3 * WEEK_MS;

  const activeDaysLast28: ConsistencyDayCell[] = [];
  let sessionsLast28 = 0;
  for (let i = 0; i < 28; i++) {
    const cellMs = gridStartMonday + i * DAY_MS;
    const cellDate = new Date(cellMs);
    const key = toLocalDateKey(cellMs);
    const info = dayMap.get(key);
    const count = info?.count ?? 0;
    sessionsLast28 += count;
    activeDaysLast28.push({
      dateKey: key,
      dateLabel: cellDate.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
      }),
      dayNumber: cellDate.getDate(),
      count,
      totalVolumeKg: Math.round(info?.totalVolumeKg ?? 0),
      sessionTitles: info?.titles ?? [],
      isToday: key === todayKey,
      isFuture: cellMs > todayMidnight,
    });
  }

  return {
    currentWeekStreak,
    longestWeekStreak,
    totalSessions: sessions.length,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalSets,
    totalDurationMinutes: Math.round(totalDurationSec / 60),
    activeDaysLast28,
    sessionsLast28,
  };
}

export interface LoggedExerciseOption {
  id: string;
  name: string;
  sessionCount: number;
  lastTrainedMs: number;
  isBodyweight: boolean;
}

export function listLoggedExercises(
  sessions: readonly WorkoutSessionPayload[]
): LoggedExerciseOption[] {
  const map = new Map<string, LoggedExerciseOption>();

  for (const sess of sessions) {
    const ts = sess.endedAt || sess.startedAt || 0;
    for (const ex of sess.exercises ?? []) {
      const hasCompleted = (ex.sets ?? []).some((s) => s.completed);
      if (!hasCompleted) continue;
      const existing = map.get(ex.id);
      if (existing) {
        existing.sessionCount += 1;
        if (ts > existing.lastTrainedMs) existing.lastTrainedMs = ts;
      } else {
        const detail = EXERCISE_BY_ID.get(ex.id);
        map.set(ex.id, {
          id: ex.id,
          name: (detail?.name ?? ex.name ?? ex.id).replace(/\s*\([^)]*\)/g, ""),
          sessionCount: 1,
          lastTrainedMs: ts,
          isBodyweight: detail?.equipment === "bodyweight",
        });
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.sessionCount - a.sessionCount || b.lastTrainedMs - a.lastTrainedMs
  );
}

export interface ExercisePerformancePoint {
  dateMs: number;
  dateLabel: string;
  bestWeightKg: number;
  bestE1RM: number;
  sessionVolumeKg: number;
  bestReps: number;
}

export interface ExercisePerformanceSeries {
  exerciseId: string;
  isBodyweightDominant: boolean;
  points: ExercisePerformancePoint[];
  allTimeBestWeightKg: number;
  allTimeBestE1RM: number;
  allTimeBestReps: number;
  deltaE1RM: number;
}

export function getExercisePerformanceHistory(
  exerciseId: string,
  sessions: readonly WorkoutSessionPayload[]
): ExercisePerformanceSeries {
  const sorted = [...sessions].sort(
    (a, b) => (a.endedAt || a.startedAt || 0) - (b.endedAt || b.startedAt || 0)
  );

  const detail = EXERCISE_BY_ID.get(exerciseId);
  const points: ExercisePerformancePoint[] = [];
  let allTimeBestWeightKg = 0;
  let allTimeBestE1RM = 0;
  let allTimeBestReps = 0;

  for (const sess of sorted) {
    const match = sess.exercises?.find((e) => e.id === exerciseId);
    if (!match) continue;
    const validSets = (match.sets ?? []).filter(
      (s) => s.completed && s.setType !== "warmup"
    );
    if (validSets.length === 0) continue;

    let bestW = 0;
    let bestE1 = 0;
    let bestR = 0;
    let vol = 0;

    for (const s of validSets) {
      const w = Number(s.weight) || 0;
      const r = Number(s.reps) || 0;
      if (w > bestW) bestW = w;
      if (r > bestR) bestR = r;
      const e1 = estimateOneRepMax(w, r);
      if (e1 > bestE1) bestE1 = e1;
      vol += w * r;
    }

    if (bestW > allTimeBestWeightKg) allTimeBestWeightKg = bestW;
    if (bestE1 > allTimeBestE1RM) allTimeBestE1RM = bestE1;
    if (bestR > allTimeBestReps) allTimeBestReps = bestR;

    const ts = sess.endedAt || sess.startedAt || 0;
    const d = new Date(ts);
    const dateLabel = d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
    });

    points.push({
      dateMs: ts,
      dateLabel,
      bestWeightKg: bestW,
      bestE1RM: bestE1,
      sessionVolumeKg: Math.round(vol),
      bestReps: bestR,
    });
  }

  const latestPoint = points[points.length - 1];
  const isBodyweightDominant =
    (detail?.equipment === "bodyweight" && (latestPoint?.bestWeightKg ?? 0) === 0) ||
    allTimeBestWeightKg === 0;

  const deltaE1RM =
    points.length >= 2
      ? Math.round((points[points.length - 1].bestE1RM - points[0].bestE1RM) * 10) / 10
      : 0;

  return {
    exerciseId,
    isBodyweightDominant,
    points,
    allTimeBestWeightKg,
    allTimeBestE1RM,
    allTimeBestReps,
    deltaE1RM,
  };
}

export interface MonthlyMuscleStat {
  muscle: string;
  label: string;
  sets: number;
}

export interface MonthlyReportSummary {
  year: number;
  monthIndex: number;
  monthLabel: string;
  isCurrentOngoingMonth: boolean;
  sessionsCount: number;
  prevMonthSessionsCount: number;
  totalVolumeKg: number;
  prevMonthVolumeKg: number;
  totalSets: number;
  totalDurationMinutes: number;
  prsBroken: number;
  sessionsDelta: number;
  volumeDeltaPct: number | null;
  topMuscles: MonthlyMuscleStat[];
}

function summarizeMonthBucket(
  sessions: readonly WorkoutSessionPayload[],
  year: number,
  monthIndex: number
) {
  let sessionsCount = 0;
  let totalVolumeKg = 0;
  let totalSets = 0;
  let totalDurationSec = 0;
  let prsBroken = 0;
  const muscleSets = new Map<string, number>();

  for (const s of sessions) {
    const ts = s.endedAt || s.startedAt || 0;
    if (ts <= 0) continue;
    const d = new Date(ts);
    if (d.getFullYear() !== year || d.getMonth() !== monthIndex) continue;

    sessionsCount += 1;
    totalVolumeKg += Number(s.totalVolumeKg) || 0;
    totalDurationSec += Number(s.durationSeconds) || 0;
    prsBroken += Number(s.prsBroken) || 0;

    for (const ex of s.exercises ?? []) {
      const completedCount = (ex.sets ?? []).filter((st) => st.completed).length;
      if (completedCount === 0) continue;
      totalSets += completedCount;
      const primary = ex.primaryMuscle ?? EXERCISE_BY_ID.get(ex.id)?.primaryMuscle;
      if (primary) {
        muscleSets.set(primary, (muscleSets.get(primary) ?? 0) + completedCount);
      }
    }
  }

  const topMuscles: MonthlyMuscleStat[] = Array.from(muscleSets.entries())
    .map(([muscle, sets]) => ({
      muscle,
      label: MUSCLE_LABEL_ID[muscle as MuscleKey] ?? muscle,
      sets,
    }))
    .sort((a, b) => b.sets - a.sets)
    .slice(0, 5);

  return {
    sessionsCount,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalSets,
    totalDurationMinutes: Math.round(totalDurationSec / 60),
    prsBroken,
    topMuscles,
  };
}

export function computeMonthlyReport(
  sessions: readonly WorkoutSessionPayload[],
  year: number,
  monthIndex: number,
  nowMs: number = Date.now()
): MonthlyReportSummary {
  const cur = summarizeMonthBucket(sessions, year, monthIndex);
  const prevDate = new Date(year, monthIndex - 1, 1);
  const prev = summarizeMonthBucket(
    sessions,
    prevDate.getFullYear(),
    prevDate.getMonth()
  );

  const nowDate = new Date(nowMs);
  const isCurrentOngoingMonth =
    nowDate.getFullYear() === year && nowDate.getMonth() === monthIndex;

  const monthLabel = new Date(year, monthIndex, 1).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const sessionsDelta = cur.sessionsCount - prev.sessionsCount;
  const volumeDeltaPct =
    prev.totalVolumeKg > 0
      ? Math.round(((cur.totalVolumeKg - prev.totalVolumeKg) / prev.totalVolumeKg) * 100)
      : null;

  return {
    year,
    monthIndex,
    monthLabel,
    isCurrentOngoingMonth,
    ...cur,
    prevMonthSessionsCount: prev.sessionsCount,
    prevMonthVolumeKg: prev.totalVolumeKg,
    sessionsDelta,
    volumeDeltaPct,
  };
}

export interface MuscleDistributionItem {
  muscle: string;
  label: string;
  sets: number;
  pct: number;
}

export interface MuscleDistributionSummary {
  totalSets: number;
  items: MuscleDistributionItem[];
}

export function computeMuscleDistribution(
  sessions: readonly WorkoutSessionPayload[]
): MuscleDistributionSummary {
  const counts = new Map<string, number>();
  let totalSets = 0;

  for (const s of sessions) {
    for (const ex of s.exercises ?? []) {
      const done = (ex.sets ?? []).filter((st) => st.completed).length;
      if (done === 0) continue;
      const primary = ex.primaryMuscle ?? EXERCISE_BY_ID.get(ex.id)?.primaryMuscle;
      if (!primary) continue;
      counts.set(primary, (counts.get(primary) ?? 0) + done);
      totalSets += done;
    }
  }

  const items: MuscleDistributionItem[] = Array.from(counts.entries())
    .map(([muscle, sets]) => ({
      muscle,
      label: MUSCLE_LABEL_ID[muscle as MuscleKey] ?? muscle,
      sets,
      pct: totalSets > 0 ? Math.round((sets / totalSets) * 100) : 0,
    }))
    .sort((a, b) => b.sets - a.sets)
    .slice(0, 6);

  return { totalSets, items };
}

export interface YearInReviewSummary {
  year: number;
  totalSessions: number;
  totalSets: number;
  totalTons: number;
  totalDurationHours: number;
  totalPRs: number;
  favoriteExerciseName: string | null;
  favoriteExerciseCount: number;
}

export function computeYearInReview(
  sessions: readonly WorkoutSessionPayload[],
  year: number
): YearInReviewSummary {
  let totalSessions = 0;
  let totalSets = 0;
  let totalVolumeKg = 0;
  let totalDurationSec = 0;
  let totalPRs = 0;
  const exCounts = new Map<string, number>();

  for (const s of sessions) {
    const ts = s.endedAt || s.startedAt || 0;
    if (ts <= 0) continue;
    if (new Date(ts).getFullYear() !== year) continue;

    totalSessions += 1;
    totalVolumeKg += Number(s.totalVolumeKg) || 0;
    totalDurationSec += Number(s.durationSeconds) || 0;
    totalPRs += Number(s.prsBroken) || 0;

    for (const ex of s.exercises ?? []) {
      const done = (ex.sets ?? []).filter((st) => st.completed).length;
      if (done === 0) continue;
      totalSets += done;
      exCounts.set(ex.id, (exCounts.get(ex.id) ?? 0) + 1);
    }
  }

  let favoriteExerciseName: string | null = null;
  let favoriteExerciseCount = 0;
  for (const [exId, count] of exCounts.entries()) {
    if (count > favoriteExerciseCount) {
      favoriteExerciseCount = count;
      const detail = EXERCISE_BY_ID.get(exId);
      favoriteExerciseName = (detail?.name ?? exId).replace(/\s*\([^)]*\)/g, "");
    }
  }

  return {
    year,
    totalSessions,
    totalSets,
    totalTons: Math.round((totalVolumeKg / 1000) * 10) / 10,
    totalDurationHours: Math.round((totalDurationSec / 3600) * 10) / 10,
    totalPRs,
    favoriteExerciseName,
    favoriteExerciseCount,
  };
}
