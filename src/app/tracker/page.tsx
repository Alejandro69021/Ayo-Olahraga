"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play,
  CheckCircle2,
  Layers,
  Activity,
  Shuffle,
  Trash2,
  GripVertical,
  Video,
  Check,
  RotateCcw,
  Lock,
  Clock,
  Trophy,
  Scale,
  Utensils,
  Plus,
  Minus,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Wifi,
  WifiOff,
  Dumbbell,
  Camera,
  Calendar,
  ArrowLeft,
  Square,
  Calculator,
  Flame,
  Link2,
  StickyNote
} from "lucide-react";
import { toast } from "sonner";
import { BodyAnatomyMap, ExerciseAttributeValueEnum, MUSCLE_GROUPS } from "@/components/BodyAnatomyMap";
import { TutorialModal } from "@/components/TutorialModal";
import { FormCoachModal } from "@/components/form-coach/FormCoachModal";
import { WorkoutSummaryModal } from "@/components/WorkoutSummaryModal";
import { FitnessTools } from "@/components/FitnessTools";
import { ProFeatureModal } from "@/components/ProFeatureModal";
import { PlateCalculatorModal } from "@/components/PlateCalculatorModal";
import { ChunkyStepper } from "@/components/ChunkyStepper";
import { EquipmentCard } from "@/components/EquipmentCard";
import {
  BarbellIcon,
  DumbbellIcon,
  BodyweightIcon,
  KettlebellIcon,
  PlateIcon,
  CableMachineIcon,
  BrandLogo
} from "@/components/icons/EquipmentIcons";
import { EXERCISES_DATABASE, ExerciseDetail, getDefaultTrackingMode } from "@/data/exercises";
import {
  saveWorkoutSessionOffline,
  getAllSessionsOffline,
  getRecommendedWeightAndReps,
  type WorkoutSessionPayload,
  type WorkoutSetType,
} from "@/lib/offline-storage";
import {
  SET_TYPE_META,
  cycleSetType,
  detectLivePersonalRecord,
  generateWarmupSets,
  getPreviousExerciseLog,
} from "@/lib/workout-logging";
import {
  buildBalancedWorkoutList,
  filterAndSortExercises,
} from "@/lib/muscle-map";
import {
  ExerciseTargetSpec,
  formatTrackerTargetLine,
  parseTargets,
  resolveExercisesFromQuery,
  parseProgramSessionContext,
  buildProgramBackHref,
  type ProgramSessionContext,
} from "@/components/program/session-link";
import { getActivePlan } from "@/lib/program/storage";
import type { ProgramPlan } from "@/lib/program/program-types";

function buildInitialSets(
  exercises: ExerciseDetail[],
  sessions: WorkoutSessionPayload[],
  targets?: Record<string, ExerciseTargetSpec>
): { [exerciseId: string]: any[] } {
  const initialSets: { [exerciseId: string]: any[] } = {};
  exercises.forEach((ex) => {
    const { weight, reps, isProgressiveIncrease } = getRecommendedWeightAndReps(
      ex.id,
      sessions
    );
    const defaultMode = getDefaultTrackingMode(ex);
    const effectiveWeight = ex.equipment === "bodyweight" ? 0 : weight;
    const planned = targets?.[ex.id];
    const setCount = planned ? planned.sets : 3;
    initialSets[ex.id] = Array.from({ length: setCount }, (_, idx) => {
      const setNumber = idx + 1;
      const defaultReps =
        defaultMode === "time"
          ? 45
          : !planned && setNumber === 3
          ? Math.max(6, reps - 2)
          : reps;
      return {
        id: setNumber,
        setNumber,
        weight: effectiveWeight,
        reps: defaultReps,
        elapsedSeconds: 0,
        completed: false,
        setType: "working" as WorkoutSetType,
        isPR: false,
        isProgressive: ex.equipment !== "bodyweight" && setNumber === 1 ? isProgressiveIncrease : false,
      };
    });
  });
  return initialSets;
}

export default function HomePage() {
  const router = useRouter();
  // Navigation / View Tabs: 'builder' | 'tools'
  const [activeTab, setActiveTab] = useState<"builder" | "tools">("builder");

  // Stepper: 1 = Equipment, 2 = Muscles, 3 = Exercises Selection, 4 = Live Gym Tracker
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState<number>(0);

  // Modals
  const [tutorialExercise, setTutorialExercise] = useState<ExerciseDetail | null>(null);
  const [coachExercise, setCoachExercise] = useState<ExerciseDetail | null>(null);
  const [summarySession, setSummarySession] = useState<WorkoutSessionPayload | null>(null);
  const [isProModalOpen, setIsProModalOpen] = useState<boolean>(false);

  // Offline / Online state
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [offlineSessions, setOfflineSessions] = useState<WorkoutSessionPayload[]>([]);

  // Step 1: Equipment Selection
  const [selectedEquipments, setSelectedEquipments] = useState<string[]>([
    "barbell",
    "dumbbell",
    "bodyweight",
    "kettlebell",
    "plate",
    "cable_machine",
  ]);

  // Step 2: Muscles Selection
  const [selectedMuscles, setSelectedMuscles] = useState<ExerciseAttributeValueEnum[]>([
    ExerciseAttributeValueEnum.CHEST,
  ]);

  // Step 3: Selected Routine Exercises
  const [selectedWorkoutList, setSelectedWorkoutList] = useState<ExerciseDetail[]>([]);
  const skipNextFilterSyncRef = useRef<boolean>(false);
  const [programTargets, setProgramTargets] = useState<Record<string, ExerciseTargetSpec>>({});
  const [programSessionContext, setProgramSessionContext] = useState<ProgramSessionContext>({
    fromProgram: false,
  });
  const [activePlan, setActivePlan] = useState<ProgramPlan | null>(null);

  // Step 4: Live Gym Tracker State
  // { [exerciseId]: [{ id, setNumber, weight, reps, elapsedSeconds, completed, isProgressive }] }
  const [activeSets, setActiveSets] = useState<{ [exerciseId: string]: any[] }>({});
  const [workoutStartTime, setWorkoutStartTime] = useState<number>(0);

  // Live Active Set Stopwatch (clear 2-stage flow: Mulai Set -> Selesaikan Set)
  const [runningSet, setRunningSet] = useState<{
    exerciseId: string;
    setId: number;
    elapsedSeconds: number;
  } | null>(null);
  const [exerciseTrackingModes, setExerciseTrackingModes] = useState<Record<string, "reps" | "time">>({});
  const [showExtraWeightForBw, setShowExtraWeightForBw] = useState<Record<string, boolean>>({});
  const [exerciseNotes, setExerciseNotes] = useState<Record<string, string>>({});
  const [showNoteInput, setShowNoteInput] = useState<Record<string, boolean>>({});
  const [supersetGroups, setSupersetGroups] = useState<Record<string, string>>({});
  const [plateCalcTarget, setPlateCalcTarget] = useState<{
    exerciseId: string;
    exerciseName: string;
    setId: number;
    initialWeightKg: number;
  } | null>(null);

  // Automated Rest Timer State
  const [restTimer, setRestTimer] = useState<{
    active: boolean;
    seconds: number;
    initial: number;
  }>({
    active: false,
    seconds: 0,
    initial: 90,
  });

  // Listen to connectivity & initialize historical offline data
  useEffect(() => {
    let cancelled = false;
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

    const handleOnline = () => {
      setIsOnline(true);
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const search = window.location.search;
    const programExercises = resolveExercisesFromQuery(search, EXERCISES_DATABASE);
    const parsedTargets =
      programExercises.length > 0 ? parseTargets(search, EXERCISES_DATABASE) : {};
    if (programExercises.length > 0) {
      skipNextFilterSyncRef.current = true;
      setSelectedWorkoutList(programExercises);
      setProgramTargets(parsedTargets);
      setProgramSessionContext(parseProgramSessionContext(search));
    }

    getActivePlan().then((plan) => {
      if (cancelled) return;
      setActivePlan(plan);
    });

    getAllSessionsOffline().then((sessions) => {
      if (cancelled) return;
      setOfflineSessions(sessions);
      if (programExercises.length > 0) {
        setActiveSets(buildInitialSets(programExercises, sessions, parsedTargets));
        setWorkoutStartTime(Date.now());
        setCurrentExerciseIndex(0);
        setCurrentStep(4);
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Rest Timer ticking effect
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (restTimer.active && restTimer.seconds > 0) {
      interval = setInterval(() => {
        setRestTimer((prev) => {
          if (prev.seconds <= 1) {
            // Vibrate device on completion
            if (typeof window !== "undefined" && "vibrate" in navigator) {
              navigator.vibrate([200, 100, 200]);
            }
            return { ...prev, active: false, seconds: 0 };
          }
          return { ...prev, seconds: prev.seconds - 1 };
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [restTimer.active, restTimer.seconds]);

  // Live active set stopwatch ticking effect
  useEffect(() => {
    if (!runningSet) return;
    const interval = setInterval(() => {
      setRunningSet((prev) => (prev ? { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 } : null));
    }, 1000);
    return () => clearInterval(interval);
  }, [runningSet !== null]);

  // Scroll to top whenever step or active tab changes so header/page is never cut off
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [currentStep, activeTab]);

  // Equipment List with bespoke vector icons (zero emojis)
  const availableEquipments = [
    {
      id: "barbell",
      name: "Barbell",
      subtitle: "Tongkat & Plat Beban",
      desc: "Latihan beban kompaun untuk kekuatan maksimal dan massa otot.",
      IconComponent: BarbellIcon,
    },
    {
      id: "dumbbell",
      name: "Dumbbell",
      subtitle: "Beban Bebas Unilateral",
      desc: "Rentang gerak lebih dalam dan seimbangkan otot kiri-kanan.",
      IconComponent: DumbbellIcon,
    },
    {
      id: "bodyweight",
      name: "Bodyweight",
      subtitle: "Kalistenik Murni",
      desc: "Kekuatan fungsional berbasis berat tubuh tanpa alat luar.",
      IconComponent: BodyweightIcon,
    },
    {
      id: "kettlebell",
      name: "Kettlebell",
      subtitle: "Beban Besi Balistik",
      desc: "Daya ledak panggul, stamina intensif, dan kekuatan grip.",
      IconComponent: KettlebellIcon,
    },
    {
      id: "plate",
      name: "Weight Plate",
      subtitle: "Beban Plat Bulat",
      desc: "Rotasi inti tubuh, kekuatan genggaman, dan mobilitas bahu.",
      IconComponent: PlateIcon,
    },
    {
      id: "cable_machine",
      name: "Cable & Machine",
      subtitle: "Mesin Katrol & Smith Machine",
      desc: "Isolasi hipertrofi dengan kurva resistensi stabil di seluruh gerak.",
      IconComponent: CableMachineIcon,
    },
  ];

  const equipmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    EXERCISES_DATABASE.forEach((ex) => {
      counts[ex.equipment] = (counts[ex.equipment] || 0) + 1;
    });
    return counts;
  }, []);

  const matchingEquipmentExerciseCount = useMemo(() => {
    return EXERCISES_DATABASE.filter((ex) => selectedEquipments.includes(ex.equipment)).length;
  }, [selectedEquipments]);

  const equipmentPresets: { label: string; ids: string[] }[] = [
    {
      label: "Semua",
      ids: ["barbell", "dumbbell", "bodyweight", "kettlebell", "plate", "cable_machine"],
    },
    {
      label: "Rumahan",
      ids: ["dumbbell", "bodyweight"],
    },
    {
      label: "Tanpa Alat",
      ids: ["bodyweight"],
    },
  ];

  const isPresetActive = (ids: string[]) =>
    ids.length === selectedEquipments.length &&
    ids.every((id) => selectedEquipments.includes(id));

  const toggleEquipment = (id: string) => {
    setSelectedEquipments((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((e) => e !== id) : prev) : [...prev, id]
    );
  };

  const toggleMuscle = (muscle: ExerciseAttributeValueEnum) => {
    setSelectedMuscles((prev) =>
      prev.includes(muscle)
        ? (prev.length > 1 ? prev.filter((m) => m !== muscle) : prev)
        : [...prev, muscle]
    );
  };

  const selectAllMuscles = () => {
    setSelectedMuscles(MUSCLE_GROUPS.map((m) => m.enumVal));
  };

  const clearMuscles = () => {
    setSelectedMuscles([ExerciseAttributeValueEnum.CHEST]);
  };

  // Filter exercises matching selected equipment and muscles
  const filteredExercises = useMemo(() => {
    return filterAndSortExercises(EXERCISES_DATABASE, selectedEquipments, selectedMuscles);
  }, [selectedEquipments, selectedMuscles]);

  // Keep routine list populated whenever filtering changes
  useEffect(() => {
    if (skipNextFilterSyncRef.current) {
      skipNextFilterSyncRef.current = false;
      return;
    }
    setProgramTargets((prev) => (Object.keys(prev).length > 0 ? {} : prev));
    if (filteredExercises.length > 0) {
      setSelectedWorkoutList(
        buildBalancedWorkoutList(
          EXERCISES_DATABASE,
          selectedEquipments,
          selectedMuscles,
          6
        )
      );
    }
  }, [selectedEquipments, selectedMuscles, filteredExercises]);

  // Swap / Shuffle single exercise for one that targets the SAME primary muscle
  const handleSwapExercise = (index: number) => {
    const targetEx = selectedWorkoutList[index];
    if (!targetEx) return;

    const alternatives = EXERCISES_DATABASE.filter(
      (e) =>
        e.id !== targetEx.id &&
        e.primaryMuscle === targetEx.primaryMuscle &&
        selectedEquipments.includes(e.equipment) &&
        !selectedWorkoutList.some((sw) => sw.id === e.id)
    );

    if (alternatives.length > 0) {
      const chosen = alternatives[Math.floor(Math.random() * alternatives.length)];
      const updatedList = [...selectedWorkoutList];
      updatedList[index] = chosen;
      setSelectedWorkoutList(updatedList);

      // If active in tracker, re-initialize sets for new exercise
      if (currentStep === 4) {
        const { weight, reps, isProgressiveIncrease } = getRecommendedWeightAndReps(
          chosen.id,
          offlineSessions
        );
        setActiveSets((prev) => ({
          ...prev,
          [chosen.id]: [
            { id: 1, setNumber: 1, weight, reps, completed: false, isProgressive: isProgressiveIncrease },
            { id: 2, setNumber: 2, weight, reps, completed: false, isProgressive: false },
            { id: 3, setNumber: 3, weight, reps: Math.max(6, reps - 2), completed: false, isProgressive: false },
          ],
        }));
      }
    }
  };

  const handleDeleteExercise = (id: string) => {
    setSelectedWorkoutList((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      setCurrentExerciseIndex((idx) => Math.min(idx, Math.max(0, updated.length - 1)));
      return updated;
    });
  };

  // Start Live Gym Tracker Session with Auto Progressive Overload Pre-filling
  const startWorkoutSession = () => {
    const exercisesToTrack =
      selectedWorkoutList.length > 0 ? selectedWorkoutList : filteredExercises.slice(0, 3);

    setActiveSets(buildInitialSets(exercisesToTrack, offlineSessions, programTargets));
    setWorkoutStartTime(Date.now());
    setCurrentExerciseIndex(0);
    setCurrentStep(4);
  };

  const getExerciseMode = (ex: ExerciseDetail): "reps" | "time" =>
    exerciseTrackingModes[ex.id] ?? getDefaultTrackingMode(ex);

  const toggleExerciseMode = (ex: ExerciseDetail, nextMode: "reps" | "time") => {
    setExerciseTrackingModes((prev) => ({ ...prev, [ex.id]: nextMode }));
    setActiveSets((prev) => {
      const current = prev[ex.id];
      if (!current) return prev;
      return {
        ...prev,
        [ex.id]: current.map((s) =>
          s.completed
            ? s
            : { ...s, reps: nextMode === "time" ? Math.max(15, s.reps < 15 ? 45 : s.reps) : Math.min(20, s.reps > 25 ? 12 : s.reps) }
        ),
      };
    });
  };

  const formatStopwatch = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const startSetTimer = (exerciseId: string, setId: number) => {
    setRestTimer((prev) => (prev.active ? { ...prev, active: false, seconds: 0 } : prev));
    setRunningSet({ exerciseId, setId, elapsedSeconds: 0 });
  };

  const finishRunningSet = (exercise: ExerciseDetail, setId: number) => {
    const elapsed =
      runningSet && runningSet.exerciseId === exercise.id && runningSet.setId === setId
        ? runningSet.elapsedSeconds
        : 0;
    const mode = getExerciseMode(exercise);
    setRunningSet(null);

    const existingList = activeSets[exercise.id] || [];
    const targetBefore = existingList.find((s) => s.id === setId);
    const resolvedReps =
      targetBefore && mode === "time" && elapsed >= 3
        ? elapsed
        : targetBefore?.reps ?? 0;
    const prHit = targetBefore
      ? detectLivePersonalRecord(
          exercise.id,
          {
            weight: Number(targetBefore.weight) || 0,
            reps: Number(resolvedReps) || 0,
            setType: targetBefore.setType,
          },
          offlineSessions,
          existingList.filter((s) => s.completed && s.id !== setId)
        )
      : null;

    if (prHit) {
      toast.success(`${exercise.name} · ${prHit.headline}`);
    }

    setActiveSets((prev) => {
      const current = prev[exercise.id] || [];
      const updated = current.map((s) => {
        if (s.id === setId) {
          return {
            ...s,
            elapsedSeconds: elapsed,
            reps: mode === "time" && elapsed >= 3 ? elapsed : s.reps,
            completed: true,
            isPR: Boolean(prHit),
          };
        }
        return s;
      });

      setRestTimer({ active: true, seconds: 90, initial: 90 });

      const allWillBeCompleted = updated.length > 0 && updated.every((s) => s.completed);
      if (allWillBeCompleted) {
        setTimeout(() => {
          setCurrentExerciseIndex((prevIdx) => {
            const currentEx = selectedWorkoutList[prevIdx];
            if (currentEx && currentEx.id === exercise.id && prevIdx < selectedWorkoutList.length - 1) {
              return prevIdx + 1;
            }
            return prevIdx;
          });
        }, 600);
      }
      return { ...prev, [exercise.id]: updated };
    });
  };

  // Toggle Set Complete -> Automatically Triggers Rest Timer & Live PR Detection
  const toggleSetComplete = (exerciseId: string, setId: number) => {
    if (runningSet && runningSet.exerciseId === exerciseId && runningSet.setId === setId) {
      setRunningSet(null);
    }

    const existingList = activeSets[exerciseId] || [];
    const targetBefore = existingList.find((s) => s.id === setId);
    const willComplete = targetBefore ? !targetBefore.completed : false;
    const exerciseDetail = selectedWorkoutList.find((e) => e.id === exerciseId);
    const prHit =
      willComplete && targetBefore
        ? detectLivePersonalRecord(
            exerciseId,
            {
              weight: Number(targetBefore.weight) || 0,
              reps: Number(targetBefore.reps) || 0,
              setType: targetBefore.setType,
            },
            offlineSessions,
            existingList.filter((s) => s.completed && s.id !== setId)
          )
        : null;

    if (prHit) {
      toast.success(`${exerciseDetail?.name ?? "Rekor Baru"} · ${prHit.headline}`);
    }

    setActiveSets((prev) => {
      const current = prev[exerciseId] || [];
      const updated = current.map((s) => {
        if (s.id === setId) {
          const nextCompleted = !s.completed;
          if (nextCompleted) {
            setRestTimer({
              active: true,
              seconds: 90,
              initial: 90,
            });
          }
          return {
            ...s,
            completed: nextCompleted,
            isPR: nextCompleted ? Boolean(prHit) : false,
          };
        }
        return s;
      });

      const allWillBeCompleted = updated.length > 0 && updated.every((s) => s.completed);
      if (allWillBeCompleted) {
        setTimeout(() => {
          setCurrentExerciseIndex((prevIdx) => {
            const currentEx = selectedWorkoutList[prevIdx];
            if (currentEx && currentEx.id === exerciseId && prevIdx < selectedWorkoutList.length - 1) {
              return prevIdx + 1;
            }
            return prevIdx;
          });
        }, 600);
      }

      return { ...prev, [exerciseId]: updated };
    });
  };

  // Fase 1: Workout Set Types, Add/Remove Sets, Warmup Sets, Previous Autofill, Supersets
  const handleCycleSetType = (exerciseId: string, setId: number) => {
    setActiveSets((prev) => {
      const current = prev[exerciseId] || [];
      return {
        ...prev,
        [exerciseId]: current.map((s) =>
          s.id === setId ? { ...s, setType: cycleSetType(s.setType) } : s
        ),
      };
    });
  };

  const handleAddSet = (exercise: ExerciseDetail) => {
    setActiveSets((prev) => {
      const current = prev[exercise.id] || [];
      const last = current[current.length - 1];
      const nextId =
        current.reduce((maxId, s) => Math.max(maxId, Number(s.id) || 0), 0) + 1;
      const newSet = {
        id: nextId,
        setNumber: current.length + 1,
        weight: last ? last.weight : exercise.equipment === "bodyweight" ? 0 : 20,
        reps: last ? last.reps : getExerciseMode(exercise) === "time" ? 45 : 10,
        elapsedSeconds: 0,
        completed: false,
        setType: "working" as WorkoutSetType,
        isPR: false,
        isProgressive: false,
      };
      return {
        ...prev,
        [exercise.id]: [...current, newSet],
      };
    });
  };

  const handleRemoveSet = (exerciseId: string, setId: number) => {
    if (runningSet && runningSet.exerciseId === exerciseId && runningSet.setId === setId) {
      setRunningSet(null);
    }
    setActiveSets((prev) => {
      const current = prev[exerciseId] || [];
      if (current.length <= 1) return prev;
      const filtered = current
        .filter((s) => s.id !== setId)
        .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
      return {
        ...prev,
        [exerciseId]: filtered,
      };
    });
  };

  const handleInsertWarmupSets = (exercise: ExerciseDetail) => {
    const current = activeSets[exercise.id] || [];
    const hasUncompletedWarmup = current.some((s) => (s.setType ?? "working") === "warmup" && !s.completed);
    if (hasUncompletedWarmup) {
      setActiveSets((prev) => {
        const list = (prev[exercise.id] || []).filter((s) => !((s.setType ?? "working") === "warmup" && !s.completed));
        return { ...prev, [exercise.id]: list.map((s, idx) => ({ ...s, setNumber: idx + 1 })) };
      });
      toast.info("Set pemanasan dihapus.");
      return;
    }
    const firstWorking =
      current.find((s) => (s.setType ?? "working") === "working") ?? current[0];
    const workingWeight = Number(firstWorking?.weight) || 0;
    if (workingWeight <= 0) {
      toast.error("Isi beban kerja terlebih dahulu untuk menghitung set pemanasan.");
      return;
    }

    const minFloor = exercise.equipment === "barbell" ? 20 : 5;
    const warmups = generateWarmupSets(workingWeight, minFloor);
    if (warmups.length === 0) {
      toast.error("Beban kerja terlalu ringan untuk set pemanasan otomatis.");
      return;
    }

    setActiveSets((prev) => {
      const list = prev[exercise.id] || [];
      const maxId = list.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0);
      const newWarmupRows = warmups.map((w, idx) => ({
        id: maxId + idx + 1,
        setNumber: idx + 1,
        weight: w.weight,
        reps: w.reps,
        elapsedSeconds: 0,
        completed: false,
        setType: "warmup" as WorkoutSetType,
        isPR: false,
        isProgressive: false,
      }));
      const merged = [...newWarmupRows, ...list].map((s, idx) => ({
        ...s,
        setNumber: idx + 1,
      }));
      return { ...prev, [exercise.id]: merged };
    });
    toast.success(`${warmups.length} set pemanasan ditambahkan untuk ${exercise.name}.`);
  };

  const applyPreviousSetValues = (
    exerciseId: string,
    setId: number,
    prevWeight: number,
    prevReps: number
  ) => {
    setActiveSets((prev) => {
      const current = prev[exerciseId] || [];
      return {
        ...prev,
        [exerciseId]: current.map((s) =>
          s.id === setId && !s.completed
            ? { ...s, weight: prevWeight, reps: prevReps }
            : s
        ),
      };
    });
  };

  const handleToggleSuperset = (exIdx: number) => {
    const cur = selectedWorkoutList[exIdx];
    const next = selectedWorkoutList[exIdx + 1];
    if (!cur || !next) return;

    setSupersetGroups((prev) => {
      const updated = { ...prev };
      const existingCur = updated[cur.id];
      const existingNext = updated[next.id];
      if (existingCur && existingCur === existingNext) {
        delete updated[cur.id];
        delete updated[next.id];
        toast.info(`Superset ${existingCur} dilepas.`);
        return updated;
      }

      const used = new Set(Object.values(updated));
      const letters = ["A", "B", "C", "D", "E", "F"];
      const label = existingCur || letters.find((l) => !used.has(l)) || "A";
      updated[cur.id] = label;
      updated[next.id] = label;
      toast.success(`Superset ${label} aktif: ${cur.name} + ${next.name}`);
      return updated;
    });
  };

  // Adjust Weight / Reps in Set
  const updateSetMetric = (
    exerciseId: string,
    setId: number,
    field: "weight" | "reps",
    delta: number
  ) => {
    setActiveSets((prev) => {
      const current = prev[exerciseId] || [];
      const updated = current.map((s) => {
        if (s.id === setId) {
          const nextVal = Math.max(0, Number((s[field] + delta).toFixed(1)));
          return { ...s, [field]: nextVal };
        }
        return s;
      });
      return { ...prev, [exerciseId]: updated };
    });
  };

  // Direct set update from Chunky Stepper
  const setSetMetricDirect = (
    exerciseId: string,
    setId: number,
    field: "weight" | "reps",
    value: number
  ) => {
    setActiveSets((prev) => {
      const current = prev[exerciseId] || [];
      const updated = current.map((s) => {
        if (s.id === setId) {
          return { ...s, [field]: value };
        }
        return s;
      });
      return { ...prev, [exerciseId]: updated };
    });
  };

  const handleCoachComplete = (summary: { repsAnalyzed: number; avgScore: number; topIssues: { checkId: string; count: number }[] }) => {
    if (!coachExercise) return;
    const firstUnfinished = (activeSets[coachExercise.id] || []).find((s) => !s.completed);
    if (firstUnfinished && summary.repsAnalyzed > 0) {
      setSetMetricDirect(coachExercise.id, firstUnfinished.id, "reps", summary.repsAnalyzed);
      setActiveSets((prev) => ({ ...prev, [coachExercise.id]: (prev[coachExercise.id] || []).map((s) => s.id === firstUnfinished.id ? { ...s, formSummary: summary } : s) }));
    }
    setCoachExercise(null);
  };

  // End Workout Session & Generate Shareable Card (NO BROWSER ALERT)
  const finishWorkoutSession = async () => {
    const duration = Math.max(1, Math.floor((Date.now() - workoutStartTime) / 1000));
    let totalVolume = 0;
    let totalRepsCount = 0;
    const sessionExercises: any[] = [];

    selectedWorkoutList.forEach((ex) => {
      const sets = activeSets[ex.id] || [];
      const completedSets = sets.filter((s) => s.completed);
      completedSets.forEach((s) => {
        totalVolume += Number(s.weight) * Number(s.reps);
        totalRepsCount += Number(s.reps);
      });
      if (completedSets.length > 0) {
        const trimmedNote = exerciseNotes[ex.id]?.trim();
        sessionExercises.push({
          id: ex.id,
          name: ex.name,
          sets: completedSets,
          ...(trimmedNote ? { note: trimmedNote } : {}),
          ...(supersetGroups[ex.id] ? { supersetGroup: supersetGroups[ex.id] } : {}),
          primaryMuscle: ex.primaryMuscle,
          secondaryMuscles: ex.secondaryMuscles,
        });
      }
    });

    let prsBroken = 0;
    if (offlineSessions.length > 0) {
      sessionExercises.forEach((ex) => {
        let hasPriorCompletedSet = false;
        let prevBestWeight = 0;
        let prevBestReps = 0;

        offlineSessions.forEach((hist) => {
          const match = hist.exercises?.find((he) => he.id === ex.id);
          if (!match) return;
          match.sets.forEach((hs) => {
            if (!hs.completed) return;
            hasPriorCompletedSet = true;
            const w = Number(hs.weight) || 0;
            const r = Number(hs.reps) || 0;
            if (w > prevBestWeight) prevBestWeight = w;
            if (r > prevBestReps) prevBestReps = r;
          });
        });

        if (!hasPriorCompletedSet) return;

        let curBestWeight = 0;
        let curBestReps = 0;
        ex.sets.forEach((cs: any) => {
          const w = Number(cs.weight) || 0;
          const r = Number(cs.reps) || 0;
          if (w > curBestWeight) curBestWeight = w;
          if (r > curBestReps) curBestReps = r;
        });

        if (
          curBestWeight > prevBestWeight ||
          (prevBestWeight === 0 && curBestWeight === 0 && curBestReps > prevBestReps)
        ) {
          prsBroken += 1;
        }
      });
    }

    const hasProgramMeta =
      programSessionContext.fromProgram &&
      typeof programSessionContext.weekIndex === "number" &&
      Boolean(programSessionContext.sessionLabel);

    const payload: WorkoutSessionPayload = {
      id: "session-" + Date.now(),
      title: hasProgramMeta
        ? `Minggu ${programSessionContext.weekIndex} • ${programSessionContext.sessionLabel}`
        : "Sesi Latihan " + new Date().toLocaleDateString("id-ID", { weekday: "long" }),
      startedAt: workoutStartTime || Date.now() - 3600000,
      endedAt: Date.now(),
      durationSeconds: duration,
      totalVolumeKg: Math.round(totalVolume),
      totalReps: totalRepsCount,
      prsBroken,
      exercises: sessionExercises,
      plannedExerciseIds: selectedWorkoutList.map((ex) => ex.id),
      ...(hasProgramMeta
        ? {
            programContext: {
              weekIndex: programSessionContext.weekIndex!,
              sessionLabel: programSessionContext.sessionLabel!,
            },
          }
        : {}),
      synced: false,
    };

    // Save offline first
    await saveWorkoutSessionOffline(payload);
    const updatedHistory = await getAllSessionsOffline();
    setOfflineSessions(updatedHistory);

    // Reset scroll to top immediately so page header is fully visible
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    // Open celebratory summary modal
    setSummarySession(payload);
    setCurrentStep(1);
    setRestTimer({ active: false, seconds: 0, initial: 90 });
  };

  return (
    <div className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* 1. TOP HEADER & SPORTY BRANDING */}
      <header className="border-b border-white/[0.08] pb-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div
            onClick={() => {
              setCurrentStep(1);
              setActiveTab("builder");
            }}
            className="flex items-center gap-3 cursor-pointer group select-none"
            title="Reset ke langkah 1"
          >
            <div className="w-10 h-10 rounded-xl bg-[#DFFF00] flex items-center justify-center text-black group-hover:scale-105 transition-transform shrink-0">
              <BrandLogo className="w-5 h-5 stroke-[2.8]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-metric text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-white group-hover:text-[#DFFF00] transition-colors leading-none">
                  LOKCIN
                </h1>
                
              </div>
              <p className="text-[11px] text-zinc-400 mt-1 font-sans leading-none">
                Pelacak beban, peta otot interaktif, dan progressive overload.
              </p>
            </div>
          </div>

          {/* Global Action Bar */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto sm:justify-end">
            <Link
              href="/"
              className="flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-transparent hover:bg-[#18181B] border border-white/[0.08] hover:border-white/20 text-zinc-400 hover:text-white text-xs font-metric font-bold uppercase tracking-wide transition-colors"
              title="Kembali ke Beranda"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>BERANDA</span>
            </Link>

            <Link
              href={activePlan ? "/program" : "/program/new"}
              className="flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-[#141417] hover:bg-zinc-800 border border-white/10 hover:border-[#DFFF00]/40 text-zinc-100 text-xs font-metric font-bold uppercase tracking-wide transition-colors"
              title={activePlan ? "Lihat jadwal program aktif" : "Susun jadwal latihan 5 minggu"}
            >
              <Calendar className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>{activePlan ? "JADWAL" : "BUAT JADWAL"}</span>
            </Link>

            <Link
              href="/progress"
              className="flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-[#141417] hover:bg-zinc-800 border border-white/10 hover:border-[#DFFF00]/40 text-zinc-100 text-xs font-metric font-bold uppercase tracking-wide transition-colors"
              title="Lihat grafik progres, streak, laporan bulanan, dan ukuran tubuh"
            >
              <Activity className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>PROGRES</span>
            </Link>

            <button
              onClick={() => setActiveTab(activeTab === "builder" ? "tools" : "builder")}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl border text-xs font-metric font-bold uppercase tracking-wide transition-colors ${
                activeTab === "tools"
                  ? "bg-[#DFFF00]/12 hover:bg-[#DFFF00]/20 text-[#DFFF00] border-[#DFFF00]/40"
                  : "bg-[#141417] hover:bg-zinc-800 border-white/10 hover:border-[#DFFF00]/40 text-zinc-100"
              }`}
            >
              <Utensils className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>{activeTab === "tools" ? "KEMBALI LATIHAN" : "ALAT & DATA"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* AUTOMATED REST TIMER FLOATING BAR */}
      {restTimer.active && (
        <div className="sticky top-4 z-40 w-full max-w-md mx-auto p-3.5 rounded-2xl bg-[#111113] border border-white/15 flex items-center justify-between animate-in slide-in-from-top-3 duration-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#DFFF00] text-black flex items-center justify-center">
              <Clock className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#DFFF00] block leading-tight font-metric">
                REST TIMER
              </span>
              <span className="font-metric text-2xl font-black text-white tabular-nums tracking-tight">
                {Math.floor(restTimer.seconds / 60)}:
                {String(restTimer.seconds % 60).padStart(2, "0")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setRestTimer((p) => ({ ...p, seconds: p.seconds + 30 }))}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-metric font-bold border border-white/10"
            >
              +30S
            </button>
            <button
              onClick={() => setRestTimer({ active: false, seconds: 0, initial: 90 })}
              className="px-3.5 py-1.5 rounded-lg bg-[#DFFF00] hover:bg-[#EAFF4D] text-black text-xs font-metric font-extrabold uppercase transition-colors"
            >
              LEWATI
            </button>
          </div>
        </div>
      )}

      {/* MAIN VIEW: FITNESS TOOLS SECTION */}
      {activeTab === "tools" && <FitnessTools />}

      {/* MAIN VIEW: WORKOUT BUILDER & TRACKER */}
      {activeTab === "builder" && (
        <>
          {/* 2. FOUR-STEP WORKOUT PROGRESSION STEPPER */}
          {currentStep < 4 && (
          <div
            aria-label="Tahapan latihan"
            className="flex items-start max-w-2xl mx-auto px-2 sm:px-4 py-2 select-none pointer-events-none"
          >
            {/* Step 1: Equipment */}
            <div className="flex flex-col items-center shrink-0">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-metric font-bold text-xs transition-colors ${
                  currentStep > 1
                    ? "bg-[#DFFF00] text-black"
                    : currentStep === 1
                    ? "bg-[#DFFF00] text-black ring-2 ring-white/25"
                    : "bg-[#18181B] text-zinc-400 border border-white/10"
                }`}
              >
                {currentStep > 1 ? <Check className="w-4 h-4 stroke-[3.5]" /> : "1"}
              </div>
              <span
                className={`text-xs font-bold mt-1.5 font-metric tracking-wide ${
                  currentStep >= 1 ? "text-white" : "text-zinc-600"
                }`}
              >
                ALAT
              </span>
              <span className="text-[10px] text-zinc-500 hidden xs:inline">Pilih Alat</span>
            </div>

            {/* Connecting Line 1 -> 2 */}
            <div className="flex-1 flex items-center px-1.5 sm:px-3 pt-[17px]">
              <div
                className={`w-full h-0.5 transition-colors duration-300 ${
                  currentStep > 1 ? "bg-[#DFFF00]" : "bg-zinc-800"
                }`}
              />
            </div>

            {/* Step 2: Muscles */}
            <div className="flex flex-col items-center shrink-0">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-metric font-bold text-xs transition-colors ${
                  currentStep > 2
                    ? "bg-[#DFFF00] text-black"
                    : currentStep === 2
                    ? "bg-[#DFFF00] text-black ring-2 ring-white/25"
                    : "bg-[#121215] text-zinc-600 border border-white/[0.06]"
                }`}
              >
                {currentStep > 2 ? <Check className="w-4 h-4 stroke-[3.5]" /> : "2"}
              </div>
              <span
                className={`text-xs font-bold mt-1.5 font-metric tracking-wide ${
                  currentStep >= 2 ? "text-white" : "text-zinc-600"
                }`}
              >
                OTOT
              </span>
              <span className="text-[10px] text-zinc-500 hidden xs:inline">Heatmap</span>
            </div>

            {/* Connecting Line 2 -> 3 */}
            <div className="flex-1 flex items-center px-1.5 sm:px-3 pt-[17px]">
              <div
                className={`w-full h-0.5 transition-colors duration-300 ${
                  currentStep > 2 ? "bg-[#DFFF00]" : "bg-zinc-800"
                }`}
              />
            </div>

            {/* Step 3: Exercises */}
            <div className="flex flex-col items-center shrink-0">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-metric font-bold text-xs transition-colors ${
                  currentStep > 3
                    ? "bg-[#DFFF00] text-black"
                    : currentStep === 3
                    ? "bg-[#DFFF00] text-black ring-2 ring-white/25"
                    : "bg-[#121215] text-zinc-600 border border-white/[0.06]"
                }`}
              >
                {currentStep > 3 ? <Check className="w-4 h-4 stroke-[3.5]" /> : "3"}
              </div>
              <span
                className={`text-xs font-bold mt-1.5 font-metric tracking-wide ${
                  currentStep >= 3 ? "text-white" : "text-zinc-600"
                }`}
              >
                GERAKAN
              </span>
              <span className="text-[10px] text-zinc-500 hidden xs:inline">Rutinitas</span>
            </div>

            {/* Connecting Line 3 -> 4 */}
            <div className="flex-1 flex items-center px-1.5 sm:px-3 pt-[17px]">
              <div
                className={`w-full h-0.5 transition-colors duration-300 ${
                  currentStep >= 4 ? "bg-[#DFFF00]" : "bg-zinc-800"
                }`}
              />
            </div>

            {/* Step 4: Live Gym Tracker */}
            <div
              className={`flex flex-col items-center shrink-0 ${
                currentStep === 4 ? "opacity-100" : "opacity-60"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-metric font-bold text-xs transition-colors ${
                  currentStep === 4
                    ? "bg-[#DFFF00] text-black ring-2 ring-white/25"
                    : "bg-[#121215] text-zinc-600 border border-white/[0.06]"
                }`}
              >
                <Activity className="w-4 h-4 fill-current" />
              </div>
              <span
                className={`text-xs font-bold mt-1.5 font-metric tracking-wide ${
                  currentStep === 4 ? "text-white" : "text-zinc-600"
                }`}
              >
                TRACKER
              </span>
              <span className="text-[10px] text-zinc-500 hidden xs:inline">Live Sesi</span>
            </div>
          </div>
          )}

          {/* ================= STEP 1: PILIH ALAT ================= */}
          {currentStep === 1 && (
            <section className="space-y-4 animate-in fade-in duration-200">
              {/* Compact Header + Quick Presets */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#DFFF00] font-metric block mb-0.5">
                    LANGKAH 1 DARI 4
                  </span>
                  <h2 className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white tracking-tight">
                    ALAT YANG TERSEDIA HARI INI
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5 font-sans">
                    Ketuk kartu di bawah untuk memilih atau menonaktifkan alat.
                  </p>
                </div>

                {/* 1-Tap Equipment Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500 font-sans mr-0.5">
                    Pilih cepat:
                  </span>
                  {equipmentPresets.map((preset) => {
                    const active = isPresetActive(preset.ids);
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setSelectedEquipments(preset.ids)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          active
                            ? "bg-zinc-800 border-white/25 text-white"
                            : "bg-transparent border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Uniform 3x2 Equipment Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {availableEquipments.map((eq) => (
                  <EquipmentCard
                    key={eq.id}
                    id={eq.id}
                    name={eq.name}
                    subtitle={eq.subtitle}
                    desc={eq.desc}
                    countLabel={`${equipmentCounts[eq.id] ?? 0} gerakan`}
                    IconComponent={eq.IconComponent}
                    selected={selectedEquipments.includes(eq.id)}
                    onToggle={() => toggleEquipment(eq.id)}
                  />
                ))}
              </div>

              {/* Above-the-Fold Summary & Action Bar */}
              <div className="p-3.5 sm:px-5 rounded-2xl bg-[#111113] border border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#DFFF00]" />
                  <span>
                    <strong className="text-white font-semibold">
                      {selectedEquipments.length} alat
                    </strong>{" "}
                    dipilih ·{" "}
                    <strong className="text-[#DFFF00] font-semibold">
                      {matchingEquipmentExerciseCount} gerakan
                    </strong>{" "}
                    siap dipakai
                  </span>
                </div>

                <button
                  onClick={() => setCurrentStep(2)}
                  disabled={selectedEquipments.length === 0}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] disabled:opacity-40 disabled:cursor-not-allowed text-black font-metric font-extrabold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  <span>LANJUT PILIH OTOT</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </section>
          )}

          {/* ================= STEP 2: PILIH TARGET OTOT (INTERACTIVE ANATOMY) ================= */}
          {currentStep === 2 && (
            <section className="space-y-4 animate-in fade-in duration-200">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-[#DFFF00] font-metric block mb-0.5">
                  LANGKAH 2 DARI 4
                </span>
                <h2 className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white tracking-tight">
                  PILIH KELOMPOK OTOT SASARAN
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5 font-sans">
                  Ketuk bagian tubuh pada peta anatomi untuk memfokuskan latihan hari ini.
                </p>
              </div>

              {/* Interactive 3D Anatomy Map */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-3.5 sm:p-6">
                <BodyAnatomyMap
                  selectedMuscles={selectedMuscles}
                  onToggleMuscle={toggleMuscle}
                  onSelectAll={selectAllMuscles}
                  onClearMuscles={clearMuscles}
                />
              </div>

              <div className="p-3.5 sm:px-5 rounded-2xl bg-[#111113] border border-white/[0.08] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <button
                  onClick={() => setCurrentStep(1)}
                  className="px-5 py-2.5 min-h-[44px] sm:min-h-0 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white font-metric font-bold text-xs uppercase tracking-wider transition-colors text-center"
                >
                  KEMBALI
                </button>
                <button
                  onClick={() => setCurrentStep(3)}
                  disabled={selectedMuscles.length === 0 || filteredExercises.length === 0}
                  className="px-6 py-2.5 min-h-[44px] sm:min-h-0 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] disabled:opacity-40 disabled:cursor-not-allowed text-black font-metric font-extrabold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  LIHAT {filteredExercises.length} GERAKAN <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </section>
          )}

          {/* ================= STEP 3: EXERCISES LIST & WORKOUT BUILDER ================= */}
          {currentStep === 3 && (
            <section className="space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-2 pb-3 border-b border-white/[0.08]">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#DFFF00] font-metric block mb-0.5">
                    LANGKAH 3 DARI 4
                  </span>
                  <h2 className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white tracking-tight">
                    SUSUN RUTINITAS · {filteredExercises.length} PILIHAN
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5 font-sans">
                    Ketuk pratinjau untuk video teknik, atau tukar gerakan sejenis. Alat aktif:{" "}
                    <span className="text-[#DFFF00] font-semibold">
                      {selectedEquipments.join(", ").toUpperCase()}
                    </span>
                  </p>
                </div>
              </div>

              {/* Exercise Rows */}
              <div className="space-y-2.5">
                {selectedWorkoutList.map((exercise, idx) => (
                  <div
                    key={exercise.id}
                    className="flex items-center gap-3 p-3 sm:p-3.5 bg-[#111113] hover:bg-[#161619] border border-white/[0.08] hover:border-[#DFFF00]/40 rounded-2xl transition-colors group"
                  >
                    <GripVertical className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 shrink-0 hidden sm:block" />

                    {/* Thumbnail video demo */}
                    <div
                      onClick={() => setTutorialExercise(exercise)}
                      className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-black border border-white/10 cursor-pointer group/thumb"
                    >
                      {exercise.fullVideoImageUrl ? (
                        <>
                          <img
                            src={exercise.fullVideoImageUrl}
                            alt={exercise.name}
                            className="w-full h-full object-cover group-hover/thumb:scale-110 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-black/30 group-hover/thumb:bg-black/10 flex items-center justify-center">
                            <Play className="w-4 h-4 text-white fill-white/80" />
                          </div>
                        </>
                      ) : (
                        <div className="w-full h-full bg-zinc-900 flex items-center justify-center text-zinc-500">
                          <Dumbbell className="w-5 h-5" />
                        </div>
                      )}
                    </div>

                    {/* Title & Muscle Badge */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span
                          onClick={() => setTutorialExercise(exercise)}
                          className="text-xs sm:text-sm font-bold text-white hover:text-[#DFFF00] cursor-pointer leading-snug"
                        >
                          {exercise.name}
                        </span>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 shrink-0 font-metric tracking-wider">
                          {exercise.primaryMuscleName.split("(")[0].trim()}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2 mt-1 text-[11px] text-zinc-400 font-sans min-w-0">
                        <span className="text-zinc-200 font-bold font-metric tracking-wide shrink-0">{exercise.equipmentLabel}</span>
                        <span className="shrink-0">•</span>
                        <span className="truncate">{exercise.primaryMuscleName}</span>
                      </div>
                    </div>

                    {/* Actions: Swap Gerakan Sejenis & Delete */}
                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                      <button
                        onClick={() => handleSwapExercise(idx)}
                        className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#18181B] text-zinc-400 hover:text-[#DFFF00] border border-white/[0.08] hover:border-[#DFFF00]/35 transition-colors"
                        title="Ganti dengan latihan sejenis"
                      >
                        <Shuffle className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteExercise(exercise.id)}
                        className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#18181B] text-zinc-400 hover:text-rose-400 border border-white/[0.08] hover:border-rose-500/35 transition-colors"
                        title="Hapus dari jadwal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 sm:px-5 rounded-2xl bg-[#111113] border border-white/[0.08] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <button
                  onClick={() => setCurrentStep(2)}
                  className="px-5 py-2.5 min-h-[44px] sm:min-h-0 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white font-metric font-bold text-xs uppercase tracking-wider transition-colors text-center"
                >
                  KEMBALI
                </button>
                <button
                  onClick={startWorkoutSession}
                  disabled={selectedWorkoutList.length === 0}
                  className="px-6 py-2.5 min-h-[44px] sm:min-h-0 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] disabled:opacity-40 disabled:cursor-not-allowed text-black font-metric font-extrabold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  MULAI LATIHAN SEKARANG <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </section>
          )}

          {/* ================= STEP 4: LIVE GYM TRACKER (3D COVER FLOW & PEAKING CARD CAROUSEL) ================= */}
          {currentStep === 4 && (
            <section className="space-y-4 animate-in fade-in duration-200 max-w-xl sm:max-w-2xl mx-auto w-full">
              {/* Tracker Top Bar: Exit button & Exercise counter */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800 px-1">
                <div className="flex items-center gap-2">
                  {programSessionContext.fromProgram ? (
                    <>
                      <Link
                        href={buildProgramBackHref(programSessionContext)}
                        className="px-3.5 py-1.5 bg-lime-400/15 hover:bg-lime-400/25 border border-lime-400/40 text-lime-300 font-metric font-bold text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center gap-1.5"
                        title="Kembali ke jadwal program"
                      >
                        <ChevronLeft className="w-3.5 h-3.5 text-lime-400" />
                        <span>JADWAL PROGRAM</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProgramSessionContext({ fromProgram: false });
                          setCurrentStep(1);
                        }}
                        className="px-3 py-1.5 bg-[#141414] hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white font-metric font-bold text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center gap-1.5"
                        title="Kembali ke menu latihan utama"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
                        <span>MENU LATIHAN</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCurrentStep(1)}
                      className="px-3.5 py-1.5 bg-[#141414] hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white font-metric font-bold text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center gap-1.5"
                      title="Keluar dari sesi gym"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
                      <span>KELUAR SESI</span>
                    </button>
                  )}
                </div>

                <div className="text-right ml-auto">
                  <span className="text-[10px] font-black uppercase tracking-widest text-lime-400 flex items-center justify-end gap-1.5 font-metric">
                    <span className="w-2 h-2 rounded-full bg-lime-400" />
                    {programSessionContext.fromProgram
                      ? [
                          programSessionContext.weekIndex ? `Minggu ${programSessionContext.weekIndex}` : null,
                          programSessionContext.sessionLabel || "Program Aktif",
                        ]
                          .filter(Boolean)
                          .join(" • ")
                      : "SESI AKTIF"}
                  </span>
                  <span className="font-metric text-xs font-bold text-zinc-400">
                    Latihan {currentExerciseIndex + 1} dari {selectedWorkoutList.length}
                  </span>
                </div>
              </div>

              {/* Exercise Indicators (Pills / Dots) for Quick Direct Jump */}
              <div className="flex items-center justify-center gap-1.5 py-1">
                {selectedWorkoutList.map((ex, idx) => {
                  const exSets = activeSets[ex.id] || [];
                  const isDone = exSets.length > 0 && exSets.every((s: any) => s.completed);
                  const isCurrent = idx === currentExerciseIndex;

                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => setCurrentExerciseIndex(idx)}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        isCurrent
                          ? "w-8 bg-lime-400"
                          : isDone
                          ? "w-3 bg-zinc-500"
                          : "w-2 bg-zinc-800 hover:bg-zinc-700"
                      }`}
                      title={`${idx + 1}. ${ex.name}`}
                    />
                  );
                })}
              </div>

              {/* 3D COVER FLOW / PEEKING CARDS CAROUSEL CONTAINER */}
              <div className="relative overflow-hidden w-full py-2">
                {/* Floating Chevron Navigation Buttons (Nike Airmax Style) */}
                {currentExerciseIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setCurrentExerciseIndex((prev) => Math.max(0, prev - 1))}
                    aria-label="Latihan Sebelumnya"
                    className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#18181B] hover:bg-zinc-800 active:scale-95 text-white border border-white/15 flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
                  </button>
                )}

                {currentExerciseIndex < selectedWorkoutList.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setCurrentExerciseIndex((prev) => Math.min(selectedWorkoutList.length - 1, prev + 1))}
                    aria-label="Latihan Berikutnya"
                    className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#18181B] hover:bg-zinc-800 active:scale-95 text-white border border-white/15 flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                  </button>
                )}

                {/* Sliding Cards Track with Math-Exact Symmetric Peeking (90% mobile, 78% desktop) */}
                <div
                  className="flex transition-transform duration-500 ease-out will-change-transform items-start [--card-w:90%] sm:[--card-w:78%] [--card-offset:5%] sm:[--card-offset:11%] [--card-gap:10px] sm:[--card-gap:14px]"
                  style={{
                    transform: `translateX(calc(var(--card-offset) - ${currentExerciseIndex} * (var(--card-w) + var(--card-gap))))`,
                  }}
                >
                  {selectedWorkoutList.map((exercise, exIdx) => {
                    const sets = activeSets[exercise.id] || [];
                    const allDone = sets.length > 0 && sets.every((s) => s.completed);
                    const isLastExercise = exIdx === selectedWorkoutList.length - 1;
                    const isActive = exIdx === currentExerciseIndex;

                    return (
                      <div
                        key={exercise.id}
                        onClick={() => {
                          if (!isActive) setCurrentExerciseIndex(exIdx);
                        }}
                        style={{ width: "var(--card-w)", marginRight: "var(--card-gap)" }}
                        className={`shrink-0 transition-all duration-500 ease-out rounded-3xl select-none ${
                          isActive
                            ? "scale-100 opacity-100 z-20 pointer-events-auto"
                            : "scale-[0.90] opacity-35 hover:opacity-60 z-10 cursor-pointer pointer-events-auto"
                        }`}
                      >
                        <div
                          className={`rounded-3xl p-3.5 sm:p-5 space-y-4 transition-colors duration-300 ${
                            isActive
                              ? "bg-[#111113] border border-[#DFFF00]/35"
                              : "bg-[#0D0D10] border border-white/[0.08]"
                          }`}
                        >
                          {/* Exercise Header */}
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <div
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl font-metric font-extrabold text-xs sm:text-sm flex items-center justify-center shrink-0 border transition-all ${
                                allDone
                                  ? "bg-lime-400 border-lime-400 text-black font-bold"
                                  : "bg-zinc-800 border-zinc-700 text-zinc-200"
                              }`}
                            >
                              {allDone ? <Check className="w-4 h-4 stroke-[3.5]" /> : exIdx + 1}
                            </div>

                            <div
                              onClick={(e) => {
                                if (isActive) {
                                  e.stopPropagation();
                                  setTutorialExercise(exercise);
                                }
                              }}
                              className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden shrink-0 bg-black border border-zinc-800 cursor-pointer group/thumb"
                            >
                              {exercise.fullVideoImageUrl ? (
                                <>
                                  <img
                                    src={exercise.fullVideoImageUrl}
                                    alt={exercise.name}
                                    className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform"
                                  />
                                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                    <Play className="w-3.5 h-3.5 text-white fill-white" />
                                  </div>
                                </>
                              ) : (
                                <div className="w-full h-full bg-zinc-900 flex items-center justify-center text-zinc-500">
                                  <Dumbbell className="w-4 h-4" />
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <h3 className="text-sm sm:text-base font-black text-white truncate font-sans">
                                {exercise.name}
                              </h3>
                              {isActive && programTargets[exercise.id] && (
                                <p className="text-[11px] text-lime-300/90 mt-0.5 font-sans">
                                  {formatTrackerTargetLine(exercise.id, programTargets[exercise.id])}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    if (isActive) {
                                      e.stopPropagation();
                                      setTutorialExercise(exercise);
                                    }
                                  }}
                                  className="text-[11px] text-lime-400 hover:underline flex items-center gap-1 font-bold font-metric tracking-wide"
                                >
                                  <Video className="w-3 h-3" /> TUTORIAL
                                </button>
                                {exercise.formCoach && (
                                  <>
                                    <span className="text-zinc-600">•</span>
                                    <button type="button" onClick={(e) => { if (isActive) { e.stopPropagation(); setCoachExercise(exercise); } }} className="text-[11px] text-lime-400 hover:underline flex items-center gap-1 font-bold font-metric tracking-wide">
                                      <Camera className="w-3 h-3" /> CEK FORM
                                    </button>
                                  </>
                                )}
                                <span className="text-zinc-600">•</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    if (isActive) {
                                      e.stopPropagation();
                                      handleSwapExercise(exIdx);
                                    }
                                  }}
                                  className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 font-sans"
                                  title="Ganti dengan latihan sejenis"
                                >
                                  <Shuffle className="w-3 h-3" /> Ganti
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Toolbar Fase 1: Mode Switcher, Pemanasan, Piringan, Superset, Beban Tambahan */}
                          {isActive && (() => {
                            const isBodyweightEx = exercise.equipment === "bodyweight";
                            const hasNextEx = exIdx < selectedWorkoutList.length - 1;
                            const nextEx = hasNextEx ? selectedWorkoutList[exIdx + 1] : null;
                            const currentSuperset = supersetGroups[exercise.id];
                            const linkedWithNext = Boolean(
                              currentSuperset && nextEx && supersetGroups[nextEx.id] === currentSuperset
                            );
                            const prevLog = getPreviousExerciseLog(exercise.id, offlineSessions);
                            const activeWeightForCalc =
                              sets.find((st) => !st.completed && (st.setType ?? "working") === "working")
                                ?.weight ??
                              sets[0]?.weight ??
                              40;
                            const activeSetIdForCalc =
                              sets.find((st) => !st.completed && (st.setType ?? "working") === "working")?.id ??
                              sets.find((st) => !st.completed)?.id ??
                              sets[0]?.id ??
                              1;
                            const hasActiveWarmup = sets.some((st) => (st.setType ?? "working") === "warmup" && !st.completed);
                            const isNoteVisible = Boolean(showNoteInput[exercise.id] || (exerciseNotes[exercise.id] ?? "").trim().length > 0);

                            return (
                              <div className="space-y-2.5 pt-2 border-t border-zinc-800/80">
                                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
                                  <div className="inline-flex items-center p-0.5 rounded-xl bg-[#0A0B0D] border border-zinc-800">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleExerciseMode(exercise, "reps");
                                      }}
                                      className={`px-2.5 py-1 rounded-lg text-[10px] font-metric font-bold uppercase tracking-wider transition-colors ${
                                        getExerciseMode(exercise) === "reps"
                                          ? "bg-[#DFFF00] text-black"
                                          : "text-zinc-400 hover:text-white"
                                      }`}
                                    >
                                      Hitung Reps
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleExerciseMode(exercise, "time");
                                      }}
                                      className={`px-2.5 py-1 rounded-lg text-[10px] font-metric font-bold uppercase tracking-wider transition-colors ${
                                        getExerciseMode(exercise) === "time"
                                          ? "bg-[#DFFF00] text-black"
                                          : "text-zinc-400 hover:text-white"
                                      }`}
                                    >
                                      Hitung Detik
                                    </button>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {!isBodyweightEx && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleInsertWarmupSets(exercise);
                                          }}
                                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold transition-colors ${
                                            hasActiveWarmup
                                              ? "bg-amber-500/15 border-amber-400/60 text-amber-300"
                                              : "bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-amber-300"
                                          }`}
                                          title={hasActiveWarmup ? "Hapus set pemanasan yang belum selesai" : "Tambah set pemanasan otomatis dari beban kerja"}
                                        >
                                          <Flame className="w-3 h-3" />
                                          <span>Pemanasan</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setPlateCalcTarget({
                                              exerciseId: exercise.id,
                                              exerciseName: exercise.name,
                                              setId: activeSetIdForCalc,
                                              initialWeightKg: Number(activeWeightForCalc) || 40,
                                            });
                                          }}
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-200 hover:text-[#DFFF00] transition-colors"
                                          title="Hitung kombinasi piringan barbel per sisi"
                                        >
                                          <Calculator className="w-3 h-3 text-[#DFFF00]" />
                                          <span>Piringan</span>
                                        </button>
                                      </>
                                    )}

                                    {hasNextEx && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleSuperset(exIdx);
                                        }}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold transition-colors ${
                                          linkedWithNext
                                            ? "bg-[#DFFF00]/15 border-[#DFFF00]/60 text-[#DFFF00]"
                                            : "bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300"
                                        }`}
                                        title="Gabungkan dengan gerakan berikutnya sebagai Superset"
                                      >
                                        <Link2 className="w-3 h-3" />
                                        <span>
                                          {linkedWithNext
                                            ? `Superset ${currentSuperset}`
                                            : "Superset"}
                                        </span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setShowNoteInput((prev) => ({
                                          ...prev,
                                          [exercise.id]: !prev[exercise.id],
                                        }));
                                      }}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold transition-colors ${
                                        isNoteVisible
                                          ? "bg-zinc-800 border-zinc-600 text-white"
                                          : "bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                                      }`}
                                      title="Tambah catatan gerakan"
                                    >
                                      <StickyNote className="w-3 h-3" />
                                      <span>Catatan</span>
                                    </button>

                                    {isBodyweightEx && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setShowExtraWeightForBw((prev) => ({
                                            ...prev,
                                            [exercise.id]: !prev[exercise.id],
                                          }));
                                        }}
                                        className="text-[10px] font-mono text-zinc-400 hover:text-[#DFFF00] transition-colors px-2 py-1"
                                      >
                                        {showExtraWeightForBw[exercise.id]
                                          ? "Sembunyikan Beban"
                                          : "+ Beban Tambahan"}
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Catatan Kustom per Gerakan */}
                                {isNoteVisible && (
                                <div className="flex items-center gap-2 rounded-xl bg-[#0A0B0D] border border-zinc-800/90 px-3 py-2">
                                  <StickyNote className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                  <input
                                    type="text"
                                    value={exerciseNotes[exercise.id] ?? ""}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) =>
                                      setExerciseNotes((prev) => ({
                                        ...prev,
                                        [exercise.id]: e.target.value,
                                      }))
                                    }
                                    placeholder={
                                      prevLog?.note
                                        ? `Catatan sebelumnya: ${prevLog.note}`
                                        : "Tambah catatan gerakan, misalnya tinggi bangku atau grip..."
                                    }
                                    className="w-full bg-transparent text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none"
                                  />
                                </div>
                                )}
                              </div>
                            );
                          })()}

                          {/* Sets - Clear 2-Stage Flow + Set Types + Previous Values + Live PR */}
                          <div className="space-y-3 pt-1">
                            {(() => {
                              const prevExerciseLog = getPreviousExerciseLog(
                                exercise.id,
                                offlineSessions
                              );
                              return sets.map((s, setIdx) => {
                                const mode = getExerciseMode(exercise);
                                const isBodyweight = exercise.equipment === "bodyweight";
                                const showWeightStepper = !isBodyweight || Boolean(showExtraWeightForBw[exercise.id]);
                                const isRunning =
                                  runningSet !== null &&
                                  runningSet.exerciseId === exercise.id &&
                                  runningSet.setId === s.id;
                                const setType: WorkoutSetType = s.setType ?? "working";
                                const prevSnap = prevExerciseLog?.sets[setIdx];

                                const setTypeBadgeClass =
                                  setType === "warmup"
                                    ? "bg-amber-400/15 border-amber-400/50 text-amber-300"
                                    : setType === "drop"
                                    ? "bg-sky-400/15 border-sky-400/50 text-sky-300"
                                    : setType === "failure"
                                    ? "bg-rose-500/15 border-rose-500/50 text-rose-300"
                                    : "bg-zinc-900 border-zinc-700 text-white";

                                return (
                                  <div
                                    key={s.id}
                                    className={`p-3.5 rounded-2xl border transition-all space-y-3 ${
                                      isRunning
                                        ? "bg-[#121712] border-[#DFFF00]/70"
                                        : s.completed
                                        ? "bg-[#12141A] border-zinc-800"
                                        : "bg-[#0F1015] border-zinc-800/60"
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={!isActive || s.completed}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleCycleSetType(exercise.id, s.id);
                                          }}
                                          title={`Ketuk untuk ubah jenis set · saat ini ${SET_TYPE_META[setType].label}`}
                                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-metric text-xs font-black tracking-wide transition-colors disabled:opacity-80 ${setTypeBadgeClass}`}
                                        >
                                          <span>
                                            {setType === "working"
                                              ? `SET #${s.setNumber}`
                                              : `${SET_TYPE_META[setType].short} · ${SET_TYPE_META[setType].label}`}
                                          </span>
                                        </button>

                                        {prevSnap && (
                                          <button
                                            type="button"
                                            disabled={!isActive || s.completed}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              applyPreviousSetValues(
                                                exercise.id,
                                                s.id,
                                                prevSnap.weight,
                                                prevSnap.reps
                                              );
                                            }}
                                            title="Ketuk untuk isi otomatis dari sesi sebelumnya"
                                            className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
                                          >
                                            Sebelumnya:{" "}
                                            {prevSnap.weight > 0
                                              ? `${prevSnap.weight} kg × ${prevSnap.reps}`
                                              : `${prevSnap.reps} ${mode === "time" ? "dtk" : "rep"}`}
                                          </button>
                                        )}

                                        {s.isPR && (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#DFFF00]/20 border border-[#DFFF00]/60 text-[10px] font-metric font-black uppercase tracking-wider text-[#DFFF00]">
                                            <Trophy className="w-3 h-3" />
                                            <span>PR Baru</span>
                                          </span>
                                        )}

                                        {s.isProgressive && !isBodyweight && setType === "working" && (
                                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-lime-400/15 text-lime-400 border border-lime-400/30 font-metric tracking-wider">
                                            +2.5KG PROGRESSION
                                          </span>
                                        )}

                                        {isRunning && (
                                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#DFFF00]/15 border border-[#DFFF00]/40 text-[10px] font-mono font-bold text-[#DFFF00]">
                                            <Clock className="w-3 h-3 animate-pulse" />
                                            <span>{formatStopwatch(runningSet.elapsedSeconds)}</span>
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-2">
                                        {s.completed && (
                                          <span className="text-[10px] font-black uppercase text-lime-400 font-metric flex items-center gap-1 font-bold">
                                            <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                                            <span>
                                              SELESAI{s.elapsedSeconds > 0 ? ` · ${formatStopwatch(s.elapsedSeconds)}` : ""}
                                            </span>
                                          </span>
                                        )}
                                        {isActive && sets.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleRemoveSet(exercise.id, s.id);
                                            }}
                                            aria-label={`Hapus set ${s.setNumber}`}
                                            title="Hapus set ini"
                                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {/* Steppers: Bodyweight BW Badge OR Weight Stepper + Reps/Detik Stepper */}
                                    <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
                                      {showWeightStepper ? (
                                        <ChunkyStepper
                                          label={isBodyweight ? "Beban Tambahan" : "Beban"}
                                          unit="KG"
                                          value={s.weight}
                                          step={2.5}
                                          min={0}
                                          quickAddOptions={[2.5, 5]}
                                          onChange={(val) => setSetMetricDirect(exercise.id, s.id, "weight", val)}
                                          disabled={s.completed || !isActive}
                                        />
                                      ) : (
                                        <div className="rounded-2xl bg-[#0A0B0E] border border-zinc-800/80 p-3 flex flex-col items-center justify-center text-center gap-1">
                                          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                                            RESISTENSI
                                          </span>
                                          <span className="font-metric text-xl font-black uppercase text-[#DFFF00]">
                                            BERAT TUBUH
                                          </span>
                                          <span className="text-[10px] text-zinc-400">
                                            Tanpa beban luar
                                          </span>
                                        </div>
                                      )}

                                      <ChunkyStepper
                                        label={mode === "time" ? "Durasi" : "Target Reps"}
                                        unit={mode === "time" ? "DETIK" : "REPS"}
                                        value={s.reps}
                                        step={mode === "time" ? 5 : 1}
                                        min={mode === "time" ? 5 : 1}
                                        quickAddOptions={mode === "time" ? [10, 15] : [1, 2]}
                                        onChange={(val) => setSetMetricDirect(exercise.id, s.id, "reps", val)}
                                        disabled={s.completed || !isActive}
                                      />
                                    </div>

                                    {/* Clear 2-Stage Action Row: Mulai Set -> Selesaikan Set */}
                                    {s.completed ? (
                                      <button
                                        type="button"
                                        disabled={!isActive}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleSetComplete(exercise.id, s.id);
                                        }}
                                        className="w-full py-3 px-4 rounded-xl font-metric font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
                                      >
                                        <Check className="w-4 h-4 stroke-[3] text-emerald-400" />
                                        <span>SET #{s.setNumber} SELESAI</span>
                                      </button>
                                    ) : isRunning ? (
                                      <button
                                        type="button"
                                        disabled={!isActive}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          finishRunningSet(exercise, s.id);
                                        }}
                                        className="w-full py-3.5 px-4 rounded-xl font-metric font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 bg-[#DFFF00] hover:bg-[#e8ff4d] text-black transition-all active:scale-98"
                                      >
                                        <Square className="w-4 h-4 fill-current" />
                                        <span>
                                          SELESAIKAN SET #{s.setNumber} · {formatStopwatch(runningSet.elapsedSeconds)}
                                        </span>
                                      </button>
                                    ) : (
                                      <div className="grid grid-cols-12 gap-2">
                                        <button
                                          type="button"
                                          disabled={!isActive}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            startSetTimer(exercise.id, s.id);
                                          }}
                                          className="col-span-8 py-3 px-3 rounded-xl font-metric font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 bg-[#DFFF00] hover:bg-[#e8ff4d] text-black transition-all active:scale-98"
                                        >
                                          <Play className="w-4 h-4 fill-current" />
                                          <span>MULAI SET #{s.setNumber}</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={!isActive}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleSetComplete(exercise.id, s.id);
                                          }}
                                          title="Langsung tandai selesai tanpa timer"
                                          className="col-span-4 py-3 px-2 rounded-xl font-metric font-bold text-xs uppercase tracking-wide flex items-center justify-center gap-1 bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-colors"
                                        >
                                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                                          <span>Selesai</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              });
                            })()}

                            {isActive && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddSet(exercise);
                                }}
                                className="w-full py-2.5 px-4 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-dashed border-zinc-700 hover:border-[#DFFF00]/50 text-xs font-metric font-bold uppercase tracking-wider text-zinc-300 hover:text-[#DFFF00] inline-flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Tambah Set</span>
                              </button>
                            )}
                          </div>

                          {/* Action inside card */}
                          <div className="pt-2">
                            {!isLastExercise ? (
                              <button
                                type="button"
                                disabled={!isActive}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCurrentExerciseIndex(exIdx + 1);
                                }}
                                className="w-full py-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-metric font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 border border-zinc-700 transition-colors"
                              >
                                <span>LANJUT KE GERAKAN BERIKUTNYA</span>
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!isActive}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  finishWorkoutSession();
                                }}
                                className="w-full py-4 rounded-2xl bg-lime-400 hover:bg-lime-300 text-black font-metric font-extrabold text-base uppercase tracking-wider flex items-center justify-center gap-2 border border-lime-500 shadow-xl transition-all active:scale-98"
                              >
                                <Trophy className="w-5 h-5 stroke-[2.5]" /> SELESAIKAN SESI & SIMPAN
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Navigation & Skip Without Tracking Link */}
              <div className="flex items-center justify-between pt-1 px-1">
                {currentExerciseIndex > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentExerciseIndex((prev) => Math.max(0, prev - 1))}
                    className="text-xs font-semibold text-zinc-400 hover:text-white flex items-center gap-1.5 py-1.5 transition-colors"
                  >
                    <span>← Gerakan Sebelumnya</span>
                  </button>
                ) : (
                  <div />
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (currentExerciseIndex < selectedWorkoutList.length - 1) {
                      setCurrentExerciseIndex((prev) => prev + 1);
                    } else {
                      finishWorkoutSession();
                    }
                  }}
                  className="text-xs font-semibold text-zinc-400 hover:text-lime-400 flex items-center gap-1.5 ml-auto py-1.5 transition-colors group"
                >
                  <span className="underline-offset-4 group-hover:underline">
                    {currentExerciseIndex < selectedWorkoutList.length - 1
                      ? "Lanjut tanpa mengisi tracking"
                      : "Selesaikan sesi tanpa mengisi tracking"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            </section>
          )}
        </>
      )}

      {/* 4. HIGH PERFORMANCE MODALS */}
      {/* Exercise 3D Form Tutorial Modal */}
      <TutorialModal
        exercise={tutorialExercise}
        onClose={() => setTutorialExercise(null)}
        onStartFormCoach={(ex) => setCoachExercise(ex)}
      />

      {/* Form Coach Modal */}
      <FormCoachModal exercise={coachExercise} onClose={() => setCoachExercise(null)} onComplete={handleCoachComplete} />

      {/* End-of-Workout Shareable Summary Card Modal (No Browser Alert) */}
      <WorkoutSummaryModal
        session={summarySession}
        programHref={programSessionContext.fromProgram ? buildProgramBackHref(programSessionContext) : null}
        programSessionLabel={
          programSessionContext.fromProgram
            ? [
                programSessionContext.weekIndex ? `Minggu ${programSessionContext.weekIndex}` : null,
                programSessionContext.sessionLabel || null,
              ]
                .filter(Boolean)
                .join(" • ") || null
            : null
        }
        onGoToProgram={() => {
          const targetHref = buildProgramBackHref(programSessionContext);
          setSummarySession(null);
          router.push(targetHref);
        }}
        onClose={() => {
          setSummarySession(null);
          if (typeof window !== "undefined") {
            window.scrollTo({ top: 0, behavior: "instant" });
          }
        }}
      />

      {/* Pro Tier Feature Modal */}
      <ProFeatureModal
        isOpen={isProModalOpen}
        onClose={() => setIsProModalOpen(false)}
      />

      {/* Weight Plate Calculator Modal */}
      <PlateCalculatorModal
        open={Boolean(plateCalcTarget)}
        initialWeightKg={plateCalcTarget?.initialWeightKg ?? 40}
        exerciseName={plateCalcTarget?.exerciseName ?? ""}
        onClose={() => setPlateCalcTarget(null)}
        onApplyWeight={(weightKg) => {
          if (!plateCalcTarget) return;
          setActiveSets((prev) => {
            const list = prev[plateCalcTarget.exerciseId] || [];
            const hasWorking = list.some((st) => !st.completed && (st.setType ?? "working") === "working");
            return {
              ...prev,
              [plateCalcTarget.exerciseId]: list.map((st) => {
                if (hasWorking) {
                  return !st.completed && (st.setType ?? "working") === "working" ? { ...st, weight: weightKg } : st;
                }
                return st.id === plateCalcTarget.setId ? { ...st, weight: weightKg } : st;
              }),
            };
          });
          toast.success(`${weightKg} kg diterapkan ke set kerja.`);
        }}
      />
    </div>
  );
}
