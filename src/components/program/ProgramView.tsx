"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Activity,
  Info,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  HardDrive,
  Share2,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { EXERCISES_DATABASE, type ExerciseDetail } from "@/data/exercises";
import { EXERCISE_META } from "@/data/exercise-meta";
import { TutorialModal } from "@/components/TutorialModal";
import {
  getAllSessionsOffline,
  type WorkoutSessionPayload,
} from "@/lib/offline-storage";
import {
  evaluateExerciseProgression,
  extractExerciseHistoryFromSessions,
  type ExerciseSessionEntry,
} from "@/lib/program/progression";
import { estimateSessionDurationMinutes } from "@/lib/program/generator";
import {
  GOAL_LABEL_ID,
  MUSCLE_LABEL_ID,
  SPLIT_SUMMARY_ID,
  type MuscleKey,
  type PlannedExercise,
  type PlannedWeek,
  type ProgramPlan,
} from "@/lib/program/program-types";
import { deletePlan, getActivePlan, savePlan } from "@/lib/program/storage";
import { decodeProgramShareCode } from "@/lib/program/share";
import { ShareProgramModal } from "@/components/program/ShareProgramModal";
import {
  computeProgramProgress,
  makeProgramSessionKey,
} from "@/lib/program/progress";
import {
  buildSessionTrackerHref,
  formatPlannedTarget,
} from "@/components/program/session-link";
import { NutritionNote } from "@/components/program/NutritionNote";

const EXERCISE_BY_ID = new Map<string, ExerciseDetail>(
  EXERCISES_DATABASE.map((exercise) => [exercise.id, exercise])
);

export interface ProgramViewProps {
  volumePanel?: React.ReactNode;
}

export const ProgramView: React.FC<ProgramViewProps> = ({ volumePanel }) => {
  const router = useRouter();
  const [plan, setPlan] = useState<ProgramPlan | null>(null);
  const [offlineSessions, setOfflineSessions] = useState<WorkoutSessionPayload[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(1);
  const [showRationale, setShowRationale] = useState<boolean>(false);
  const [showAdjustments, setShowAdjustments] = useState<boolean>(false);
  const [tutorialExercise, setTutorialExercise] = useState<ExerciseDetail | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [shareModalMode, setShareModalMode] = useState<"share" | "import" | null>(null);
  const [incomingSharedPlan, setIncomingSharedPlan] = useState<ProgramPlan | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const importParam = new URLSearchParams(window.location.search).get("import");
      if (importParam) {
        const decoded = decodeProgramShareCode(importParam);
        if (decoded) {
          setIncomingSharedPlan(decoded);
        } else {
          toast.error("Tautan program tidak valid atau terpotong.");
        }
      }
    }

    let cancelled = false;
    Promise.all([
      getActivePlan(),
      getAllSessionsOffline().catch(() => [] as WorkoutSessionPayload[]),
    ])
      .then(([loadedPlan, sessions]) => {
        if (cancelled) return;
        setPlan(loadedPlan);
        setOfflineSessions(sessions);
        if (loadedPlan && loadedPlan.weeks.length > 0) {
          const computed = computeProgramProgress(loadedPlan, sessions);
          let initialWeek = computed.currentWeekIndex;
          if (typeof window !== "undefined") {
            const weekParam = Number(new URLSearchParams(window.location.search).get("week"));
            if (
              Number.isInteger(weekParam) &&
              loadedPlan.weeks.some((w) => w.weekIndex === weekParam)
            ) {
              initialWeek = weekParam;
            }
          }
          setSelectedWeekIndex(initialWeek);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const historyByExercise = useMemo(() => {
    const cache = new Map<string, ExerciseSessionEntry[]>();
    if (!plan) return cache;
    for (const week of plan.weeks) {
      for (const session of week.sessions) {
        for (const item of session.exercises) {
          if (!cache.has(item.exerciseId)) {
            cache.set(
              item.exerciseId,
              extractExerciseHistoryFromSessions(item.exerciseId, offlineSessions)
            );
          }
        }
      }
    }
    return cache;
  }, [plan, offlineSessions]);

  const activeWeek: PlannedWeek | null = useMemo(() => {
    if (!plan || plan.weeks.length === 0) return null;
    return (
      plan.weeks.find((week) => week.weekIndex === selectedWeekIndex) ?? plan.weeks[0]
    );
  }, [plan, selectedWeekIndex]);

  const progress = useMemo(() => {
    if (!plan) return null;
    return computeProgramProgress(plan, offlineSessions);
  }, [plan, offlineSessions]);

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (!plan || plan.weeks.length === 0) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % plan.weeks.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + plan.weeks.length) % plan.weeks.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = plan.weeks.length - 1;
    }
    if (nextIndex === null) return;

    event.preventDefault();
    const targetWeek = plan.weeks[nextIndex];
    setSelectedWeekIndex(targetWeek.weekIndex);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleStartSession = (exercises: PlannedExercise[], sessionLabel?: string) => {
    if (exercises.length === 0) return;
    router.push(
      buildSessionTrackerHref(exercises, {
        weekIndex: activeWeek?.weekIndex,
        sessionLabel,
      })
    );
  };

  const handleDeletePlan = async () => {
    if (!plan) return;
    await deletePlan(plan.id);
    const nextActive = await getActivePlan();
    setPlan(nextActive);
    setConfirmDelete(false);
    if (nextActive && nextActive.weeks.length > 0) {
      setSelectedWeekIndex(nextActive.weeks[0].weekIndex);
    }
  };

  const handleImportSharedPlan = async (imported: ProgramPlan) => {
    await savePlan(imported);
    setPlan(imported);
    setIncomingSharedPlan(null);
    if (imported.weeks.length > 0) {
      setSelectedWeekIndex(imported.weeks[0].weekIndex);
    }
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("import");
      window.history.replaceState({}, "", url.pathname + url.search);
    }
    toast.success(`Program ${imported.name} berhasil diaktifkan.`);
  };

  const incomingBanner = incomingSharedPlan ? (
    <section className="bg-[#141710] border border-[#DFFF00]/50 rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-[#DFFF00]">
            <Share2 className="w-3.5 h-3.5" />
            <span>Program Dibagikan Teman</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            {incomingSharedPlan.name}
          </h2>
          <p className="text-xs text-zinc-300">
            {GOAL_LABEL_ID[incomingSharedPlan.goal]} · {incomingSharedPlan.level} ·{" "}
            {incomingSharedPlan.daysPerWeek} hari/minggu · {incomingSharedPlan.mesocycleWeeks} minggu
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleImportSharedPlan(incomingSharedPlan)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] text-black text-xs font-metric font-extrabold uppercase tracking-wider min-h-[42px]"
          >
            <Download className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Simpan &amp; Aktifkan</span>
          </button>
          <button
            type="button"
            onClick={() => setIncomingSharedPlan(null)}
            className="inline-flex items-center px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 min-h-[42px]"
          >
            Abaikan
          </button>
        </div>
      </div>
    </section>
  ) : null;

  if (isLoading) {
    return (
      <div className="max-w-xl mx-auto bg-[#111113] border border-white/[0.08] rounded-2xl p-6 text-center text-sm text-zinc-400">
        Memuat program latihan...
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        {incomingBanner}
        <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Dumbbell className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Belum ada program latihan aktif
            </h2>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              Susun jadwal latihan mingguan sesuai tujuan, alat yang Anda miliki, dan kondisi sendi, atau impor program dari teman.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Link
              href="/program/new"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] text-zinc-950 font-bold text-sm transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Buat Program
            </Link>
            <button
              type="button"
              onClick={() => setShareModalMode("import")}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-sm transition-colors min-h-[44px]"
            >
              <Download className="w-4 h-4 text-[#DFFF00]" />
              Impor Kode
            </button>
          </div>
        </section>

        <ShareProgramModal
          open={shareModalMode !== null}
          mode={shareModalMode ?? "import"}
          plan={null}
          onClose={() => setShareModalMode(null)}
          onImportPlan={handleImportSharedPlan}
        />
      </div>
    );
  }

  return (
    <>
      {incomingBanner && <div className="mb-5">{incomingBanner}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="min-w-0 space-y-5">
          {/* Ringkasan Program Aktif */}
          <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  {plan.name.replace(/\s*\([^)]*\)/g, "")}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 font-medium">
                    {GOAL_LABEL_ID[plan.goal]}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700">
                    {plan.level}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700">
                    <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
                    {plan.daysPerWeek} hari/minggu • {plan.mesocycleWeeks} minggu
                  </span>
                </div>
                <p className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 pt-0.5">
                  <HardDrive className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span>
                    Tersimpan lokal
                    {SPLIT_SUMMARY_ID[plan.daysPerWeek as 2 | 3 | 4 | 5 | 6]
                      ? ` · ${SPLIT_SUMMARY_ID[plan.daysPerWeek as 2 | 3 | 4 | 5 | 6].scheduleHint}`
                      : ""}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShareModalMode("share")}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-[#DFFF00]/50 text-xs font-semibold text-zinc-200 hover:text-[#DFFF00] transition-colors min-h-[44px]"
              title="Bagikan atau impor program lewat tautan"
            >
              <Share2 className="w-3.5 h-3.5 text-[#DFFF00]" />
              Bagikan
            </button>
            <Link
              href="/program/new"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-200 transition-colors min-h-[44px]"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Program Baru
            </Link>

            {confirmDelete ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDeletePlan}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-zinc-950 text-xs font-bold transition-colors min-h-[44px]"
                >
                  Yakin Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-300 transition-colors min-h-[44px]"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-rose-500/15 border border-zinc-800 hover:border-rose-500/40 text-xs font-semibold text-zinc-400 hover:text-rose-300 transition-colors min-h-[44px]"
                title="Hapus program dari perangkat ini"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
            )}
          </div>
        </div>

        {progress && progress.totalPlannedSessions > 0 && (
          <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-zinc-200">
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                <span>
                  {progress.isAllComplete
                    ? "Siklus selesai! Siap buat siklus baru"
                    : `Minggu Berjalan: Minggu ${progress.currentWeekIndex}`}
                </span>
              </div>
              <span className="font-mono text-[#DFFF00] font-bold tabular-nums">
                {progress.totalCompletedSessions}/{progress.totalPlannedSessions} sesi · {progress.percentComplete}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#DFFF00] transition-all duration-300"
                style={{ width: `${progress.percentComplete}%` }}
              />
            </div>
          </div>
        )}

        {progress?.isAllComplete && (
          <div className="rounded-xl bg-[#16161A] border border-white/10 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#DFFF00] text-black flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Siklus {plan.mesocycleWeeks} Minggu Tuntas
                </h3>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Seluruh {progress.totalPlannedSessions} sesi terjadwal sudah selesai. Kamu bisa
                  lanjut menyusun siklus baru dengan progresi beban terbaru, atau tutup jadwal ini.
                  Riwayat latihan tetap tersimpan di log.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href="/program/new"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#e8ff4d] text-black font-bold text-xs sm:text-sm transition-colors min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                Mulai Siklus Baru
              </Link>
              <button
                type="button"
                onClick={handleDeletePlan}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-xs sm:text-sm transition-colors min-h-[44px]"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Tutup & Selesaikan Jadwal
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {plan.rationale.length > 0 && (
            <button
              type="button"
              onClick={() => setShowRationale((prev) => !prev)}
              aria-expanded={showRationale}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 hover:text-white transition-colors min-h-[36px]"
            >
              {showRationale ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
              Dasar penyusunan · {plan.rationale.length}
            </button>
          )}

          {plan.warnings.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAdjustments((prev) => !prev)}
              aria-expanded={showAdjustments}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition-colors min-h-[36px]"
            >
              <Info className="w-3.5 h-3.5 text-[#DFFF00]" />
              Penyesuaian jadwal · {plan.warnings.length}
              {showAdjustments ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {showRationale && plan.rationale.length > 0 && (
          <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-400 bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-3">
            {plan.rationale.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
        )}

        {showAdjustments && plan.warnings.length > 0 && (
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-300">
              <Info className="w-3.5 h-3.5 text-[#DFFF00] shrink-0" />
              Penyesuaian Otomatis Sesuai Profil Anda
            </div>
            <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-400">
              {plan.warnings.map((warning, idx) => (
                <li key={idx}>{warning}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Pemilih Minggu (Tab satu baris sesuai panduan aksesibilitas) */}
      <div
        role="tablist"
        aria-label="Pilih minggu program"
        className="flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-zinc-800"
      >
        {plan.weeks.map((week, idx) => {
          const isSelected = activeWeek?.weekIndex === week.weekIndex;
          const wp = progress?.weekProgress[week.weekIndex];
          const isCurrentActiveWeek =
            progress && !progress.isAllComplete && progress.currentWeekIndex === week.weekIndex;
          return (
            <button
              key={week.weekIndex}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`week-tab-${week.weekIndex}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelectedWeekIndex(week.weekIndex)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2.5 text-sm border-b-2 transition-colors min-h-[44px] whitespace-nowrap ${
                isSelected
                  ? "border-[#DFFF00] text-white font-bold"
                  : "border-transparent text-zinc-400 hover:text-zinc-200 font-medium"
              }`}
            >
              {isCurrentActiveWeek && (
                <span
                  className="h-2 w-2 rounded-full bg-[#DFFF00]"
                  title="Minggu berjalan"
                />
              )}
              <span>Minggu {week.weekIndex}</span>
              {wp?.isComplete ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-label="Minggu selesai" />
              ) : wp && wp.completed > 0 ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-300">
                  {wp.completed}/{wp.total}
                </span>
              ) : null}
              {week.isDeload && (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  Deload
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Konten Minggu Aktif */}
      {activeWeek && (
        <div
          role="tabpanel"
          aria-labelledby={`week-tab-${activeWeek.weekIndex}`}
          className="space-y-4"
        >
          {activeWeek.isDeload && (
            <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-3.5 text-xs sm:text-sm text-sky-100">
              <span className="font-bold text-sky-300">Minggu Deload:</span> Volume dan
              intensitas diturunkan agar tubuh pulih sebelum siklus berikutnya.
            </div>
          )}

          {activeWeek.sessions.map((session, sessionIdx) => {
            const sessionKey = makeProgramSessionKey(activeWeek.weekIndex, session.label);
            const isCompleted = progress?.completedKeys.has(sessionKey) ?? false;
            const isNext =
              progress?.nextRecommendedSession?.weekIndex === activeWeek.weekIndex &&
              progress?.nextRecommendedSession?.sessionLabel === session.label;

            return (
            <article
              key={`${activeWeek.weekIndex}-${session.label}-${sessionIdx}`}
              className={`bg-[#111113] border rounded-2xl p-4 sm:p-5 space-y-4 transition-colors ${
                isCompleted
                  ? "border-emerald-500/35"
                  : isNext
                  ? "border-[#DFFF00]/40"
                  : "border-white/[0.08]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-bold text-white">
                      {session.label}
                    </h3>
                    {isCompleted && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-bold text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" />
                        Selesai
                      </span>
                    )}
                    {!isCompleted && isNext && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#DFFF00]/15 border border-[#DFFF00]/40 text-[11px] font-bold text-[#DFFF00]">
                        Berikutnya
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">
                    {session.exercises.length} gerakan terjadwal · ~
                    {estimateSessionDurationMinutes(session.exercises, plan.goal)} mnt
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleStartSession(session.exercises, session.label)}
                  disabled={session.exercises.length === 0}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed font-bold text-sm transition-colors min-h-[44px] ${
                    isCompleted
                      ? "bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200"
                      : "bg-[#DFFF00] hover:bg-[#EAFF4D] text-zinc-950"
                  }`}
                >
                  {isCompleted ? (
                    <>
                      <RotateCcw className="w-4 h-4" />
                      Ulangi sesi
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      Mulai sesi
                    </>
                  )}
                </button>
              </div>

              {session.exercises.length === 0 ? (
                <p className="text-xs text-zinc-500">Tidak ada gerakan pada sesi ini.</p>
              ) : (
                <ul className="divide-y divide-zinc-800/80">
                  {session.exercises.map((item, exIdx) => {
                    const detail = EXERCISE_BY_ID.get(item.exerciseId);
                    const advice = evaluateExerciseProgression({
                      exerciseId: item.exerciseId,
                      repMin: item.repMin,
                      repMax: item.repMax,
                      isDeload: activeWeek.isDeload,
                      sessions: historyByExercise.get(item.exerciseId) ?? [],
                    });
                    const isTimed = EXERCISE_META[item.exerciseId]?.loadType === "time";
                    const unit = isTimed ? "detik" : "rep";

                    return (
                      <li
                        key={`${item.exerciseId}-${exIdx}`}
                        className="py-3 first:pt-0 last:pb-0 space-y-2"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            {detail && (
                              <button
                                type="button"
                                onClick={() => setTutorialExercise(detail)}
                                className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-black border border-zinc-800 hover:border-[#DFFF00]/60 transition-colors group/thumb"
                                title={`Tonton tutorial ${detail.name}`}
                                aria-label={`Tonton tutorial ${detail.name}`}
                              >
                                {detail.fullVideoImageUrl ? (
                                  <>
                                    <img
                                      src={detail.fullVideoImageUrl}
                                      alt={detail.name}
                                      className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform"
                                    />
                                    <span className="absolute inset-0 bg-black/35 group-hover/thumb:bg-black/15 flex items-center justify-center transition-colors">
                                      <Play className="w-3.5 h-3.5 text-white fill-white" />
                                    </span>
                                  </>
                                ) : (
                                  <span className="w-full h-full flex items-center justify-center text-zinc-500">
                                    <Dumbbell className="w-4 h-4" />
                                  </span>
                                )}
                              </button>
                            )}
                            <div className="space-y-0.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => detail && setTutorialExercise(detail)}
                                className="text-left text-sm font-semibold text-white hover:text-[#DFFF00] transition-colors truncate block max-w-full"
                              >
                                {detail?.name ?? item.exerciseId}
                              </button>
                              {detail && (
                                <p className="text-xs text-zinc-400 truncate">
                                  {detail.equipmentLabel} ·{" "}
                                  {MUSCLE_LABEL_ID[detail.primaryMuscle as MuscleKey] ??
                                    detail.primaryMuscleName.replace(/\s*\([^)]*\)/g, "")}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs shrink-0 pl-[60px] sm:pl-0">
                            <span className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 font-semibold text-emerald-300">
                              {formatPlannedTarget(item.exerciseId, item.sets, item.repMin, item.repMax)}
                            </span>
                            {isTimed ? (
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200"
                                title="Pertahankan postur stabil sepanjang durasi target"
                              >
                                <Activity className="w-3.5 h-3.5 text-[#DFFF00]" />
                                Tahan stabil
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200"
                                title={`Sisakan sekitar ${item.targetRIR} repetisi cadangan sebelum gagal`}
                              >
                                <Activity className="w-3.5 h-3.5 text-[#DFFF00]" />
                                Sisa {item.targetRIR} rep
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-300">
                              <Clock className="w-3.5 h-3.5 text-zinc-400" />
                              {item.restSeconds} dtk
                            </span>
                          </div>
                        </div>

                        {advice.hasHistory && (
                          <div className="rounded-lg bg-zinc-800/60 border border-zinc-700/70 px-2.5 py-1.5 text-xs text-zinc-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-semibold text-emerald-300">
                              Saran:{" "}
                              {advice.nextLoadKg > 0 ? `${advice.nextLoadKg} kg × ` : ""}
                              {advice.nextRepTarget} {unit}
                            </span>
                            <span className="text-zinc-400">{advice.reason}</span>
                          </div>
                        )}

                        {advice.formWarning && (
                          <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-2.5 py-1.5 text-xs text-amber-200 flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                            <span>{advice.formWarning}</span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
            );
          })}
        </div>
      )}
        </div>

        {/* Kolom Kanan (Sticky di Desktop): Volume Otot & Panduan Nutrisi */}
        <aside className="space-y-5 lg:sticky lg:top-6">
          {volumePanel}
          <NutritionNote goal={plan.goal} />
        </aside>
      </div>

      <TutorialModal
        exercise={tutorialExercise}
        onClose={() => setTutorialExercise(null)}
      />

      <ShareProgramModal
        open={shareModalMode !== null}
        mode={shareModalMode ?? "share"}
        plan={plan}
        onClose={() => setShareModalMode(null)}
        onImportPlan={handleImportSharedPlan}
      />
    </>
  );
};
