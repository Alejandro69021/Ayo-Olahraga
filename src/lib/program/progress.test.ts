import { describe, it, expect } from "vitest";
import { computeProgramProgress, makeProgramSessionKey } from "./progress";
import type { ProgramPlan } from "./program-types";
import type { WorkoutSessionPayload } from "@/lib/offline-storage";

function makeSamplePlan(createdAt = 1000): ProgramPlan {
  return {
    id: "plan-1",
    createdAt,
    name: "Hipertrofi Upper/Lower",
    goal: "otot",
    level: "Menengah",
    daysPerWeek: 2,
    mesocycleWeeks: 2,
    rationale: [],
    warnings: [],
    weeks: [
      {
        weekIndex: 1,
        isDeload: false,
        sessions: [
          { label: "Upper A", exercises: [] },
          { label: "Lower A", exercises: [] },
        ],
      },
      {
        weekIndex: 2,
        isDeload: true,
        sessions: [
          { label: "Upper A", exercises: [] },
          { label: "Lower A", exercises: [] },
        ],
      },
    ],
  };
}

function makeLoggedSession(
  weekIndex: number,
  sessionLabel: string,
  endedAt = 2000
): WorkoutSessionPayload {
  return {
    id: `s-${weekIndex}-${sessionLabel}-${endedAt}`,
    title: `Minggu ${weekIndex} • ${sessionLabel}`,
    startedAt: endedAt - 1000,
    endedAt,
    durationSeconds: 1800,
    totalVolumeKg: 1200,
    totalReps: 80,
    prsBroken: 0,
    exercises: [],
    programContext: { weekIndex, sessionLabel },
    synced: false,
  };
}

describe("computeProgramProgress", () => {
  it("default ke Minggu 1 ketika belum ada sesi selesai", () => {
    const plan = makeSamplePlan(1000);
    const result = computeProgramProgress(plan, []);
    expect(result.currentWeekIndex).toBe(1);
    expect(result.totalCompletedSessions).toBe(0);
    expect(result.totalPlannedSessions).toBe(4);
    expect(result.percentComplete).toBe(0);
    expect(result.nextRecommendedSession).toEqual({ weekIndex: 1, sessionLabel: "Upper A" });
  });

  it("otomatis maju ke Minggu 2 ketika seluruh sesi Minggu 1 selesai", () => {
    const plan = makeSamplePlan(1000);
    const sessions = [
      makeLoggedSession(1, "Upper A", 2000),
      makeLoggedSession(1, "Lower A", 3000),
    ];
    const result = computeProgramProgress(plan, sessions);
    expect(result.weekProgress[1]).toEqual({ weekIndex: 1, completed: 2, total: 2, isComplete: true });
    expect(result.currentWeekIndex).toBe(2);
    expect(result.percentComplete).toBe(50);
    expect(result.nextRecommendedSession).toEqual({ weekIndex: 2, sessionLabel: "Upper A" });
    expect(result.completedKeys.has(makeProgramSessionKey(1, "Upper A"))).toBe(true);
  });

  it("mengabaikan sesi lama sebelum program dibuat", () => {
    const plan = makeSamplePlan(5000);
    const sessions = [makeLoggedSession(1, "Upper A", 2000)];
    const result = computeProgramProgress(plan, sessions);
    expect(result.totalCompletedSessions).toBe(0);
    expect(result.currentWeekIndex).toBe(1);
  });
});
