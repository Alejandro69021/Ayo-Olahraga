import type { WorkoutSessionPayload } from "@/lib/offline-storage";
import type { ProgramPlan } from "./program-types";

export interface WeekProgressSummary {
  weekIndex: number;
  completed: number;
  total: number;
  isComplete: boolean;
}

export interface ProgramProgressSummary {
  completedKeys: Set<string>;
  weekProgress: Record<number, WeekProgressSummary>;
  currentWeekIndex: number;
  totalCompletedSessions: number;
  totalPlannedSessions: number;
  percentComplete: number;
  isAllComplete: boolean;
  nextRecommendedSession: {
    weekIndex: number;
    sessionLabel: string;
  } | null;
}

export function makeProgramSessionKey(weekIndex: number, sessionLabel: string): string {
  return `${weekIndex}::${sessionLabel.trim().toLowerCase()}`;
}

/**
 * Menghitung progres sesi selesai per minggu & menentukan minggu berjalan otomatis
 * dari riwayat sesi lokal yang dicatat setelah program dibuat.
 */
export function computeProgramProgress(
  plan: ProgramPlan,
  sessions: readonly WorkoutSessionPayload[]
): ProgramProgressSummary {
  const completedKeys = new Set<string>();

  for (const session of sessions) {
    if (!session.programContext) continue;
    const endedAt = session.endedAt || session.startedAt || 0;
    if (plan.createdAt && endedAt < plan.createdAt) continue;

    const { weekIndex, sessionLabel } = session.programContext;
    if (Number.isInteger(weekIndex) && weekIndex >= 1 && sessionLabel?.trim()) {
      completedKeys.add(makeProgramSessionKey(weekIndex, sessionLabel));
    }
  }

  const weekProgress: Record<number, WeekProgressSummary> = {};
  let totalCompletedSessions = 0;
  let totalPlannedSessions = 0;
  let currentWeekIndex = plan.weeks[0]?.weekIndex ?? 1;
  let foundIncompleteWeek = false;
  let nextRecommendedSession: { weekIndex: number; sessionLabel: string } | null = null;

  for (const week of plan.weeks) {
    const total = week.sessions.length;
    let completed = 0;

    for (const plannedSession of week.sessions) {
      const key = makeProgramSessionKey(week.weekIndex, plannedSession.label);
      if (completedKeys.has(key)) {
        completed += 1;
      } else if (!nextRecommendedSession) {
        nextRecommendedSession = {
          weekIndex: week.weekIndex,
          sessionLabel: plannedSession.label,
        };
      }
    }

    const isComplete = total > 0 && completed >= total;
    weekProgress[week.weekIndex] = {
      weekIndex: week.weekIndex,
      completed,
      total,
      isComplete,
    };

    totalCompletedSessions += completed;
    totalPlannedSessions += total;

    if (!foundIncompleteWeek && !isComplete) {
      currentWeekIndex = week.weekIndex;
      foundIncompleteWeek = true;
    }
  }

  if (!foundIncompleteWeek && plan.weeks.length > 0) {
    currentWeekIndex = plan.weeks[plan.weeks.length - 1].weekIndex;
  }

  const percentComplete =
    totalPlannedSessions > 0
      ? Math.round((totalCompletedSessions / totalPlannedSessions) * 100)
      : 0;

  return {
    completedKeys,
    weekProgress,
    currentWeekIndex,
    totalCompletedSessions,
    totalPlannedSessions,
    percentComplete,
    isAllComplete: totalPlannedSessions > 0 && totalCompletedSessions >= totalPlannedSessions,
    nextRecommendedSession,
  };
}
