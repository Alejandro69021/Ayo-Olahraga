/**
 * Generator program latihan deterministik (fungsi murni tanpa UI / DOM / IndexedDB).
 * Seluruh parameter volume, RIR, istirahat, durasi, dan deload dibaca dari PROGRAM_CONFIG.
 */
import { EXERCISES_DATABASE, type ExerciseDetail } from "@/data/exercises";
import { EXERCISE_META, type ExerciseMeta } from "@/data/exercise-meta";
import {
  ALL_MUSCLES,
  GOAL_LABEL_ID,
  MUSCLE_CLASS,
  MUSCLE_LABEL_ID,
  PROGRAM_CONFIG,
  SPLIT_TEMPLATES,
  type EquipmentId,
  type GoalPreset,
  type Level,
  type MuscleKey,
  type PlannedExercise,
  type PlannedSession,
  type PlannedWeek,
  type ProgramPlan,
  type UserProfile,
} from "./program-types";

const BEGINNER_MAX_SKILL = 2;

function getMuscleCap(muscle: MuscleKey, level: Level): number {
  const baseCap = PROGRAM_CONFIG.levelVolume[level].cap;
  const factor = MUSCLE_CLASS[muscle] === "small" ? PROGRAM_CONFIG.smallMuscleFactor : 1;
  return baseCap * factor;
}

function getMuscleWeek1Target(muscle: MuscleKey, profile: UserProfile): number {
  const levelStart = PROGRAM_CONFIG.levelVolume[profile.level].start;
  const goalFactor = PROGRAM_CONFIG.goals[profile.goal].volumeFactor;
  const smallFactor = MUSCLE_CLASS[muscle] === "small" ? PROGRAM_CONFIG.smallMuscleFactor : 1;
  const priorityFactor = profile.priorityMuscles.includes(muscle)
    ? PROGRAM_CONFIG.priority.volumeMultiplier
    : 1;

  const rawTarget = levelStart * goalFactor * smallFactor * priorityFactor;
  const cap = Math.floor(getMuscleCap(muscle, profile.level));
  return Math.max(1, Math.min(cap, Math.round(rawTarget)));
}

function createZeroMuscleMap(): Record<MuscleKey, number> {
  const map = {} as Record<MuscleKey, number>;
  for (const muscle of ALL_MUSCLES) {
    map[muscle] = 0;
  }
  return map;
}

function getExerciseContributions(
  ex: ExerciseDetail
): Array<{ muscle: MuscleKey; weight: number }> {
  const contributions: Array<{ muscle: MuscleKey; weight: number }> = [
    { muscle: ex.primaryMuscle as MuscleKey, weight: 1 },
  ];
  for (const sec of ex.secondaryMuscles) {
    const secKey = sec as MuscleKey;
    if (secKey !== ex.primaryMuscle) {
      contributions.push({
        muscle: secKey,
        weight: PROGRAM_CONFIG.secondaryMuscleWeight,
      });
    }
  }
  return contributions;
}

function getRestSecondsForExercise(
  meta: ExerciseMeta,
  goal: UserProfile["goal"]
): number {
  const preset = PROGRAM_CONFIG.goals[goal];
  if (meta.role !== "main") {
    return preset.restAccessorySeconds;
  }
  // Istirahat panjang 180 dtk pada goal Kekuatan khusus untuk compound berat (strengthFriendly);
  // gerakan main ringan/bodyweight cukup maksimal 120 dtk agar sesi efisien.
  if (goal === "kekuatan" && !meta.strengthFriendly) {
    return Math.min(preset.restMainSeconds, 120);
  }
  return preset.restMainSeconds;
}

function getMinutesPerSetForExercise(
  exerciseId: string,
  goal?: UserProfile["goal"]
): number {
  const meta = EXERCISE_META[exerciseId];
  if (!meta) return 0;
  const baseMin = PROGRAM_CONFIG.minutesPerSet[meta.role];
  if (!goal) return baseMin;
  const restSec = getRestSecondsForExercise(meta, goal);
  // Eksekusi 1 set (~35–40 detik) + waktu istirahat per tujuan latihan
  const restAwareMin = (restSec + 35) / 60;
  return Math.max(baseMin, Math.round(restAwareMin * 10) / 10);
}

export function estimateSessionDurationMinutes(
  exercises: PlannedExercise[],
  goal?: UserProfile["goal"]
): number {
  let total = PROGRAM_CONFIG.warmupMinutes;
  for (const ex of exercises) {
    total += ex.sets * getMinutesPerSetForExercise(ex.exerciseId, goal);
  }
  return Math.round(total);
}

function estimateSessionMinutes(
  exercises: PlannedExercise[],
  goal?: UserProfile["goal"]
): number {
  let total = PROGRAM_CONFIG.warmupMinutes;
  for (const ex of exercises) {
    total += ex.sets * getMinutesPerSetForExercise(ex.exerciseId, goal);
  }
  return total;
}

function getRirForWeek(profile: UserProfile, weekIndex: number, isDeload: boolean): number {
  const [rirLow, rirHigh] = PROGRAM_CONFIG.goals[profile.goal].rirTarget;
  if (isDeload) return PROGRAM_CONFIG.deloadRir;
  const accumWeeks = Math.max(1, PROGRAM_CONFIG.mesocycleWeeks - 1);
  if (accumWeeks === 1) return rirLow;
  const progress = (weekIndex - 1) / (accumWeeks - 1);
  return Math.round(rirHigh - progress * (rirHigh - rirLow));
}

function buildPlannedExercise(
  ex: ExerciseDetail,
  sets: number,
  profile: UserProfile,
  targetRIR: number
): PlannedExercise {
  const meta: ExerciseMeta = EXERCISE_META[ex.id];
  const goalPreset = PROGRAM_CONFIG.goals[profile.goal] as GoalPreset;
  const useOverride =
    Boolean(goalPreset.mainRepOverride) &&
    meta.strengthFriendly &&
    meta.role === "main";

  const [repMin, repMax] = useOverride
    ? goalPreset.mainRepOverride!
    : meta.repRange;

  const restSeconds = getRestSecondsForExercise(meta, profile.goal);

  return {
    exerciseId: ex.id,
    sets,
    repMin,
    repMax,
    targetRIR,
    restSeconds,
  };
}

function sortSessionExercises(exercises: PlannedExercise[]): PlannedExercise[] {
  return [...exercises].sort((a, b) => {
    const metaA = EXERCISE_META[a.exerciseId];
    const metaB = EXERCISE_META[b.exerciseId];
    const isFinA = metaA.role === "finisher" ? 1 : 0;
    const isFinB = metaB.role === "finisher" ? 1 : 0;
    if (isFinA !== isFinB) return isFinA - isFinB;

    if (metaB.systemicFatigue !== metaA.systemicFatigue) {
      return metaB.systemicFatigue - metaA.systemicFatigue;
    }

    const isMainA = metaA.role === "main" ? 0 : 1;
    const isMainB = metaB.role === "main" ? 0 : 1;
    if (isMainA !== isMainB) return isMainA - isMainB;

    return a.exerciseId < b.exerciseId ? -1 : a.exerciseId > b.exerciseId ? 1 : 0;
  });
}

/**
 * Pengurutan kandidat gerakan deterministik per otot:
 * (1) role "main" sebelum non-main (aksesori/skill/finisher)
 * (2) belum terpakai di sesi lain dalam minggu ini (variasi sesi A vs B)
 * (3) utamakan alat eksternal yang dipilih pengguna di wizard (termasuk untuk Pemula)
 * (4) hindari penumpukan beban aksial/kelelahan tinggi (fatigue 3) berlebih dalam satu sesi
 * (5) bila goal "kekuatan": utamakan strengthFriendly
 * (6) skillDemand lebih rendah dulu
 * (7) id sebagai pemutus terakhir
 */
function pickCandidateForMuscle(
  pool: ExerciseDetail[],
  profile: UserProfile,
  usageCount: Map<string, number>,
  sessionExercises: readonly PlannedExercise[] = []
): ExerciseDetail {
  const ownedExternal = new Set<EquipmentId>(
    profile.equipment.filter((eq) => eq !== "bodyweight")
  );
  const preferExternal = ownedExternal.size > 0;
  const preferStrength = PROGRAM_CONFIG.goals[profile.goal].preferStrengthFriendly;

  const highFatigueCount = sessionExercises.filter(
    (p) => (EXERCISE_META[p.exerciseId]?.systemicFatigue ?? 1) >= 3
  ).length;
  const avoidMoreHighFatigue =
    highFatigueCount >= PROGRAM_CONFIG.maxHighFatiguePerSession;
  const usedPatternsInSession = new Set(
    sessionExercises.map((p) => EXERCISE_META[p.exerciseId]?.pattern)
  );

  const sorted = [...pool].sort((a, b) => {
    const metaA = EXERCISE_META[a.id];
    const metaB = EXERCISE_META[b.id];

    // (1) role "main" sebelum non-main
    const mainA = metaA.role === "main" ? 0 : 1;
    const mainB = metaB.role === "main" ? 0 : 1;
    if (mainA !== mainB) return mainA - mainB;

    // (2) Variasi antar sesi A & B dalam satu minggu
    const useA = usageCount.get(a.id) ?? 0;
    const useB = usageCount.get(b.id) ?? 0;
    if (useA !== useB) return useA - useB;

    // (3) Utamakan alat yang dipilih pengguna di wizard sebelum fallback bodyweight
    if (preferExternal) {
      const extA = ownedExternal.has(a.equipment) ? 0 : 1;
      const extB = ownedExternal.has(b.equipment) ? 0 : 1;
      if (extA !== extB) return extA - extB;
    }

    // (4) Batasi gerakan berkelelahan sistemik/aksial tinggi (fatigue 3) per sesi
    if (avoidMoreHighFatigue) {
      const heavyA = metaA.systemicFatigue >= 3 ? 1 : 0;
      const heavyB = metaB.systemicFatigue >= 3 ? 1 : 0;
      if (heavyA !== heavyB) return heavyA - heavyB;
    }

    // (5) Utamakan pola gerak yang belum dipakai di sesi ini (hindari duplikasi pola)
    const dupPatA = usedPatternsInSession.has(metaA.pattern) ? 1 : 0;
    const dupPatB = usedPatternsInSession.has(metaB.pattern) ? 1 : 0;
    if (dupPatA !== dupPatB) return dupPatA - dupPatB;

    // (6) Prioritaskan strengthFriendly untuk goal kekuatan
    if (preferStrength) {
      const strA = metaA.strengthFriendly ? 0 : 1;
      const strB = metaB.strengthFriendly ? 0 : 1;
      if (strA !== strB) return strA - strB;
    }

    // (7) skillDemand lebih rendah dulu
    if (metaA.skillDemand !== metaB.skillDemand) {
      return metaA.skillDemand - metaB.skillDemand;
    }

    // (8) id sebagai pemutus terakhir
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  return sorted[0];
}

const UPPER_MUSCLES = new Set<MuscleKey>([
  "CHEST",
  "BACK",
  "SHOULDERS",
  "BICEPS",
  "TRICEPS",
  "FOREARMS",
  "TRAPS",
]);

function buildEffectiveTemplates(profile: UserProfile): Array<{ label: string; muscles: MuscleKey[] }> {
  const base = SPLIT_TEMPLATES[profile.daysPerWeek].map((tpl) => ({
    label: tpl.label,
    muscles: [...tpl.muscles],
  }));

  // Pastikan otot prioritas yang tidak ada di template split standar tetap disisipkan ke sesi yang sesuai
  for (const prio of profile.priorityMuscles) {
    if (base.some((tpl) => tpl.muscles.includes(prio))) continue;

    const isUpper = UPPER_MUSCLES.has(prio);
    const matchingSessions = base.filter((tpl) => {
      const lbl = tpl.label.toLowerCase();
      if (lbl.includes("full body")) return true;
      if (isUpper) {
        if (prio === "TRAPS" || prio === "FOREARMS" || prio === "BICEPS" || prio === "BACK") {
          return lbl.includes("pull") || lbl.includes("upper");
        }
        return lbl.includes("push") || lbl.includes("upper");
      }
      return lbl.includes("lower") || lbl.includes("legs");
    });

    const targets = matchingSessions.length > 0 ? matchingSessions : [base[0]];
    for (const target of targets.slice(0, 2)) {
      if (!target.muscles.includes(prio)) {
        target.muscles.push(prio);
      }
    }
  }

  return base;
}

function buildDeterministicPlanId(profile: UserProfile): string {
  const signature = [
    profile.goal,
    profile.level,
    profile.daysPerWeek,
    profile.sessionMinutes,
    [...profile.equipment].sort().join(","),
    [...profile.priorityMuscles].sort().join(","),
    [...profile.jointComplaints].sort().join(","),
    profile.updatedAt,
  ].join("|");

  let hash = 0;
  for (let i = 0; i < signature.length; i++) {
    hash = (hash * 31 + signature.charCodeAt(i)) >>> 0;
  }
  return `plan-${profile.daysPerWeek}d-${profile.goal}-${hash.toString(36)}`;
}

export function generatePlan(profile: UserProfile): ProgramPlan {
  const templates = buildEffectiveTemplates(profile);
  const exerciseById = new Map<string, ExerciseDetail>(
    EXERCISES_DATABASE.map((ex) => [ex.id, ex])
  );

  // 1. Saring kandidat gerakan dari EXERCISES_DATABASE
  const availableEquipment = new Set<EquipmentId>([
    ...profile.equipment,
    "bodyweight",
  ]);
  const jointComplaints = new Set(profile.jointComplaints);

  const candidates = EXERCISES_DATABASE.filter((ex) => {
    if (!availableEquipment.has(ex.equipment)) return false;
    const meta = EXERCISE_META[ex.id];
    if (!meta) return false;
    if (meta.jointCaution.some((j) => jointComplaints.has(j))) return false;
    if (profile.level === "Pemula" && meta.skillDemand > BEGINNER_MAX_SKILL) {
      return false;
    }
    return true;
  });

  const templateMusclesSet = new Set<MuscleKey>();
  for (const tpl of templates) {
    for (const m of tpl.muscles) {
      templateMusclesSet.add(m);
    }
  }

  // 2. Hitung target mingguan & pelacak set efektif
  const week1Target = createZeroMuscleMap();
  for (const m of ALL_MUSCLES) {
    week1Target[m] = getMuscleWeek1Target(m, profile);
  }

  const weeklyEffective = createZeroMuscleMap();
  const sessionEffectiveList = templates.map(() => createZeroMuscleMap());
  const usageCount = new Map<string, number>();

  const canApplySets = (
    ex: ExerciseDetail,
    sessionEffective: Record<MuscleKey, number>,
    deltaSets: number
  ): boolean => {
    for (const { muscle, weight } of getExerciseContributions(ex)) {
      const cap = getMuscleCap(muscle, profile.level);
      if (weeklyEffective[muscle] + deltaSets * weight > cap) {
        return false;
      }
      if (
        sessionEffective[muscle] + deltaSets * weight >
        PROGRAM_CONFIG.maxSetsPerMusclePerSession
      ) {
        return false;
      }
    }
    return true;
  };

  const applySets = (
    ex: ExerciseDetail,
    sessionEffective: Record<MuscleKey, number>,
    deltaSets: number
  ): void => {
    for (const { muscle, weight } of getExerciseContributions(ex)) {
      weeklyEffective[muscle] += deltaSets * weight;
      sessionEffective[muscle] += deltaSets * weight;
    }
  };

  // Inisialisasi sesi minggu 1 dalam 2 fase agar gerakan utama tidak tergeser aksesori
  const week1Rir = getRirForWeek(profile, 1, false);
  const minSets = PROGRAM_CONFIG.minSetsPerExercise;
  const maxSetsPerEx = PROGRAM_CONFIG.maxSetsPerExercise;
  const sessionPickedExercises: PlannedExercise[][] = templates.map(() => []);
  const pickedInSessionSet: Set<string>[] = templates.map(() => new Set());
  const sessionSlotDone: Set<MuscleKey>[] = templates.map(() => new Set());
  const limitedVolumeWarnings = new Set<string>();

  const recordLimitedVolume = (muscle: MuscleKey, sessionLabel: string) => {
    limitedVolumeWarnings.add(
      `Volume ${MUSCLE_LABEL_ID[muscle]} pada sesi ${sessionLabel} disesuaikan dengan batas durasi dan variasi alat Anda.`
    );
  };

  // Persiapan pola tarikan BACK (v-pull vs h-pull bila v-pull tersedia & >=2 sesi BACK)
  const backSessionIndices = templates
    .map((tpl, idx) => (tpl.muscles.includes("BACK") ? idx : -1))
    .filter((idx) => idx >= 0);
  const hasVPullCandidate = candidates.some(
    (ex) => ex.primaryMuscle === "BACK" && EXERCISE_META[ex.id].pattern === "v-pull"
  );
  const hasHPullCandidate = candidates.some(
    (ex) => ex.primaryMuscle === "BACK" && EXERCISE_META[ex.id].pattern === "h-pull"
  );

  const tryAssignSlot = (sIdx: number, muscle: MuscleKey, requireMainRole: boolean) => {
    if (sessionSlotDone[sIdx].has(muscle)) return;

    let pool = candidates.filter(
      (ex) => ex.primaryMuscle === muscle && !pickedInSessionSet[sIdx].has(ex.id)
    );
    // Fallback aman rantai posterior: bila HAMSTRINGS kosong (mis. karena keluhan punggung bawah),
    // gunakan gerakan bridge ramah lumbal yang turut mengaktifkan hamstring.
    if (pool.length === 0 && muscle === "HAMSTRINGS") {
      pool = candidates.filter(
        (ex) =>
          EXERCISE_META[ex.id].pattern === "bridge" &&
          ex.secondaryMuscles.includes("HAMSTRINGS" as never) &&
          !pickedInSessionSet[sIdx].has(ex.id)
      );
    }
    if (pool.length === 0) return;

    if (
      muscle === "BACK" &&
      backSessionIndices.length >= 2 &&
      hasVPullCandidate
    ) {
      const backOrder = backSessionIndices.indexOf(sIdx);
      if (backOrder === 1) {
        const vPullPool = pool.filter(
          (ex) => EXERCISE_META[ex.id].pattern === "v-pull"
        );
        if (vPullPool.length > 0) pool = vPullPool;
      } else if (backOrder === 0 && hasHPullCandidate) {
        const hPullPool = pool.filter(
          (ex) => EXERCISE_META[ex.id].pattern === "h-pull"
        );
        if (hPullPool.length > 0) pool = hPullPool;
      }
    }

    const hasMain = pool.some((ex) => EXERCISE_META[ex.id].role === "main");
    if (requireMainRole && !hasMain) return;

    const chosen = pickCandidateForMuscle(pool, profile, usageCount, sessionPickedExercises[sIdx]);
    sessionSlotDone[sIdx].add(muscle);

    // Tetapkan set awal sebesar minSetsPerExercise bila muat di batas sesi & cap
    if (!canApplySets(chosen, sessionEffectiveList[sIdx], minSets)) {
      return;
    }
    applySets(chosen, sessionEffectiveList[sIdx], minSets);
    pickedInSessionSet[sIdx].add(chosen.id);
    usageCount.set(chosen.id, (usageCount.get(chosen.id) ?? 0) + 1);
    sessionPickedExercises[sIdx].push(
      buildPlannedExercise(chosen, minSets, profile, week1Rir)
    );
  };

  // Pass 1a: pilih semua otot yang punya gerakan role "main" di setiap sesi
  templates.forEach((tpl, sIdx) => {
    for (const muscle of tpl.muscles) {
      tryAssignSlot(sIdx, muscle, true);
    }
  });

  // Pass 1b: pilih sisa otot (role non-main) di setiap sesi
  templates.forEach((tpl, sIdx) => {
    for (const muscle of tpl.muscles) {
      tryAssignSlot(sIdx, muscle, false);
    }
  });

  // Helper menambahkan gerakan kedua untuk otot sama di sesi ketika gerakan utama mencapai maxSetsPerExercise
  const tryAddSecondExerciseForMuscle = (sIdx: number, muscle: MuscleKey): boolean => {
    const exercises = sessionPickedExercises[sIdx];
    const sessionEff = sessionEffectiveList[sIdx];

    const fittingPool = candidates.filter((ex) => {
      if (ex.primaryMuscle !== muscle) return false;
      if (pickedInSessionSet[sIdx].has(ex.id)) return false;
      if (
        estimateSessionMinutes(exercises, profile.goal) +
          minSets * getMinutesPerSetForExercise(ex.id, profile.goal) >
        profile.sessionMinutes
      ) {
        return false;
      }
      return canApplySets(ex, sessionEff, minSets);
    });
    if (fittingPool.length === 0) return false;

    const currentIds = new Set(exercises.map((p) => p.exerciseId));
    const distinctPool = fittingPool.filter((candidate) => {
      const nextIds = new Set(currentIds);
      nextIds.add(candidate.id);
      return !sessionPickedExercises.some((otherExs, otherIdx) => {
        if (otherIdx === sIdx || otherExs.length !== nextIds.size) return false;
        return otherExs.every((p) => nextIds.has(p.exerciseId));
      });
    });

    const chosen = pickCandidateForMuscle(
      distinctPool.length > 0 ? distinctPool : fittingPool,
      profile,
      usageCount,
      exercises
    );
    applySets(chosen, sessionEff, minSets);
    pickedInSessionSet[sIdx].add(chosen.id);
    usageCount.set(chosen.id, (usageCount.get(chosen.id) ?? 0) + 1);
    exercises.push(buildPlannedExercise(chosen, minSets, profile, week1Rir));
    return true;
  };

  // Pass 2: tambah set menuju week1Target (prioritas otot priorityMuscles lebih dulu, hormati maxSetsPerExercise)
  const orderedMusclesForTopUp: MuscleKey[] = [
    ...profile.priorityMuscles,
    ...ALL_MUSCLES.filter((m) => !profile.priorityMuscles.includes(m)),
  ];

  let topUpChanged = true;
  while (topUpChanged) {
    topUpChanged = false;
    for (const muscle of orderedMusclesForTopUp) {
      if (weeklyEffective[muscle] >= week1Target[muscle]) continue;

      let bestTarget: { sIdx: number; eIdx: number } | null = null;
      let lowestSets = Infinity;
      const blockedOnlyByMaxSetsIndices: number[] = [];

      sessionPickedExercises.forEach((exercises, sIdx) => {
        exercises.forEach((planned, eIdx) => {
          const ex = exerciseById.get(planned.exerciseId);
          if (!ex || ex.primaryMuscle !== muscle) return;

          if (
            estimateSessionMinutes(exercises, profile.goal) +
              getMinutesPerSetForExercise(planned.exerciseId, profile.goal) >
            profile.sessionMinutes
          ) {
            return;
          }

          if (!canApplySets(ex, sessionEffectiveList[sIdx], 1)) {
            return;
          }

          if (planned.sets >= maxSetsPerEx) {
            if (!blockedOnlyByMaxSetsIndices.includes(sIdx)) {
              blockedOnlyByMaxSetsIndices.push(sIdx);
            }
            return;
          }

          if (planned.sets < lowestSets) {
            lowestSets = planned.sets;
            bestTarget = { sIdx, eIdx };
          }
        });
      });

      if (bestTarget !== null) {
        const target = bestTarget as { sIdx: number; eIdx: number };
        const planned = sessionPickedExercises[target.sIdx][target.eIdx];
        const ex = exerciseById.get(planned.exerciseId)!;
        planned.sets += 1;
        applySets(ex, sessionEffectiveList[target.sIdx], 1);
        topUpChanged = true;
      } else if (blockedOnlyByMaxSetsIndices.length > 0) {
        const remainingNeeded = week1Target[muscle] - weeklyEffective[muscle];
        let addedSecond = false;
        if (remainingNeeded >= minSets) {
          for (const sIdx of blockedOnlyByMaxSetsIndices) {
            if (tryAddSecondExerciseForMuscle(sIdx, muscle)) {
              addedSecond = true;
              topUpChanged = true;
              break;
            }
          }
        }
        if (!addedSecond) {
          recordLimitedVolume(muscle, templates[blockedOnlyByMaxSetsIndices[0]].label);
        }
      }
    }
  }

  // Tambah aksesori bahu samping/belakang (delt-raise / rear-delt) di sesi bertemplat SHOULDERS, variasi antar sesi
  const deltRaisePool = candidates.filter(
    (ex) =>
      ex.primaryMuscle === "SHOULDERS" &&
      EXERCISE_META[ex.id].pattern === "delt-raise"
  );
  const rearDeltPool = candidates.filter(
    (ex) =>
      ex.primaryMuscle === "SHOULDERS" &&
      EXERCISE_META[ex.id].pattern === "rear-delt"
  );

  if (deltRaisePool.length > 0 || rearDeltPool.length > 0) {
    let shoulderSessionOrder = 0;
    templates.forEach((tpl, sIdx) => {
      if (!tpl.muscles.includes("SHOULDERS")) return;
      const exercises = sessionPickedExercises[sIdx];
      const sessionEff = sessionEffectiveList[sIdx];

      const alreadyHasAccessory = exercises.some((planned) => {
        const pattern = EXERCISE_META[planned.exerciseId].pattern;
        return pattern === "delt-raise" || pattern === "rear-delt";
      });
      if (alreadyHasAccessory) {
        shoulderSessionOrder += 1;
        return;
      }

      const preferRear =
        deltRaisePool.length > 0 &&
        rearDeltPool.length > 0 &&
        shoulderSessionOrder % 2 === 1;
      const primaryPool = preferRear ? rearDeltPool : deltRaisePool;
      const fallbackPool = preferRear ? deltRaisePool : rearDeltPool;

      const availablePrimary = primaryPool.filter(
        (ex) => !pickedInSessionSet[sIdx].has(ex.id)
      );
      const availableFallback = fallbackPool.filter(
        (ex) => !pickedInSessionSet[sIdx].has(ex.id)
      );
      const allOrderedCandidates = [...availablePrimary, ...availableFallback];
      if (allOrderedCandidates.length === 0) {
        shoulderSessionOrder += 1;
        return;
      }

      // Pilih kandidat aksesori bahu yang muat terhadap cap otot sekunder; utamakan pool utama
      const existingIdx = exercises.findIndex(
        (planned) => exerciseById.get(planned.exerciseId)?.primaryMuscle === "SHOULDERS"
      );
      const pickFittingAcc = (pool: ExerciseDetail[]): ExerciseDetail | null => {
        const remaining = [...pool];
        while (remaining.length > 0) {
          const cand = pickCandidateForMuscle(remaining, profile, usageCount, exercises);
          if (canApplySets(cand, sessionEff, minSets)) return cand;
          const idxToRemove = remaining.findIndex((x) => x.id === cand.id);
          if (idxToRemove >= 0) remaining.splice(idxToRemove, 1);
        }
        return null;
      };

      const accEx =
        pickFittingAcc(availablePrimary) ??
        pickFittingAcc(availableFallback) ??
        pickCandidateForMuscle(
          availablePrimary.length > 0 ? availablePrimary : availableFallback,
          profile,
          usageCount,
          exercises
        );
      const accMinutes = minSets * getMinutesPerSetForExercise(accEx.id, profile.goal);

      if (existingIdx !== -1) {
        const existingPlanned = exercises[existingIdx];
        const existingEx = exerciseById.get(existingPlanned.exerciseId)!;
        const existingMinPerSet = getMinutesPerSetForExercise(existingPlanned.exerciseId, profile.goal);
        const accMinPerSet = getMinutesPerSetForExercise(accEx.id, profile.goal);

        if (existingPlanned.sets >= 2 * minSets) {
          // Ambil minSets langsung dari gerakan SHOULDERS di sesi ini
          applySets(existingEx, sessionEff, -minSets);
          const timeDelta = accMinutes - minSets * existingMinPerSet;
          if (
            canApplySets(accEx, sessionEff, minSets) &&
            estimateSessionMinutes(exercises, profile.goal) + timeDelta <= profile.sessionMinutes
          ) {
            existingPlanned.sets -= minSets;
            applySets(accEx, sessionEff, minSets);
            pickedInSessionSet[sIdx].add(accEx.id);
            usageCount.set(accEx.id, (usageCount.get(accEx.id) ?? 0) + 1);
            exercises.push(buildPlannedExercise(accEx, minSets, profile, week1Rir));
          } else {
            applySets(existingEx, sessionEff, minSets);
          }
        } else {
          // Coba simpan keduanya bila masih muat cap & sessionMax & durasi; kalau tidak, alihkan set gerakan bahu yang ada
          const reduceExisting = Math.max(0, existingPlanned.sets - minSets);
          if (reduceExisting > 0) applySets(existingEx, sessionEff, -reduceExisting);
          const keepBothFits =
            canApplySets(accEx, sessionEff, minSets) &&
            estimateSessionMinutes(exercises, profile.goal) +
              accMinutes -
              reduceExisting * existingMinPerSet <=
              profile.sessionMinutes;

          if (keepBothFits) {
            existingPlanned.sets -= reduceExisting;
            applySets(accEx, sessionEff, minSets);
            pickedInSessionSet[sIdx].add(accEx.id);
            usageCount.set(accEx.id, (usageCount.get(accEx.id) ?? 0) + 1);
            exercises.push(buildPlannedExercise(accEx, minSets, profile, week1Rir));
          } else {
            if (reduceExisting > 0) applySets(existingEx, sessionEff, reduceExisting);
            const swapSets = Math.max(minSets, Math.min(maxSetsPerEx, existingPlanned.sets));
            applySets(existingEx, sessionEff, -existingPlanned.sets);
            const swapTimeDelta =
              swapSets * accMinPerSet -
              existingPlanned.sets * existingMinPerSet;
            if (
              canApplySets(accEx, sessionEff, swapSets) &&
              estimateSessionMinutes(exercises, profile.goal) + swapTimeDelta <= profile.sessionMinutes
            ) {
              applySets(accEx, sessionEff, swapSets);
              pickedInSessionSet[sIdx].delete(existingPlanned.exerciseId);
              pickedInSessionSet[sIdx].add(accEx.id);
              usageCount.set(accEx.id, (usageCount.get(accEx.id) ?? 0) + 1);
              exercises[existingIdx] = buildPlannedExercise(
                accEx,
                swapSets,
                profile,
                week1Rir
              );
            } else {
              applySets(existingEx, sessionEff, existingPlanned.sets);
            }
          }
        }
      } else if (
        canApplySets(accEx, sessionEff, minSets) &&
        estimateSessionMinutes(exercises, profile.goal) + accMinutes <= profile.sessionMinutes
      ) {
        applySets(accEx, sessionEff, minSets);
        pickedInSessionSet[sIdx].add(accEx.id);
        usageCount.set(accEx.id, (usageCount.get(accEx.id) ?? 0) + 1);
        exercises.push(buildPlannedExercise(accEx, minSets, profile, week1Rir));
      }

      shoulderSessionOrder += 1;
    });
  }

  // Langkah 5 & Masalah 1: pangkas durasi berlebih secara proporsional & pastikan non-deload >= minSetsPerExercise
  const enforceSessionConstraints = (
    exercises: PlannedExercise[],
    sessionEffective: Record<MuscleKey, number>
  ) => {
    while (
      exercises.length > 0 &&
      estimateSessionMinutes(exercises, profile.goal) > profile.sessionMinutes
    ) {
      // (1) Turunkan set dari gerakan dengan jumlah set terbanyak (> minSets) terlebih dahulu agar keseimbangan otot tetap terjaga
      let maxSetsIdx = -1;
      let maxSetsVal: number = minSets;
      for (let i = exercises.length - 1; i >= 0; i--) {
        if (exercises[i].sets > maxSetsVal) {
          maxSetsVal = exercises[i].sets;
          maxSetsIdx = i;
        }
      }

      if (maxSetsIdx !== -1) {
        exercises[maxSetsIdx].sets -= 1;
        const ex = exerciseById.get(exercises[maxSetsIdx].exerciseId);
        if (ex) applySets(ex, sessionEffective, -1);
        continue;
      }

      // (2) Bila semua gerakan sudah di minSets, baru pangkas gerakan non-main dari urutan paling akhir
      //     (utamakan mempertahankan minimal 1 aksesori delt-raise/rear-delt bila ada di sesi)
      const isShoulderAcc = (exId: string) => {
        const pat = EXERCISE_META[exId]?.pattern;
        return pat === "delt-raise" || pat === "rear-delt";
      };
      const shoulderAccCount = exercises.filter((p) => isShoulderAcc(p.exerciseId)).length;

      let trimIdx = -1;
      for (let i = exercises.length - 1; i >= 0; i--) {
        if (EXERCISE_META[exercises[i].exerciseId].role !== "main") {
          if (shoulderAccCount === 1 && isShoulderAcc(exercises[i].exerciseId)) {
            continue;
          }
          trimIdx = i;
          break;
        }
      }
      if (trimIdx === -1) {
        for (let i = exercises.length - 1; i >= 0; i--) {
          if (EXERCISE_META[exercises[i].exerciseId].role !== "main") {
            trimIdx = i;
            break;
          }
        }
      }

      if (trimIdx !== -1) {
        const removed = exercises.splice(trimIdx, 1)[0];
        const ex = exerciseById.get(removed.exerciseId);
        if (ex) applySets(ex, sessionEffective, -removed.sets);
        continue;
      }

      const removed = exercises.pop()!;
      const ex = exerciseById.get(removed.exerciseId);
      if (ex) applySets(ex, sessionEffective, -removed.sets);
    }

    // Pastikan tidak ada gerakan dengan set < minSetsPerExercise melalui urutan (a), (b), (c)
    let idx = 0;
    while (idx < exercises.length) {
      const current = exercises[idx];
      if (current.sets >= minSets) {
        idx += 1;
        continue;
      }

      const currentEx = exerciseById.get(current.exerciseId);
      if (!currentEx) {
        exercises.splice(idx, 1);
        continue;
      }

      // (a) Gabungkan sisa setnya ke gerakan lain di sesi yang sama untuk otot yang sama
      let merged = false;
      for (let j = 0; j < exercises.length; j++) {
        if (j === idx) continue;
        const other = exercises[j];
        const otherEx = exerciseById.get(other.exerciseId);
        if (!otherEx || otherEx.primaryMuscle !== currentEx.primaryMuscle) continue;
        if (other.sets + current.sets > maxSetsPerEx) continue;

        const minuteDelta =
          current.sets *
          (getMinutesPerSetForExercise(other.exerciseId, profile.goal) -
            getMinutesPerSetForExercise(current.exerciseId, profile.goal));

        applySets(currentEx, sessionEffective, -current.sets);
        const fitsLimits =
          canApplySets(otherEx, sessionEffective, current.sets) &&
          estimateSessionMinutes(exercises, profile.goal) + minuteDelta <= profile.sessionMinutes;

        if (fitsLimits) {
          applySets(otherEx, sessionEffective, current.sets);
          other.sets += current.sets;
          exercises.splice(idx, 1);
          merged = true;
          break;
        } else {
          applySets(currentEx, sessionEffective, current.sets);
        }
      }
      if (merged) continue;

      // (b) Naikkan jadi minimum bila masih muat di sessionMinutes, cap, & sessionMax
      const needed = minSets - current.sets;
      const addedMinutes = needed * getMinutesPerSetForExercise(current.exerciseId, profile.goal);
      if (
        estimateSessionMinutes(exercises, profile.goal) + addedMinutes <= profile.sessionMinutes &&
        canApplySets(currentEx, sessionEffective, needed)
      ) {
        applySets(currentEx, sessionEffective, needed);
        current.sets = minSets;
        idx += 1;
        continue;
      }

      // (c) Hapus gerakan tersebut
      applySets(currentEx, sessionEffective, -current.sets);
      exercises.splice(idx, 1);
    }
  };

  const week1Sessions: PlannedSession[] = templates.map((tpl, sIdx) => {
    enforceSessionConstraints(sessionPickedExercises[sIdx], sessionEffectiveList[sIdx]);
    return {
      label: tpl.label,
      exercises: sortSessionExercises(sessionPickedExercises[sIdx]),
    };
  });

  // Langkah 8: Bangun mesocycleWeeks minggu
  const mesocycleWeeks = PROGRAM_CONFIG.mesocycleWeeks;
  const accumWeeksCount = Math.max(1, mesocycleWeeks - 1);
  const weeks: PlannedWeek[] = [
    {
      weekIndex: 1,
      isDeload: false,
      sessions: week1Sessions,
    },
  ];

  // Minggu 2..(n-1): tambah weeklySetIncrement per otot tanpa melewati cap / maxSets / sessionMinutes
  for (let w = 2; w <= accumWeeksCount; w++) {
    const prevWeek = weeks[w - 2];
    const targetRIR = getRirForWeek(profile, w, false);

    const nextSessions: PlannedSession[] = prevWeek.sessions.map((s) => ({
      label: s.label,
      exercises: s.exercises.map((ex) => ({ ...ex, targetRIR })),
    }));

    const weekEff = createZeroMuscleMap();
    const sessEffs = nextSessions.map(() => createZeroMuscleMap());

    nextSessions.forEach((sess, sIdx) => {
      for (const planned of sess.exercises) {
        const ex = exerciseById.get(planned.exerciseId);
        if (!ex) continue;
        for (const { muscle, weight } of getExerciseContributions(ex)) {
          weekEff[muscle] += planned.sets * weight;
          sessEffs[sIdx][muscle] += planned.sets * weight;
        }
      }
    });

    const musclesToProgress: MuscleKey[] = [
      ...profile.priorityMuscles,
      ...ALL_MUSCLES.filter((m) => !profile.priorityMuscles.includes(m)),
    ];

    for (const muscle of musclesToProgress) {
      let remainingIncrement = PROGRAM_CONFIG.weeklySetIncrement;
      while (remainingIncrement > 0) {
        let bestCandidate: { sIdx: number; eIdx: number } | null = null;
        let lowestSets = Infinity;
        let blockedOnlyByMaxSetsLabel: string | null = null;

        nextSessions.forEach((sess, sIdx) => {
          sess.exercises.forEach((planned, eIdx) => {
            const ex = exerciseById.get(planned.exerciseId);
            if (!ex || ex.primaryMuscle !== muscle) return;

            if (
              estimateSessionMinutes(sess.exercises, profile.goal) +
                getMinutesPerSetForExercise(planned.exerciseId, profile.goal) >
              profile.sessionMinutes
            ) {
              return;
            }

            let withinLimits = true;
            for (const { muscle: affected, weight } of getExerciseContributions(ex)) {
              const cap = getMuscleCap(affected, profile.level);
              if (weekEff[affected] + weight > cap) {
                withinLimits = false;
                break;
              }
              if (
                sessEffs[sIdx][affected] + weight >
                PROGRAM_CONFIG.maxSetsPerMusclePerSession
              ) {
                withinLimits = false;
                break;
              }
            }

            if (!withinLimits) return;

            if (planned.sets >= maxSetsPerEx) {
              if (blockedOnlyByMaxSetsLabel === null) {
                blockedOnlyByMaxSetsLabel = sess.label;
              }
              return;
            }

            if (planned.sets < lowestSets) {
              lowestSets = planned.sets;
              bestCandidate = { sIdx, eIdx };
            }
          });
        });

        if (!bestCandidate) {
          if (blockedOnlyByMaxSetsLabel !== null) {
            recordLimitedVolume(muscle, blockedOnlyByMaxSetsLabel);
          }
          break;
        }

        const { sIdx, eIdx } = bestCandidate;
        const targetPlanned = nextSessions[sIdx].exercises[eIdx];
        targetPlanned.sets += 1;
        const ex = exerciseById.get(targetPlanned.exerciseId)!;
        for (const { muscle: affected, weight } of getExerciseContributions(ex)) {
          weekEff[affected] += weight;
          sessEffs[sIdx][affected] += weight;
        }
        remainingIncrement -= 1;
      }
    }

    weeks.push({
      weekIndex: w,
      isDeload: false,
      sessions: nextSessions,
    });
  }

  // Minggu terakhir: isDeload true, set x deloadVolumeFactor dibulatkan ke atas, minimum 1
  if (mesocycleWeeks > accumWeeksCount) {
    const lastAccumWeek = weeks[weeks.length - 1];
    const deloadRir = getRirForWeek(profile, mesocycleWeeks, true);

    const deloadSessions: PlannedSession[] = lastAccumWeek.sessions.map((s) => ({
      label: s.label,
      exercises: s.exercises.map((ex) => ({
        ...ex,
        sets: Math.max(
          1,
          Math.ceil(ex.sets * PROGRAM_CONFIG.deloadVolumeFactor)
        ),
        targetRIR: deloadRir,
      })),
    }));

    weeks.push({
      weekIndex: mesocycleWeeks,
      isDeload: true,
      sessions: deloadSessions,
    });
  }

  // Langkah 9: Susun warnings[]
  const primaryTrainedMuscles = new Set<MuscleKey>();
  for (const sess of weeks[0].sessions) {
    for (const planned of sess.exercises) {
      const ex = exerciseById.get(planned.exerciseId);
      if (ex) primaryTrainedMuscles.add(ex.primaryMuscle as MuscleKey);
    }
  }

  const musclesToCheck = new Set<MuscleKey>([
    ...templateMusclesSet,
    ...profile.priorityMuscles,
  ]);
  const warnings: string[] = [];

  for (const muscle of ALL_MUSCLES) {
    if (!musclesToCheck.has(muscle)) continue;
    if (primaryTrainedMuscles.has(muscle)) continue;

    // Jika otot sudah terlatih secara sekunder (mis. HAMSTRINGS lewat Glute Bridge ramah lumbal),
    // jangan tampilkan peringatan "tidak mendapat gerakan".
    const hasIndirectCoverage = weeks[0].sessions.some((sess) =>
      sess.exercises.some((planned) => {
        const ex = exerciseById.get(planned.exerciseId);
        return ex?.secondaryMuscles.includes(muscle as never);
      })
    );
    if (hasIndirectCoverage && !profile.priorityMuscles.includes(muscle)) {
      continue;
    }

    const muscleLabel = MUSCLE_LABEL_ID[muscle];
    const existsInCatalog = EXERCISES_DATABASE.some(
      (ex) => ex.primaryMuscle === muscle
    );
    if (!existsInCatalog) {
      warnings.push(`Otot ${muscleLabel} belum memiliki gerakan utama di katalog.`);
    } else {
      const hasFilteredCandidate = candidates.some(
        (ex) => ex.primaryMuscle === muscle
      );
      if (!hasFilteredCandidate) {
        warnings.push(
          `Latihan langsung untuk ${muscleLabel} disesuaikan demi keamanan sendi atau ketersediaan alat Anda.`
        );
      } else {
        warnings.push(
          `Latihan langsung untuk ${muscleLabel} di minggu awal dipadatkan agar sesi tetap muat dalam ${profile.sessionMinutes} menit.`
        );
      }
    }
  }

  for (const volumeWarning of limitedVolumeWarnings) {
    warnings.push(volumeWarning);
  }

  // Langkah 9: rationale[] (3-5 kalimat Indonesia singkat)
  const goalPreset = PROGRAM_CONFIG.goals[profile.goal];
  const levelVol = PROGRAM_CONFIG.levelVolume[profile.level];
  const splitLabels = templates.map((t) => t.label).join(", ");
  const rationale: string[] = [
    `Jadwal ${profile.daysPerWeek} hari per minggu memakai split ${splitLabels} agar pembagian beban antar otot terstruktur.`,
    `Volume awal mengikuti level ${profile.level} sebesar ${levelVol.start}–${levelVol.cap} set efektif per minggu untuk otot besar dengan faktor target ${goalPreset.volumeFactor}.`,
    `Set bertambah +${PROGRAM_CONFIG.weeklySetIncrement} per minggu selama ${accumWeeksCount} minggu akumulasi sambil menjaga durasi maksimal ${profile.sessionMinutes} menit per sesi.`,
    `Minggu ke-${mesocycleWeeks} adalah minggu deload. Volume turun ke sekitar ${Math.round(PROGRAM_CONFIG.deloadVolumeFactor * 100)}% dengan target sisa ${PROGRAM_CONFIG.deloadRir} rep agar sistem saraf pulih sebelum siklus baru.`,
  ];

  if (profile.priorityMuscles.length > 0) {
    rationale.push(
      `Otot prioritas ${profile.priorityMuscles.map((m) => MUSCLE_LABEL_ID[m]).join(", ")} mendapat pengali volume ${PROGRAM_CONFIG.priority.volumeMultiplier}x hingga batas kapasitas mingguan.`
    );
  }

  return {
    id: buildDeterministicPlanId(profile),
    createdAt: profile.updatedAt,
    name: `Program ${profile.daysPerWeek} Hari · ${GOAL_LABEL_ID[profile.goal]}`,
    goal: profile.goal,
    level: profile.level,
    daysPerWeek: profile.daysPerWeek,
    mesocycleWeeks,
    weeks,
    rationale,
    warnings,
  };
}
