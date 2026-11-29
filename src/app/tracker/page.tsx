"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play,
  CheckCircle2,
  Layers,
  Sparkles,
  Zap,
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
  Flame,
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
  Square
} from "lucide-react";
import { BodyAnatomyMap, ExerciseAttributeValueEnum, MUSCLE_GROUPS } from "@/components/BodyAnatomyMap";
import { TutorialModal } from "@/components/TutorialModal";
import { FormCoachModal } from "@/components/form-coach/FormCoachModal";
import { WorkoutSummaryModal } from "@/components/WorkoutSummaryModal";
import { FitnessTools } from "@/components/FitnessTools";
import { ProFeatureModal } from "@/components/ProFeatureModal";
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
  WorkoutSessionPayload
} from "@/lib/offline-storage";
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
      desc: "Latihan beban kompaun untuk kekuatan maksimal dan densitas otot.",
      IconComponent: BarbellIcon,
    },
    {
      id: "dumbbell",
      name: "Dumbbell",
      subtitle: "Beban Bebas Unilateral",
      desc: "Rentang gerak lebih dalam, mengoreksi ketimpangan otot kiri-kanan.",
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
      desc: "Daya ledak panggul, pembakaran lemak intensif, dan kekuatan grip.",
      IconComponent: KettlebellIcon,
    },
    {
      id: "plate",
      name: "Weight Plate",
      subtitle: "Beban Plat Bulat",
      desc: "Rotasi torsi batang tubuh, kekuatan genggaman, dan mobilitas bahu.",
      IconComponent: PlateIcon,
    },
    {
      id: "cable_machine",
      name: "Cable & Machine",
      subtitle: "Mesin Katrol & Smith Machine",
      desc: "Isolasi hipertrofi dengan kurva resistensi stabil di seluruh rentang gerak.",
      IconComponent: CableMachineIcon,
      locked: true,
    },
  ];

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
    return EXERCISES_DATABASE.filter((ex) => {
      const matchesEquipment = selectedEquipments.includes(ex.equipment);
      const matchesMuscle =
        selectedMuscles.length === 0 ||
        selectedMuscles.includes(ex.primaryMuscle) ||
        ex.secondaryMuscles.some((sm) => selectedMuscles.includes(sm));
      return matchesEquipment && matchesMuscle;
    });
  }, [selectedEquipments, selectedMuscles]);

  // Keep routine list populated whenever filtering changes
  useEffect(() => {
    if (skipNextFilterSyncRef.current) {
      skipNextFilterSyncRef.current = false;
      return;
    }
    setProgramTargets((prev) => (Object.keys(prev).length > 0 ? {} : prev));
    if (filteredExercises.length > 0) {
      setSelectedWorkoutList(filteredExercises.slice(0, 6));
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

    setActiveSets((prev) => {
      const current = prev[exercise.id] || [];
      const updated = current.map((s) => {
        if (s.id === setId) {
          return {
            ...s,
            elapsedSeconds: elapsed,
            reps: mode === "time" && elapsed >= 3 ? elapsed : s.reps,
            completed: true,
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

  // Toggle Set Complete -> Automatically Triggers Rest Timer
  const toggleSetComplete = (exerciseId: string, setId: number) => {
    if (runningSet && runningSet.exerciseId === exerciseId && runningSet.setId === setId) {
      setRunningSet(null);
    }
    setActiveSets((prev) => {
      const current = prev[exerciseId] || [];
      const updated = current.map((s) => {
        if (s.id === setId) {
          const nextCompleted = !s.completed;
          if (nextCompleted) {
            // Trigger Automated Rest Timer
            setRestTimer({
              active: true,
              seconds: 90,
              initial: 90,
            });
          }
          return { ...s, completed: nextCompleted };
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
        sessionExercises.push({
          id: ex.id,
          name: ex.name,
          sets: completedSets,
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

    const payload: WorkoutSessionPayload = {
      id: "session-" + Date.now(),
      title: "Sesi Latihan " + new Date().toLocaleDateString("id-ID", { weekday: "long" }),
      startedAt: workoutStartTime || Date.now() - 3600000,
      endedAt: Date.now(),
      durationSeconds: duration,
      totalVolumeKg: Math.round(totalVolume),
      totalReps: totalRepsCount,
      prsBroken,
      exercises: sessionExercises,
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
    <div className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6">
      {/* 1. TOP HEADER & SPORTY BRANDING */}
      <header className="space-y-3 border-b border-[#222222] pb-5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] hover:bg-[#1E1E1E] border border-[#262626] hover:border-lime-400/50 text-zinc-300 hover:text-lime-400 text-xs font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>

          {/* Connectivity Badge */}
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
              isOnline
                ? "bg-lime-400/10 border-lime-400/30 text-lime-400"
                : "bg-amber-500/10 border-amber-500/30 text-amber-400"
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span className="font-metric font-bold uppercase">{isOnline ? "ONLINE" : "OFFLINE PWA"}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div
            onClick={() => {
              setCurrentStep(1);
              setActiveTab("builder");
            }}
            className="flex items-center gap-3 cursor-pointer group select-none"
            title="Reset ke langkah 1 (Pilih Alat)"
          >
            <div className="w-11 h-11 rounded-2xl bg-lime-400 flex items-center justify-center text-black border border-lime-300 group-hover:scale-105 transition-transform">
              <BrandLogo className="w-6 h-6 stroke-[2.8]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-metric text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-white group-hover:text-lime-400 transition-colors">
                  AYO-OLAHRAGA
                </h1>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsProModalOpen(true);
                  }}
                  className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-400 hover:bg-amber-300 text-black font-metric flex items-center gap-1 transition-all shadow-sm"
                  title="Buka Pratinjau Ayo-Olahraga Pro Suite"
                >
                  <span>PRO SUITE</span>
                  <Lock className="w-2.5 h-2.5 stroke-[3]" />
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-0.5 font-sans">
                Industrial gym tracker, muscle pump heatmap, dan progressive overload.
              </p>
            </div>
          </div>

          {/* Global Action Bar */}
          <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto justify-start sm:justify-end">
            {activePlan && (
              <Link
                href="/program"
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-xs font-metric font-bold uppercase transition-colors"
                title="Lihat jadwal program aktif"
              >
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <span>JADWAL</span>
              </Link>
            )}
            <Link
              href="/program/new"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-lime-400/15 hover:bg-lime-400/25 border border-lime-400/40 text-lime-300 text-xs font-metric font-bold uppercase transition-colors"
              title="Susun program latihan baru (7 langkah)"
            >
              <Sparkles className="w-3.5 h-3.5 text-lime-400" />
              <span>BUAT PROGRAM</span>
            </Link>

            <button
              onClick={() => setActiveTab(activeTab === "builder" ? "tools" : "builder")}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-metric font-bold uppercase transition-all ${
                activeTab === "tools"
                  ? "bg-lime-400 text-black border-lime-400 font-bold"
                  : "bg-[#141414] hover:bg-[#1E1E1E] border-[#262626] text-gray-200"
              }`}
            >
              <Utensils className="w-4 h-4 text-lime-400" />
              <span>{activeTab === "tools" ? "KEMBALI LATIHAN" : "ALAT & DATA"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* AUTOMATED REST TIMER FLOATING BAR */}
      {restTimer.active && (
        <div className="sticky top-4 z-40 w-full max-w-md mx-auto p-3.5 rounded-2xl bg-[#0E1015]/95 border border-zinc-700 shadow-xl backdrop-blur-md flex items-center justify-between animate-in slide-in-from-top-3 duration-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-lime-400 text-black flex items-center justify-center">
              <Clock className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-lime-400 block leading-tight font-metric">
                REST TIMER (ISTIRAHAT OTOT)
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
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-metric font-bold border border-zinc-700"
            >
              +30S
            </button>
            <button
              onClick={() => setRestTimer({ active: false, seconds: 0, initial: 90 })}
              className="px-3.5 py-1.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black text-xs font-metric font-extrabold uppercase transition-colors"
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
          <div className="flex items-start max-w-2xl mx-auto px-2 sm:px-4 py-2">
            {/* Step 1: Equipment */}
            <div
              onClick={() => setCurrentStep(1)}
              className="flex flex-col items-center cursor-pointer group shrink-0"
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-metric font-bold text-xs transition-all ${
                  currentStep > 1
                    ? "bg-[#DFFF00] text-black shadow-md shadow-[#DFFF00]/30"
                    : currentStep === 1
                    ? "bg-[#DFFF00] text-black ring-4 ring-[#DFFF00]/20 shadow-lg shadow-[#DFFF00]/40"
                    : "bg-[#181818] text-gray-400 border border-[#2A2A2A]"
                }`}
              >
                {currentStep > 1 ? <Check className="w-4 h-4 stroke-[3.5]" /> : "1"}
              </div>
              <span className="text-xs font-bold text-white mt-1.5 font-metric tracking-wide">ALAT</span>
              <span className="text-[10px] text-gray-400 hidden xs:inline">Pilih Alat</span>
            </div>

            {/* Connecting Line 1 -> 2 */}
            <div className="flex-1 flex items-center px-1.5 sm:px-3 pt-[17px]">
              <div
                className={`w-full h-0.5 transition-colors duration-300 ${
                  currentStep > 1 ? "bg-[#DFFF00]" : "bg-[#242424]"
                }`}
              />
            </div>

            {/* Step 2: Muscles */}
            <div
              onClick={() => setCurrentStep(2)}
              className="flex flex-col items-center cursor-pointer group shrink-0"
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-metric font-bold text-xs transition-all ${
                  currentStep > 2
                    ? "bg-[#DFFF00] text-black shadow-md shadow-[#DFFF00]/30"
                    : currentStep === 2
                    ? "bg-[#DFFF00] text-black ring-4 ring-[#DFFF00]/20 shadow-lg shadow-[#DFFF00]/40"
                    : "bg-[#181818] text-gray-400 border border-[#2A2A2A]"
                }`}
              >
                {currentStep > 2 ? <Check className="w-4 h-4 stroke-[3.5]" /> : "2"}
              </div>
              <span className="text-xs font-bold text-white mt-1.5 font-metric tracking-wide">OTOT</span>
              <span className="text-[10px] text-gray-400 hidden xs:inline">Heatmap</span>
            </div>

            {/* Connecting Line 2 -> 3 */}
            <div className="flex-1 flex items-center px-1.5 sm:px-3 pt-[17px]">
              <div
                className={`w-full h-0.5 transition-colors duration-300 ${
                  currentStep > 2 ? "bg-[#DFFF00]" : "bg-[#242424]"
                }`}
              />
            </div>

            {/* Step 3: Exercises */}
            <div
              onClick={() => setCurrentStep(3)}
              className="flex flex-col items-center cursor-pointer group shrink-0"
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-metric font-bold text-xs transition-all ${
                  currentStep > 3
                    ? "bg-[#DFFF00] text-black shadow-md shadow-[#DFFF00]/30"
                    : currentStep === 3
                    ? "bg-[#DFFF00] text-black ring-4 ring-[#DFFF00]/20 shadow-lg shadow-[#DFFF00]/40"
                    : "bg-[#181818] text-gray-400 border border-[#2A2A2A]"
                }`}
              >
                {currentStep > 3 ? <Check className="w-4 h-4 stroke-[3.5]" /> : "3"}
              </div>
              <span className="text-xs font-bold text-white mt-1.5 font-metric tracking-wide">GERAKAN</span>
              <span className="text-[10px] text-gray-400 hidden xs:inline">Rutinitas</span>
            </div>

            {/* Connecting Line 3 -> 4 */}
            <div className="flex-1 flex items-center px-1.5 sm:px-3 pt-[17px]">
              <div
                className={`w-full h-0.5 transition-colors duration-300 ${
                  currentStep >= 4 ? "bg-[#DFFF00]" : "bg-[#242424]"
                }`}
              />
            </div>

            {/* Step 4: Live Gym Tracker */}
            <div
              onClick={() => {
                if (selectedWorkoutList.length > 0) {
                  setCurrentStep(4);
                }
              }}
              className={`flex flex-col items-center group shrink-0 ${
                selectedWorkoutList.length > 0 ? "cursor-pointer" : "opacity-60 cursor-not-allowed"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-metric font-bold text-xs transition-all ${
                  currentStep === 4
                    ? "bg-[#DFFF00] text-black ring-4 ring-[#DFFF00]/20 shadow-lg shadow-[#DFFF00]/40 animate-volt-pulse"
                    : "bg-[#181818] text-gray-400 border border-[#2A2A2A]"
                }`}
              >
                <Zap className="w-4 h-4 fill-current" />
              </div>
              <span className="text-xs font-bold text-white mt-1.5 font-metric tracking-wide">TRACKER</span>
              <span className="text-[10px] text-gray-400 hidden xs:inline">Live Sesi</span>
            </div>
          </div>

          {/* ================= STEP 1: PILIH ALAT (CUSTOM FLAT SVG ICONS) ================= */}
          {currentStep === 1 && (
            <section className="space-y-6 animate-in fade-in duration-200">
              <div className="text-center max-w-lg mx-auto">
                <span className="text-[10px] font-black uppercase tracking-widest text-[#DFFF00] font-metric block mb-1">
                  LANGKAH 01 / PERLENGKAPAN GYM
                </span>
                <h2 className="font-metric text-2xl sm:text-3xl font-extrabold uppercase text-white tracking-tight">
                  PILIH PERALATAN LATIHAN
                </h2>
                <p className="text-xs text-gray-400 mt-1 font-sans">
                  Saring katalog {EXERCISES_DATABASE.length} gerakan terkurasi. Gunakan tombol cepat di bawah agar tidak tercampur dengan alat lain:
                </p>
              </div>

              {/* Quick 1-Tap Exclusive Equipment Filter Bar */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedEquipments(["barbell", "dumbbell", "bodyweight", "kettlebell", "plate"])
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-metric font-bold uppercase tracking-wide border transition-colors ${
                    selectedEquipments.length === 5
                      ? "bg-[#DFFF00] text-black border-[#DFFF00]"
                      : "bg-[#141414] text-zinc-300 border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  Semua Alat ({EXERCISES_DATABASE.length})
                </button>
                {(
                  [
                    { id: "bodyweight", label: "Hanya Bodyweight" },
                    { id: "dumbbell", label: "Hanya Dumbbell" },
                    { id: "barbell", label: "Hanya Barbell" },
                    { id: "kettlebell", label: "Hanya Kettlebell" },
                    { id: "plate", label: "Hanya Weight Plate" },
                  ] as const
                ).map((preset) => {
                  const isExact =
                    selectedEquipments.length === 1 && selectedEquipments[0] === preset.id;
                  const count = EXERCISES_DATABASE.filter((e) => e.equipment === preset.id).length;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedEquipments([preset.id])}
                      className={`px-3.5 py-2 rounded-xl text-xs font-metric font-bold uppercase tracking-wide border transition-colors ${
                        isExact
                          ? "bg-[#DFFF00] text-black border-[#DFFF00]"
                          : "bg-[#141414] text-zinc-300 border-zinc-800 hover:border-lime-400/50 hover:text-white"
                      }`}
                    >
                      {preset.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {availableEquipments.map((eq) => (
                  <EquipmentCard
                    key={eq.id}
                    id={eq.id}
                    name={eq.name}
                    subtitle={eq.subtitle}
                    desc={eq.desc}
                    IconComponent={eq.IconComponent}
                    selected={selectedEquipments.includes(eq.id)}
                    onToggle={() => toggleEquipment(eq.id)}
                    locked={eq.locked}
                    onLockedClick={() => setIsProModalOpen(true)}
                  />
                ))}
              </div>

              <div className="flex justify-center pt-2">
                <button
                  onClick={() => setCurrentStep(2)}
                  className="px-8 py-3.5 rounded-full bg-lime-400 hover:bg-lime-300 text-black font-metric font-bold text-sm uppercase tracking-wider flex items-center gap-2 transition-all active:scale-98"
                >
                  LANJUT KE TARGET OTOT <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </section>
          )}

          {/* ================= STEP 2: PILIH TARGET OTOT (INTERACTIVE ANATOMY) ================= */}
          {currentStep === 2 && (
            <section className="space-y-6 animate-in fade-in duration-200">
              <div className="text-center max-w-md mx-auto">
                <h2 className="text-lg sm:text-xl font-black text-white">
                  Pilih Kelompok Otot Sasaran
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Klik bagian tubuh pada ilustrasi anatomi interaktif untuk memfokuskan latihan:
                </p>
              </div>

              {/* Interactive 3D Anatomy Map */}
              <div className="bg-[#0c0e14] border border-gray-800 rounded-3xl p-4 sm:p-6 shadow-xl">
                <BodyAnatomyMap
                  selectedMuscles={selectedMuscles}
                  onToggleMuscle={toggleMuscle}
                  onSelectAll={selectAllMuscles}
                  onClearMuscles={clearMuscles}
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setCurrentStep(1)}
                  className="px-6 py-3 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-[#282828] text-gray-300 font-metric font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  KEMBALI
                </button>
                <button
                  onClick={() => setCurrentStep(3)}
                  className="px-8 py-3.5 rounded-full bg-lime-400 hover:bg-lime-300 text-black font-metric font-bold text-sm uppercase tracking-wider flex items-center gap-2 transition-all active:scale-98"
                >
                  LIHAT GERAKAN ({filteredExercises.length}) <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </section>
          )}

          {/* ================= STEP 3: EXERCISES LIST & WORKOUT BUILDER ================= */}
          {currentStep === 3 && (
            <section className="space-y-6 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-gray-800">
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-white">
                    Susun Rutinitas Latihan ({filteredExercises.length} Pilihan Tersedia)
                  </h2>
                  <p className="text-xs text-gray-400">
                    Klik thumbnail untuk tutorial form, atau tukar gerakan sejenis. Filter aktif:{" "}
                    <span className="text-[#DFFF00] font-semibold">
                      {selectedEquipments.join(", ").toUpperCase()}
                    </span>
                  </p>
                </div>
              </div>

              {/* Exercise Rows */}
              <div className="space-y-3">
                {selectedWorkoutList.map((exercise, idx) => (
                  <div
                    key={exercise.id}
                    className="flex items-center gap-3 p-3.5 bg-[#0E0E0E] hover:bg-[#141414] border border-[#222222] hover:border-[#DFFF00]/50 rounded-2xl shadow-lg transition-all group"
                  >
                    <GripVertical className="w-5 h-5 text-gray-600 group-hover:text-gray-400 shrink-0 cursor-grab" />

                    {/* Thumbnail video demo */}
                    <div
                      onClick={() => setTutorialExercise(exercise)}
                      className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-black border border-[#262626] cursor-pointer group/thumb"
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
                      <div className="flex items-center gap-2">
                        <span
                          onClick={() => setTutorialExercise(exercise)}
                          className="text-xs sm:text-sm font-bold text-white hover:text-[#DFFF00] cursor-pointer truncate block"
                        >
                          {exercise.name}
                        </span>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 shrink-0 font-metric tracking-wider">
                          {exercise.primaryMuscleName.split("(")[0].trim()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-400 font-sans">
                        <span className="text-[#DFFF00] font-bold font-metric tracking-wide">{exercise.equipmentLabel}</span>
                        <span>•</span>
                        <span>{exercise.primaryMuscleName}</span>
                      </div>
                    </div>

                    {/* Actions: Swap Gerakan Sejenis & Delete */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleSwapExercise(idx)}
                        className="p-2 rounded-xl text-gray-400 hover:text-[#DFFF00] hover:bg-[#DFFF00]/10 border border-transparent hover:border-[#DFFF00]/20 transition-all"
                        title="Ganti dengan latihan sejenis (Same Muscle Group)"
                      >
                        <Shuffle className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteExercise(exercise.id)}
                        className="p-2 rounded-xl text-gray-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Hapus dari jadwal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#222222]">
                <button
                  onClick={() => setCurrentStep(2)}
                  className="px-6 py-3 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-[#282828] text-gray-300 font-metric font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  KEMBALI
                </button>
                <button
                  onClick={startWorkoutSession}
                  className="px-8 py-3.5 rounded-full bg-lime-400 hover:bg-lime-300 text-black font-metric font-bold text-sm uppercase tracking-wider flex items-center gap-2 transition-all active:scale-98"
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
                    className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-zinc-900/90 hover:bg-zinc-800 active:scale-95 text-white border border-zinc-700 shadow-2xl flex items-center justify-center transition-all backdrop-blur-md"
                  >
                    <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
                  </button>
                )}

                {currentExerciseIndex < selectedWorkoutList.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setCurrentExerciseIndex((prev) => Math.min(selectedWorkoutList.length - 1, prev + 1))}
                    aria-label="Latihan Berikutnya"
                    className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-zinc-900/90 hover:bg-zinc-800 active:scale-95 text-white border border-zinc-700 shadow-2xl flex items-center justify-center transition-all backdrop-blur-md"
                  >
                    <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                  </button>
                )}

                {/* Sliding Cards Track with Math-Exact Symmetric Peeking */}
                <div
                  className="flex transition-transform duration-500 ease-out will-change-transform items-start"
                  style={{
                    transform: `translateX(calc(11% - ${currentExerciseIndex} * (78% + 14px)))`,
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
                        style={{ width: "78%", marginRight: "14px" }}
                        className={`shrink-0 transition-all duration-500 ease-out rounded-3xl select-none ${
                          isActive
                            ? "scale-100 opacity-100 z-20 pointer-events-auto"
                            : "scale-[0.90] opacity-35 hover:opacity-60 z-10 cursor-pointer pointer-events-auto"
                        }`}
                      >
                        <div
                          className={`rounded-3xl p-4 sm:p-5 space-y-4 transition-all duration-500 ${
                            isActive
                              ? "bg-[#0E1015] border-2 border-lime-400/40 shadow-[0_10px_35px_rgba(0,0,0,0.8)]"
                              : "bg-[#0A0B0E] border border-zinc-800 shadow-lg"
                          }`}
                        >
                          {/* Exercise Header */}
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-xl font-metric font-extrabold text-sm flex items-center justify-center shrink-0 border transition-all ${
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
                              className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-black border border-zinc-800 cursor-pointer group/thumb"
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
                              <div className="flex items-center gap-2 mt-0.5">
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
                                  <Video className="w-3 h-3" /> FORM 3D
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
                                  <Shuffle className="w-3 h-3" /> Swap
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Mode Switcher (Reps vs Durasi Detik) + Bodyweight Extra Weight Toggle */}
                          {isActive && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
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

                              {exercise.equipment === "bodyweight" && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShowExtraWeightForBw((prev) => ({
                                      ...prev,
                                      [exercise.id]: !prev[exercise.id],
                                    }));
                                  }}
                                  className="text-[10px] font-mono text-zinc-400 hover:text-[#DFFF00] transition-colors"
                                >
                                  {showExtraWeightForBw[exercise.id]
                                    ? "Sembunyikan Beban Tambahan"
                                    : "+ Pakai Beban Tambahan"}
                                </button>
                              )}
                            </div>
                          )}

                          {/* Sets - Clear 2-Stage Flow (Mulai Set + Live Timer -> Selesaikan Set) */}
                          <div className="space-y-3 pt-1">
                            {sets.map((s) => {
                              const mode = getExerciseMode(exercise);
                              const isBodyweight = exercise.equipment === "bodyweight";
                              const showWeightStepper = !isBodyweight || Boolean(showExtraWeightForBw[exercise.id]);
                              const isRunning =
                                runningSet !== null &&
                                runningSet.exerciseId === exercise.id &&
                                runningSet.setId === s.id;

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
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <span className="font-metric text-base font-black tracking-wide text-white">
                                        SET #{s.setNumber}
                                      </span>
                                      {s.isProgressive && !isBodyweight && (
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
                                    {s.completed && (
                                      <span className="text-[10px] font-black uppercase text-lime-400 font-metric flex items-center gap-1 font-bold">
                                        <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                                        <span>
                                          SELESAI{s.elapsedSeconds > 0 ? ` · ${formatStopwatch(s.elapsedSeconds)}` : ""}
                                        </span>
                                      </span>
                                    )}
                                  </div>

                                  {/* Steppers: Bodyweight BW Badge OR Weight Stepper + Reps/Detik Stepper */}
                                  <div className="grid grid-cols-2 gap-2.5">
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
                                          Tanpa beban luar (BW)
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

                                  {/* Clear 2-Stage Action Row: Mulai Set (with live timer) -> Selesaikan Set */}
                                  {s.completed ? (
                                    <button
                                      type="button"
                                      disabled={!isActive}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleSetComplete(exercise.id, s.id);
                                      }}
                                      className="w-full py-3 px-4 rounded-xl font-metric font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 bg-lime-400 hover:bg-lime-300 text-black border border-lime-500 transition-all"
                                    >
                                      <Check className="w-4 h-4 stroke-[3.5] text-black" />
                                      <span>SET #{s.setNumber} SELESAI (KLIK UNTUK UBAH)</span>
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
                                        SELESAIKAN SET #{s.setNumber} ({formatStopwatch(runningSet.elapsedSeconds)})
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
                            })}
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
    </div>
  );
}
