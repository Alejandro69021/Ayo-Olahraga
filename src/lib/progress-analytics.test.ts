import { describe, expect, it } from "vitest";
import type { WorkoutSessionPayload } from "./offline-storage";
import {
  computeConsistencyAndStreak,
  computeMonthlyReport,
  computeMuscleDistribution,
  computeYearInReview,
  getExercisePerformanceHistory,
  listLoggedExercises,
} from "./progress-analytics";
import { computeWeightDeltaKg } from "./body-measurements";

const DAY_MS = 24 * 60 * 60 * 1000;

function makeSession(
  id: string,
  endedAt: number,
  volumeKg: number,
  exerciseId: string,
  weight: number,
  reps: number,
  primaryMuscle: string = "CHEST",
  prsBroken: number = 0
): WorkoutSessionPayload {
  return {
    id,
    title: "Sesi Uji",
    startedAt: endedAt - 2400_000,
    endedAt,
    durationSeconds: 2400,
    totalVolumeKg: volumeKg,
    totalReps: reps * 3,
    prsBroken,
    synced: false,
    exercises: [
      {
        id: exerciseId,
        name: exerciseId,
        primaryMuscle,
        sets: [1, 2, 3].map((n) => ({
          id: n,
          exerciseId,
          exerciseName: exerciseId,
          setNumber: n,
          weight,
          reps,
          completed: true,
          timestamp: endedAt,
        })),
      },
    ],
  };
}

describe("progress-analytics", () => {
  it("menghitung streak minggu aktif dan kalender 4 minggu rata Senin-Minggu", () => {
    const now = new Date(2026, 11, 3, 18, 0, 0).getTime(); // Kamis 3 Des 2026
    const s1 = makeSession("s1", now - 14 * DAY_MS, 2000, "bb-bench-press", 50, 8);
    const s2 = makeSession("s2", now - 7 * DAY_MS, 2200, "bb-bench-press", 55, 8);
    const s3 = makeSession("s3", now - 1 * DAY_MS, 2400, "bb-bench-press", 60, 8);

    const summary = computeConsistencyAndStreak([s1, s2, s3], now);
    expect(summary.currentWeekStreak).toBe(3);
    expect(summary.longestWeekStreak).toBe(3);
    expect(summary.activeDaysLast28).toHaveLength(28);
    expect(summary.sessionsLast28).toBe(3);
    expect(summary.totalSets).toBe(9);
    // Pastikan sel pertama adalah hari Senin
    const firstDate = new Date(summary.activeDaysLast28[0].dateKey + "T00:00:00");
    expect(firstDate.getDay()).toBe(1);
  });

  it("membangun tren performa gerakan, mendeteksi bodyweight dominan, dan menghitung delta e1RM", () => {
    const t1 = new Date(2026, 10, 10).getTime();
    const t2 = new Date(2026, 10, 20).getTime();
    const sessions = [
      makeSession("s1", t1, 1500, "bb-bench-press", 60, 8),
      makeSession("s2", t2, 1950, "bb-bench-press", 65, 10),
      makeSession("s3", t2, 0, "bw-pushup", 0, 20),
    ];

    const list = listLoggedExercises(sessions);
    expect(list[0].id).toBe("bb-bench-press");

    const perf = getExercisePerformanceHistory("bb-bench-press", sessions);
    expect(perf.isBodyweightDominant).toBe(false);
    expect(perf.allTimeBestWeightKg).toBe(65);
    expect(perf.deltaE1RM).toBeGreaterThan(0);

    const bwPerf = getExercisePerformanceHistory("bw-pushup", sessions);
    expect(bwPerf.isBodyweightDominant).toBe(true);
    expect(bwPerf.allTimeBestReps).toBe(20);
  });

  it("menghitung laporan bulanan, distribusi otot, dan ringkasan tahunan", () => {
    const nov = new Date(2026, 10, 15).getTime();
    const dec1 = new Date(2026, 11, 2).getTime();
    const dec2 = new Date(2026, 11, 3).getTime();
    const sessions = [
      makeSession("n1", nov, 2000, "bb-bench-press", 60, 8, "CHEST", 0),
      makeSession("d1", dec1, 2500, "bb-bench-press", 62.5, 8, "CHEST", 1),
      makeSession("d2", dec2, 2500, "bb-back-squat", 80, 8, "QUADRICEPS", 1),
    ];

    const report = computeMonthlyReport(sessions, 2026, 11, dec2);
    expect(report.isCurrentOngoingMonth).toBe(true);
    expect(report.sessionsCount).toBe(2);
    expect(report.prevMonthSessionsCount).toBe(1);
    expect(report.totalVolumeKg).toBe(5000);
    expect(report.prsBroken).toBe(2);

    const dist = computeMuscleDistribution(sessions);
    expect(dist.totalSets).toBe(9);
    expect(dist.items[0].muscle).toBe("CHEST");
    expect(dist.items[0].pct).toBe(67);

    const yearSummary = computeYearInReview(sessions, 2026);
    expect(yearSummary.totalSessions).toBe(3);
    expect(yearSummary.totalTons).toBe(7);
    expect(yearSummary.favoriteExerciseCount).toBe(2);
  });

  it("menghitung selisih berat badan dari entri ukuran tubuh", () => {
    const delta = computeWeightDeltaKg([
      { id: "b2", dateMs: 2000, weightKg: 71.5 },
      { id: "b1", dateMs: 1000, weightKg: 70.0 },
    ]);
    expect(delta).toBe(1.5);
  });
});
