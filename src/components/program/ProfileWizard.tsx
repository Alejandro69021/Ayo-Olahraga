"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  Dumbbell,
  Info,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { EXERCISES_DATABASE } from "@/data/exercises";
import {
  ALL_MUSCLES,
  EQUIPMENT_LABEL_ID,
  GOAL_LABEL_ID,
  JOINT_LABEL_ID,
  MUSCLE_LABEL_ID,
  PROGRAM_CONFIG,
  SPLIT_SUMMARY_ID,
  type EquipmentId,
  type Goal,
  type JointAreaKey,
  type Level,
  type MuscleKey,
  type UserProfile,
} from "@/lib/program/program-types";
import {
  estimateSessionDurationMinutes,
  generatePlan,
} from "@/lib/program/generator";
import { getNutritionGuidance } from "@/lib/program/nutrition";
import { savePlan, saveProfile } from "@/lib/program/storage";

const TOTAL_STEPS = 6;

const GOALS: Array<{ id: Goal; desc: string }> = [
  {
    id: "otot",
    desc: "Fokus hipertrofi · 6–15 rep · istirahat 75–120 detik · progresi volume bertahap",
  },
  {
    id: "diet",
    desc: "Jaga massa otot saat defisit · tempo efisien · istirahat 60–90 detik",
  },
  {
    id: "kekuatan",
    desc: "Angkatan utama beban berat · 3–6 rep · istirahat 2–3 menit · ideal 60 menit",
  },
  {
    id: "umum",
    desc: "Seimbang, aman, dan berkelanjutan · intensitas moderat · cocok rutinitas harian",
  },
];

const LEVELS: Array<{ id: Level; hint: string }> = [
  { id: "Pemula", hint: "< 6 bulan rutin" },
  { id: "Menengah", hint: "6–24 bulan" },
  { id: "Lanjutan", hint: "> 2 tahun rutin" },
];

const DAYS_OPTIONS: Array<2 | 3 | 4 | 5 | 6> = [2, 3, 4, 5, 6];
const DURATION_OPTIONS: Array<30 | 45 | 60 | 75 | 90> = [30, 45, 60, 75, 90];

const EQUIPMENT_OPTIONS: Array<{ id: EquipmentId; label: string; hint: string }> = [
  { id: "barbell", label: "Barbell", hint: "Tongkat & pelat beban" },
  { id: "dumbbell", label: "Dumbbell", hint: "Beban bebas sepasang" },
  { id: "kettlebell", label: "Kettlebell", hint: "Ayunan & balistik" },
  { id: "plate", label: "Weight Plate", hint: "Pelat beban pegangan" },
  { id: "bodyweight", label: "Berat Badan", hint: "Selalu tersedia tanpa alat" },
];

const JOINT_KEYS: JointAreaKey[] = [
  "shoulder",
  "elbow",
  "wrist",
  "lowerBack",
  "knee",
  "ankle",
];

const STEP_TITLES: Record<number, string> = {
  1: "Tujuan Latihan",
  2: "Level & Jadwal",
  3: "Peralatan Tersedia",
  4: "Otot Prioritas",
  5: "Keluhan Sendi",
  6: "Ringkasan & Pratinjau",
};

const EXERCISE_NAME_BY_ID = new Map(
  EXERCISES_DATABASE.map((ex) => [ex.id, ex.name])
);

export const ProfileWizard: React.FC = () => {
  const router = useRouter();
  const [step, setStep] = useState<number>(1);
  const [adultConfirmed, setAdultConfirmed] = useState<boolean>(false);
  const [goal, setGoal] = useState<Goal>("otot");
  const [level, setLevel] = useState<Level>("Pemula");
  const [daysPerWeek, setDaysPerWeek] = useState<2 | 3 | 4 | 5 | 6>(3);
  const [sessionMinutes, setSessionMinutes] = useState<30 | 45 | 60 | 75 | 90>(45);
  const [userTouchedDuration, setUserTouchedDuration] = useState<boolean>(false);
  const [equipment, setEquipment] = useState<EquipmentId[]>(["bodyweight"]);
  const [priorityMuscles, setPriorityMuscles] = useState<MuscleKey[]>([]);
  const [jointComplaints, setJointComplaints] = useState<JointAreaKey[]>([]);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const adultInputRef = useRef<HTMLInputElement | null>(null);
  const firstEquipmentRef = useRef<HTMLInputElement | null>(null);
  const isFirstRenderRef = useRef<boolean>(true);
  const timestampRef = useRef<number>(Date.now());

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const handleGoalChange = (nextGoal: Goal) => {
    setGoal(nextGoal);
    // Goal kekuatan butuh istirahat 3 menit; sarankan otomatis 60 menit bila user belum mengubah manual
    if (!userTouchedDuration) {
      setSessionMinutes(nextGoal === "kekuatan" ? 60 : 45);
    }
  };

  const currentProfile: UserProfile = useMemo(
    () => ({
      id: "me",
      updatedAt: timestampRef.current,
      adultConfirmed,
      goal,
      level,
      daysPerWeek,
      sessionMinutes,
      equipment,
      priorityMuscles,
      jointComplaints,
    }),
    [
      adultConfirmed,
      goal,
      level,
      daysPerWeek,
      sessionMinutes,
      equipment,
      priorityMuscles,
      jointComplaints,
    ]
  );

  // Pratinjau rencana di langkah ringkasan sebelum menyimpan
  const previewPlan = useMemo(() => {
    if (step !== TOTAL_STEPS) return null;
    return generatePlan(currentProfile);
  }, [step, currentProfile]);

  const toggleEquipment = (id: EquipmentId) => {
    setErrorMsg("");
    setEquipment((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const togglePriorityMuscle = (muscle: MuscleKey) => {
    setErrorMsg("");
    setPriorityMuscles((prev) => {
      if (prev.includes(muscle)) {
        return prev.filter((m) => m !== muscle);
      }
      if (prev.length >= PROGRAM_CONFIG.priority.maxPriorityMuscles) {
        return prev;
      }
      return [...prev, muscle];
    });
  };

  const toggleJointComplaint = (joint: JointAreaKey) => {
    setJointComplaints((prev) =>
      prev.includes(joint) ? prev.filter((j) => j !== joint) : [...prev, joint]
    );
  };

  const validateCurrentStep = (): boolean => {
    if (step === 3 && equipment.length === 0) {
      setErrorMsg("Pilih minimal 1 alat. Gerakan berat badan selalu tersedia.");
      firstEquipmentRef.current?.focus();
      return false;
    }
    if (step === TOTAL_STEPS && !adultConfirmed) {
      setErrorMsg("Centang konfirmasi usia 18 tahun atau lebih untuk membuat program.");
      adultInputRef.current?.focus();
      return false;
    }
    setErrorMsg("");
    return true;
  };

  const handleBack = () => {
    setErrorMsg("");
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateCurrentStep()) return;

    if (step < TOTAL_STEPS) {
      setStep((prev) => prev + 1);
      return;
    }

    if (isSaving) return;
    setIsSaving(true);
    setErrorMsg("");

    try {
      const profileToSave: UserProfile = {
        ...currentProfile,
        updatedAt: Date.now(),
      };
      const plan = generatePlan(profileToSave);
      await saveProfile(profileToSave);
      await savePlan(plan);
      router.push("/program");
    } catch {
      setErrorMsg("Gagal menyimpan rencana ke penyimpanan lokal.");
      setIsSaving(false);
    }
  };

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);
  const splitInfo = SPLIT_SUMMARY_ID[daysPerWeek];
  const goalPreset = PROGRAM_CONFIG.goals[goal];
  const nutritionGuidance = getNutritionGuidance(goal);
  const mainRepLabel =
    "mainRepOverride" in goalPreset && goalPreset.mainRepOverride
      ? `${goalPreset.mainRepOverride[0]}–${goalPreset.mainRepOverride[1]} rep`
      : goal === "otot"
      ? "6–15 rep"
      : "8–15 rep";

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
      <div className="min-w-0 bg-[#111113] border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Progress Bar & Step Counter */}
      <nav aria-label="Progres Penyusunan Program" className="space-y-2">
        <div className="flex items-center justify-between text-xs font-metric uppercase tracking-wider">
          <span className="text-[#DFFF00] font-bold" aria-current="step">
            Langkah {step} dari {TOTAL_STEPS}
          </span>
          <span className="text-zinc-400">{STEP_TITLES[step]}</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
          <div
            className="h-full bg-[#DFFF00] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </nav>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* LANGKAH 1: Tujuan Latihan */}
        {step === 1 && (
          <fieldset className="space-y-3">
            <legend
              ref={headingRef as React.Ref<HTMLLegendElement>}
              tabIndex={-1}
              className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white outline-none mb-1"
            >
              Apa Tujuan Utama Anda?
            </legend>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Target ini menentukan rentang repetisi, waktu istirahat, dan volume mingguan program 5 minggu Anda.
            </p>
            <div className="space-y-2.5">
              {GOALS.map((item) => {
                const selected = goal === item.id;
                return (
                  <label
                    key={item.id}
                    htmlFor={`goal-${item.id}`}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border min-h-[56px] cursor-pointer transition-colors ${
                      selected
                        ? "bg-[#DFFF00]/10 border-[#DFFF00] text-white"
                        : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <input
                      id={`goal-${item.id}`}
                      type="radio"
                      name="goal"
                      value={item.id}
                      checked={selected}
                      onChange={() => handleGoalChange(item.id)}
                      className="sr-only peer"
                    />
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#DFFF00]/70 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#111113] ${
                        selected
                          ? "border-[#DFFF00] bg-[#DFFF00]/15"
                          : "border-zinc-600 bg-zinc-950"
                      }`}
                    >
                      {selected && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[#DFFF00]" />
                      )}
                    </span>
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold">{GOAL_LABEL_ID[item.id]}</div>
                      <div className="text-[11px] text-zinc-400 leading-snug">{item.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {/* LANGKAH 2: Level, Hari per Minggu, Durasi Sesi */}
        {step === 2 && (
          <div className="space-y-5">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white outline-none"
            >
              Level &amp; Jadwal Latihan
            </h2>

            <fieldset className="space-y-2">
              <legend className="text-xs font-metric font-bold uppercase tracking-wider text-zinc-400">
                Pengalaman Latihan Beban
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {LEVELS.map((lv) => (
                  <label
                    key={lv.id}
                    htmlFor={`level-${lv.id}`}
                    className={`flex flex-col items-center justify-center gap-0.5 px-2 py-2.5 rounded-xl border min-h-[58px] text-center cursor-pointer transition-colors ${
                      level === lv.id
                        ? "bg-[#DFFF00]/15 border-[#DFFF00] text-lime-300"
                        : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <input
                      id={`level-${lv.id}`}
                      type="radio"
                      name="level"
                      value={lv.id}
                      checked={level === lv.id}
                      onChange={() => setLevel(lv.id)}
                      className="sr-only"
                    />
                    <span className="text-xs font-bold">{lv.id}</span>
                    <span className="text-[10px] text-zinc-400 font-sans">{lv.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-xs font-metric font-bold uppercase tracking-wider text-zinc-400">
                Hari Latihan per Minggu
              </legend>
              <div className="grid grid-cols-5 gap-2">
                {DAYS_OPTIONS.map((d) => (
                  <label
                    key={d}
                    htmlFor={`days-${d}`}
                    className={`flex flex-col items-center justify-center py-2.5 rounded-xl border min-h-[48px] text-xs font-bold cursor-pointer transition-colors ${
                      daysPerWeek === d
                        ? "bg-[#DFFF00]/15 border-[#DFFF00] text-lime-300"
                        : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <input
                      id={`days-${d}`}
                      type="radio"
                      name="daysPerWeek"
                      value={d}
                      checked={daysPerWeek === d}
                      onChange={() => setDaysPerWeek(d)}
                      className="sr-only"
                    />
                    <span className="font-metric text-base">{d}x</span>
                  </label>
                ))}
              </div>
              <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 px-3 py-2 flex items-start gap-2 text-[11px] text-zinc-300">
                <CalendarDays className="w-3.5 h-3.5 text-[#DFFF00] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-white">Split: {splitInfo.name}</span>
                  <span className="text-zinc-400"> · {splitInfo.scheduleHint}</span>
                </div>
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-xs font-metric font-bold uppercase tracking-wider text-zinc-400">
                Durasi Maksimal per Sesi
              </legend>
              <div className="grid grid-cols-5 gap-2">
                {DURATION_OPTIONS.map((m) => (
                  <label
                    key={m}
                    htmlFor={`dur-${m}`}
                    className={`flex flex-col items-center justify-center py-2.5 rounded-xl border min-h-[48px] text-xs font-bold cursor-pointer transition-colors ${
                      sessionMinutes === m
                        ? "bg-[#DFFF00]/15 border-[#DFFF00] text-lime-300"
                        : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <input
                      id={`dur-${m}`}
                      type="radio"
                      name="sessionMinutes"
                      value={m}
                      checked={sessionMinutes === m}
                      onChange={() => {
                        setSessionMinutes(m);
                        setUserTouchedDuration(true);
                      }}
                      className="sr-only"
                    />
                    <span className="font-metric text-sm">{m}m</span>
                  </label>
                ))}
              </div>
              {goal === "kekuatan" && sessionMinutes < 60 && (
                <p className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Target Kekuatan memakai istirahat 2–3 menit antar set; durasi 60 menit disarankan agar semua otot kebagian.
                  </span>
                </p>
              )}
            </fieldset>
          </div>
        )}

        {/* LANGKAH 3: Alat yang Dimiliki */}
        {step === 3 && (
          <fieldset className="space-y-3">
            <legend
              ref={headingRef as React.Ref<HTMLLegendElement>}
              tabIndex={-1}
              className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white outline-none mb-1"
            >
              Alat yang Anda Miliki
            </legend>
            <p className="text-xs text-zinc-400">
              Pilih minimal 1 alat yang tersedia di tempat latihan Anda. Gerakan berat badan selalu tersedia sebagai pelengkap.
            </p>
            <div className="space-y-2">
              {EQUIPMENT_OPTIONS.map((eq, eqIdx) => {
                const checked = equipment.includes(eq.id);
                return (
                  <label
                    key={eq.id}
                    htmlFor={`eq-${eq.id}`}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border min-h-[52px] cursor-pointer transition-colors ${
                      checked
                        ? "bg-[#DFFF00]/10 border-[#DFFF00] text-white"
                        : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        ref={eqIdx === 0 ? firstEquipmentRef : undefined}
                        id={`eq-${eq.id}`}
                        type="checkbox"
                        name="equipment"
                        value={eq.id}
                        checked={checked}
                        onChange={() => toggleEquipment(eq.id)}
                        className="sr-only peer"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#DFFF00]/70 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#111113] ${
                          checked
                            ? "bg-[#DFFF00] border-[#DFFF00] text-black"
                            : "border-zinc-600 bg-zinc-950"
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                      <div>
                        <div className="text-sm font-semibold">{eq.label}</div>
                        <div className="text-[11px] text-zinc-400">{eq.hint}</div>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {/* LANGKAH 4: Otot Prioritas */}
        {step === 4 && (
          <fieldset className="space-y-3">
            <legend
              ref={headingRef as React.Ref<HTMLLegendElement>}
              tabIndex={-1}
              className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white outline-none mb-1"
            >
              Otot Prioritas
            </legend>
            <p className="text-xs text-zinc-400">
              Opsional. Pilih maksimal {PROGRAM_CONFIG.priority.maxPriorityMuscles} otot untuk volume tambahan. Terpilih {priorityMuscles.length} dari {PROGRAM_CONFIG.priority.maxPriorityMuscles}.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
              {ALL_MUSCLES.map((muscle) => {
                const checked = priorityMuscles.includes(muscle);
                const disabled =
                  !checked &&
                  priorityMuscles.length >= PROGRAM_CONFIG.priority.maxPriorityMuscles;
                return (
                  <label
                    key={muscle}
                    htmlFor={`prio-${muscle}`}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border min-h-[48px] transition-colors ${
                      disabled
                        ? "bg-zinc-900/30 border-zinc-800/50 text-zinc-500 cursor-not-allowed opacity-60"
                        : checked
                        ? "bg-[#DFFF00]/10 border-[#DFFF00] text-white cursor-pointer"
                        : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-600 cursor-pointer"
                    }`}
                  >
                    <input
                      id={`prio-${muscle}`}
                      type="checkbox"
                      name="priorityMuscles"
                      value={muscle}
                      checked={checked}
                      disabled={disabled}
                      onChange={() => togglePriorityMuscle(muscle)}
                      className="sr-only peer"
                    />
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#DFFF00]/70 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#111113] ${
                        checked
                          ? "bg-[#DFFF00] border-[#DFFF00] text-black"
                          : disabled
                          ? "border-zinc-800 bg-zinc-950/60"
                          : "border-zinc-600 bg-zinc-950"
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                    <span className="text-xs font-semibold truncate">
                      {MUSCLE_LABEL_ID[muscle]}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {/* LANGKAH 5: Keluhan Sendi */}
        {step === 5 && (
          <fieldset className="space-y-3">
            <legend
              ref={headingRef as React.Ref<HTMLLegendElement>}
              tabIndex={-1}
              className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white outline-none mb-1"
            >
              Keluhan Sendi
            </legend>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-xs text-amber-200 leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Opsional. Pilih area yang sedang kurang nyaman agar gerakan berbeban tinggi diganti ke alternatif ramah sendi. Bukan pengganti konsultasi medis.
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {JOINT_KEYS.map((joint) => {
                const checked = jointComplaints.includes(joint);
                return (
                  <label
                    key={joint}
                    htmlFor={`joint-${joint}`}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border min-h-[48px] cursor-pointer transition-colors ${
                      checked
                        ? "bg-amber-400/10 border-amber-400 text-white"
                        : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <input
                      id={`joint-${joint}`}
                      type="checkbox"
                      name="jointComplaints"
                      value={joint}
                      checked={checked}
                      onChange={() => toggleJointComplaint(joint)}
                      className="sr-only peer"
                    />
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-amber-400/70 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#111113] ${
                        checked
                          ? "bg-amber-400 border-amber-400 text-black"
                          : "border-zinc-600 bg-zinc-950"
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                    <span className="text-xs font-semibold">{JOINT_LABEL_ID[joint]}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {/* LANGKAH 6: Ringkasan + Pratinjau Jadwal + Konfirmasi 18+ */}
        {step === 6 && previewPlan && (
          <div className="space-y-4">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="font-metric text-xl sm:text-2xl font-extrabold uppercase text-white outline-none"
            >
              Ringkasan &amp; Pratinjau Jadwal
            </h2>

            <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Tujuan</span>
                <span className="font-semibold text-white text-right">
                  {GOAL_LABEL_ID[goal]}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Level &amp; Split</span>
                <span className="font-semibold text-white text-right">
                  {level} • {splitInfo.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Jadwal</span>
                <span className="font-semibold text-white text-right">
                  {daysPerWeek} hari/minggu • maks {sessionMinutes} menit/sesi
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Peralatan</span>
                <span className="font-semibold text-white text-right">
                  {equipment.map((eq) => EQUIPMENT_LABEL_ID[eq]).join(", ")}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Otot Prioritas</span>
                <span className="font-semibold text-white text-right">
                  {priorityMuscles.length > 0
                    ? priorityMuscles.map((m) => MUSCLE_LABEL_ID[m]).join(", ")
                    : "Seimbang seluruh tubuh"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Penyesuaian Sendi</span>
                <span className="font-semibold text-white text-right">
                  {jointComplaints.length > 0
                    ? jointComplaints.map((j) => JOINT_LABEL_ID[j]).join(", ")
                    : "Tidak ada"}
                </span>
              </div>
            </div>

            {/* Pratinjau Sesi Minggu 1 */}
            <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-metric uppercase tracking-wider">
                <span className="text-[#DFFF00] font-bold">
                  Pratinjau Minggu 1 · {previewPlan.weeks[0]?.sessions.length ?? 0} Sesi
                </span>
                <span className="text-zinc-400">Siklus {previewPlan.mesocycleWeeks} Minggu</span>
              </div>
              <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                {previewPlan.weeks[0]?.sessions.map((sess, idx) => {
                  const estMin = estimateSessionDurationMinutes(sess.exercises, goal);
                  const previewNames = sess.exercises
                    .slice(0, 3)
                    .map((e) => EXERCISE_NAME_BY_ID.get(e.exerciseId) ?? e.exerciseId)
                    .join(" · ");
                  const moreCount = Math.max(0, sess.exercises.length - 3);
                  return (
                    <div
                      key={`${sess.label}-${idx}`}
                      className="rounded-lg bg-zinc-900/70 border border-zinc-800/80 px-3 py-2 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{sess.label}</span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                          <Clock className="w-3 h-3" />
                          {sess.exercises.length} gerakan · ~{estMin} mnt
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {previewNames}
                        {moreCount > 0 ? ` +${moreCount} lainnya` : ""}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {previewPlan.warnings.length > 0 && (
              <div
                role="status"
                className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-700/80 space-y-1 text-xs text-zinc-300"
              >
                <div className="flex items-center gap-1.5 font-semibold text-zinc-200">
                  <Info className="w-3.5 h-3.5 text-[#DFFF00] shrink-0" />
                  <span>Penyesuaian Otomatis</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-zinc-400">
                  {previewPlan.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Konfirmasi Usia 18+ langsung sebelum simpan */}
            <label
              htmlFor="adult-confirm"
              className={`flex items-start gap-3 p-3.5 rounded-xl border min-h-[48px] cursor-pointer transition-colors ${
                adultConfirmed
                  ? "bg-[#DFFF00]/10 border-[#DFFF00] text-white"
                  : "bg-zinc-900/80 border-zinc-700 text-zinc-200 hover:border-zinc-500"
              }`}
            >
              <input
                ref={adultInputRef}
                id="adult-confirm"
                name="adultConfirmed"
                type="checkbox"
                checked={adultConfirmed}
                aria-invalid={Boolean(errorMsg)}
                aria-describedby={errorMsg ? "wizard-error" : undefined}
                onChange={(e) => {
                  setAdultConfirmed(e.target.checked);
                  if (e.target.checked) setErrorMsg("");
                }}
                className="sr-only peer"
              />
              <span
                aria-hidden="true"
                className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#DFFF00]/70 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#111113] ${
                  adultConfirmed
                    ? "bg-[#DFFF00] border-[#DFFF00] text-black"
                    : "border-zinc-600 bg-zinc-950"
                }`}
              >
                {adultConfirmed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </span>
              <span className="text-xs leading-relaxed">
                Saya berusia <strong>18 tahun atau lebih</strong> dan memahami jadwal ini bersifat panduan latihan umum, bukan nasihat medis.
              </span>
            </label>
          </div>
        )}

        {/* Pesan Validasi / Error */}
        {errorMsg && (
          <div
            id="wizard-error"
            role="alert"
            aria-live="polite"
            className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs font-semibold text-rose-300"
          >
            {errorMsg}
          </div>
        )}

        {/* Tombol Navigasi Bawah */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-800">
          {step > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              disabled={isSaving}
              className="px-4 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-metric font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 min-h-[48px] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali</span>
            </button>
          ) : (
            <div />
          )}

          {step < TOTAL_STEPS ? (
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#DFFF00] hover:bg-lime-300 text-black font-metric font-extrabold text-sm uppercase tracking-wider flex items-center gap-1.5 min-h-[48px] transition-colors ml-auto"
            >
              <span>Lanjut</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-3 rounded-xl bg-[#DFFF00] hover:bg-lime-300 disabled:opacity-60 text-black font-metric font-extrabold text-sm uppercase tracking-wider flex items-center gap-1.5 min-h-[48px] transition-colors ml-auto"
            >
              <SlidersHorizontal className="w-4 h-4 stroke-[2.5]" />
              <span>{isSaving ? "Menyimpan..." : "Buat Program"}</span>
              {!isSaving && <Check className="w-4 h-4 stroke-[3]" />}
            </button>
          )}
        </div>
      </form>
      </div>

      {/* Kolom Kanan (Sticky di Desktop): Live Blueprint Program */}
      <aside
        aria-label="Ringkasan Blueprint Program Langsung"
        className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-4 lg:sticky lg:top-6"
      >
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/[0.06]">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-[#DFFF00]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Live Blueprint LOCKIN</span>
            </div>
            <h3 className="font-metric text-base font-extrabold uppercase text-white leading-tight">
              Cetak Biru Program Anda
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-metric font-bold uppercase tracking-wider text-zinc-300 shrink-0">
            5 Minggu
          </span>
        </div>

        {/* Ringkasan Pilihan Aktif */}
        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-metric uppercase tracking-wider text-zinc-400">
              <Target className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>Tujuan &amp; Profil</span>
            </div>
            <p className="text-sm font-bold text-white">{GOAL_LABEL_ID[goal]}</p>
            <p className="text-[11px] text-zinc-400">
              {level} · {daysPerWeek}x/minggu · maks {sessionMinutes} mnt/sesi
            </p>
          </div>

          <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-metric uppercase tracking-wider text-zinc-400">
              <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
              <span>Struktur Split</span>
            </div>
            <p className="text-sm font-bold text-white">{splitInfo.name}</p>
            <p className="text-[11px] text-zinc-400">{splitInfo.scheduleHint}</p>
          </div>

          <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-metric uppercase tracking-wider text-zinc-400">
              <Dumbbell className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>Peralatan Aktif</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {equipment.length > 0 ? (
                equipment.map((eq) => (
                  <span
                    key={eq}
                    className="px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 text-[11px] font-medium text-zinc-200"
                  >
                    {EQUIPMENT_LABEL_ID[eq]}
                  </span>
                ))
              ) : (
                <span className="text-[11px] text-rose-300">Belum ada alat dipilih</span>
              )}
            </div>
          </div>

          {(priorityMuscles.length > 0 || jointComplaints.length > 0) && (
            <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3 space-y-2">
              {priorityMuscles.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-metric uppercase tracking-wider text-zinc-400">
                    Prioritas Otot
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {priorityMuscles.map((m) => (
                      <span
                        key={m}
                        className="px-2 py-0.5 rounded-md bg-[#DFFF00]/10 border border-[#DFFF00]/40 text-[11px] font-semibold text-[#DFFF00]"
                      >
                        {MUSCLE_LABEL_ID[m]}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {jointComplaints.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-metric uppercase tracking-wider text-amber-300">
                    Filter Ramah Sendi
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {jointComplaints.map((j) => (
                      <span
                        key={j}
                        className="px-2 py-0.5 rounded-md bg-amber-400/10 border border-amber-400/40 text-[11px] font-semibold text-amber-200"
                      >
                        {JOINT_LABEL_ID[j]}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Parameter Ilmiah Langsung */}
        <div className="space-y-2 pt-1">
          <p className="text-[10px] font-metric font-bold uppercase tracking-wider text-zinc-400">
            Parameter Otomatis
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 px-3 py-2">
              <div className="text-[10px] text-zinc-400">Repetisi Utama</div>
              <div className="font-metric font-bold text-white">{mainRepLabel}</div>
            </div>
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 px-3 py-2">
              <div className="text-[10px] text-zinc-400">Istirahat</div>
              <div className="font-metric font-bold text-white">
                {goalPreset.restAccessorySeconds}–{goalPreset.restMainSeconds} dtk
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 px-3 py-2">
              <div className="text-[10px] text-zinc-400">Target Usaha</div>
              <div className="font-metric font-bold text-[#DFFF00]">
                Sisa {goalPreset.rirTarget[0]}–{goalPreset.rirTarget[1]} rep
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 px-3 py-2">
              <div className="text-[10px] text-zinc-400">Protein Harian</div>
              <div className="font-metric font-bold text-emerald-300">
                {nutritionGuidance.proteinPerKgRange[0]}–{nutritionGuidance.proteinPerKgRange[1]} g/kg
              </div>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-zinc-500 leading-relaxed pt-1 border-t border-white/[0.06]">
          4 minggu progresi volume + 1 minggu deload pemulihan. Semua perhitungan berjalan lokal di perangkat Anda.
        </p>
      </aside>
    </div>
  );
};
