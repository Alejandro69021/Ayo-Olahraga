"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  Download,
  HardDrive,
  Menu,
  Minus,
  Play,
  Plus,
  ShieldCheck,
  WifiOff,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/icons/EquipmentIcons";
import { ExerciseAttributeValueEnum, MuscleIllustration } from "@/components/BodyAnatomyMap";
import { EXERCISES_DATABASE } from "@/data/exercises";
import { ALL_RULESETS } from "@/lib/pose/rules/config";
import { getActivePlan } from "@/lib/program/storage";
import type { ProgramPlan } from "@/lib/program/program-types";
import { getAllSessionsOffline } from "@/lib/offline-storage";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -32px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`reveal-block ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

const HERO_EXERCISES = [
  { id: "squat", short: "Squat", name: "Barbell Back Squat", muscle: "Paha Depan & Glutes", defaultWeight: 72, reps: 8, sets: 4 },
  { id: "bench", short: "Bench", name: "Dumbbell Bench Press", muscle: "Dada & Triceps", defaultWeight: 26, reps: 10, sets: 4 },
  { id: "rdl", short: "RDL", name: "Romanian Deadlift", muscle: "Hamstrings & Punggung", defaultWeight: 64, reps: 10, sets: 3 },
] as const;

const QUICK_MUSCLES = [
  { label: "Dada", value: ExerciseAttributeValueEnum.CHEST },
  { label: "Punggung", value: ExerciseAttributeValueEnum.BACK },
  { label: "Bahu", value: ExerciseAttributeValueEnum.SHOULDERS },
  { label: "Paha Depan", value: ExerciseAttributeValueEnum.QUADRICEPS },
  { label: "Perut", value: ExerciseAttributeValueEnum.ABDOMINALS },
] as const;

const PROGRAM_GOALS = ["Hipertrofi", "Kekuatan", "Fat Loss"] as const;
const PROGRAM_LEVELS = ["Pemula", "Menengah", "Lanjutan"] as const;

const SPLIT_PREVIEWS = [
  {
    split: "Full Body",
    days: "3 hari / minggu",
    sessions: [
      { day: "SEN", title: "Full Body A · Squat & Press", sets: "16 set", status: "SIAP" },
      { day: "RAB", title: "Full Body B · Hinge & Pull", sets: "15 set", status: "TERJADWAL" },
      { day: "JUM", title: "Full Body C · Unilateral & Core", sets: "14 set", status: "TERJADWAL" },
    ],
  },
  {
    split: "Upper / Lower",
    days: "4 hari / minggu",
    sessions: [
      { day: "SEN", title: "Upper A · Dada & Punggung", sets: "18 set", status: "SIAP" },
      { day: "SEL", title: "Lower A · Squat & Hamstrings", sets: "16 set", status: "TERJADWAL" },
      { day: "KAM", title: "Upper B · Bahu & Lengan", sets: "17 set", status: "TERJADWAL" },
      { day: "JUM", title: "Lower B · Deadlift & Glutes", sets: "16 set", status: "TERJADWAL" },
    ],
  },
  {
    split: "Push Pull Legs",
    days: "5 hari / minggu",
    sessions: [
      { day: "SEN", title: "Push · Dada, Bahu, Triceps", sets: "19 set", status: "SIAP" },
      { day: "SEL", title: "Pull · Punggung & Biceps", sets: "18 set", status: "TERJADWAL" },
      { day: "RAB", title: "Legs · Quads, Glutes, Betis", sets: "18 set", status: "TERJADWAL" },
      { day: "JUM", title: "Upper Power · Compound Berat", sets: "16 set", status: "TERJADWAL" },
    ],
  },
] as const;

const CATALOG_FILTERS = [
  { id: "all", label: "Semua" },
  { id: "barbell", label: "Barbell" },
  { id: "dumbbell", label: "Dumbbell" },
  { id: "bodyweight", label: "Bodyweight" },
  { id: "kettlebell", label: "Kettlebell" },
  { id: "plate", label: "Plate" },
  { id: "cable_machine", label: "Cable & Machine" },
] as const;

const FAQ_ITEMS = [
  {
    q: "Apakah video kamera AI Form Coach diunggah ke server?",
    a: "Tidak. Deteksi pose MediaPipe dijalankan 100% di browser perangkat kamu. Video tidak direkam dan tidak pernah keluar dari HP atau laptop.",
  },
  {
    q: "Bisa dipakai kalau di gym tidak ada sinyal?",
    a: "Bisa. LOKCIN dibangun sebagai PWA offline-first. Setelah dibuka sekali atau dipasang ke layar utama, tracker, jadwal 5 minggu, dan riwayat tetap berjalan tanpa internet.",
  },
  {
    q: "Apakah bisa membagikan jadwal latihan ke perangkat lain tanpa login?",
    a: "Bisa. Buka halaman Program lalu klik Bagikan untuk menyalin kode singkat atau tautan program, lalu tempel di perangkat baru lewat tombol Impor Kode.",
  },
  {
    q: "Seberapa lengkap katalog gerakan dan videonya?",
    a: `Tersedia ${EXERCISES_DATABASE.length} gerakan terkurasi yang dibagi rata ke 5 kategori alat yaitu Barbell, Dumbbell, Bodyweight, Kettlebell, dan Weight Plate, lengkap dengan panduan teknik serta video tutorial singkat.`,
  },
] as const;

export default function LandingPage() {
  const [activePlan, setActivePlan] = useState<ProgramPlan | null>(null);
  const [savedSessionCount, setSavedSessionCount] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Interactive hero workout widget state
  const [heroExIdx, setHeroExIdx] = useState(0);
  const [heroWeight, setHeroWeight] = useState<number>(HERO_EXERCISES[0].defaultWeight);
  const [heroSetDone, setHeroSetDone] = useState(2);
  const [heroElapsedSec, setHeroElapsedSec] = useState(42 * 60 + 18);
  const [heroRestSec, setHeroRestSec] = useState(0);

  // Interactive anatomy & catalog state
  const [previewMuscles, setPreviewMuscles] = useState<ExerciseAttributeValueEnum[]>([
    ExerciseAttributeValueEnum.CHEST,
    ExerciseAttributeValueEnum.SHOULDERS,
  ]);
  const [catalogFilter, setCatalogFilter] = useState<string>("all");

  // Interactive 5-week program preview state
  const [goalIdx, setGoalIdx] = useState(0);
  const [levelIdx, setLevelIdx] = useState(1);

  // FAQ state
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [plan, sessions] = await Promise.all([getActivePlan(), getAllSessionsOffline()]);
        if (!mounted) return;
        const validPlan = plan && Array.isArray(plan.weeks) && plan.weeks.length > 0 ? plan : null;
        setActivePlan(validPlan);
        setSavedSessionCount(sessions.length);
      } catch {
        // Ignore offline storage read errors on first visit
      }
    })();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      mounted = false;
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setHeroElapsedSec((prev) => prev + 1);
      setHeroRestSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleSelectHeroExercise = (idx: number) => {
    setHeroExIdx(idx);
    setHeroWeight(HERO_EXERCISES[idx].defaultWeight);
    setHeroSetDone(2);
    setHeroRestSec(0);
  };

  const handleLogHeroSet = () => {
    const maxSets = HERO_EXERCISES[heroExIdx].sets;
    setHeroSetDone((prev) => (prev >= maxSets ? 1 : prev + 1));
    setHeroRestSec(90);
  };

  const handleTogglePreviewMuscle = (muscle: ExerciseAttributeValueEnum) => {
    setPreviewMuscles((prev) =>
      prev.includes(muscle)
        ? prev.length > 1
          ? prev.filter((m) => m !== muscle)
          : prev
        : [...prev, muscle]
    );
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === "accepted") setInstallPrompt(null);
  };

  const matchingAnatomyCount = useMemo(() => {
    return EXERCISES_DATABASE.filter(
      (ex) =>
        previewMuscles.includes(ex.primaryMuscle) ||
        ex.secondaryMuscles.some((m) => previewMuscles.includes(m))
    ).length;
  }, [previewMuscles]);

  const filteredCatalog = useMemo(() => {
    const list =
      catalogFilter === "all"
        ? EXERCISES_DATABASE
        : EXERCISES_DATABASE.filter((ex) => ex.equipment === catalogFilter);
    return list.slice(0, 6);
  }, [catalogFilter]);

  const formatClock = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  };

  const heroEx = HERO_EXERCISES[heroExIdx];
  const currentSplit = SPLIT_PREVIEWS[levelIdx];
  const hasActiveProgram = Boolean(activePlan && activePlan.weeks.length > 0);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 selection:bg-[#DFFF00] selection:text-black overflow-x-clip">
      {/* 1. MINIMALIST ARCHITECTURAL NAVBAR (GymLife-inspired) */}
      <header className="sticky top-0 z-50 bg-[#09090B] border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#DFFF00] text-black flex items-center justify-center">
              <BrandLogo className="w-5 h-5" />
            </div>
            <span className="font-metric text-xl font-black tracking-tight uppercase text-white">
              LOKCIN
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400">
            <a href="#fitur" className="hover:text-white transition-colors">
              Fitur
            </a>
            <a href="#program" className="hover:text-white transition-colors">
              Program
            </a>
            <a href="#katalog" className="hover:text-white transition-colors">
              Katalog
            </a>
            <a href="#tampilan" className="hover:text-white transition-colors">
              Tampilan
            </a>
            <a href="#faq" className="hover:text-white transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full border border-white/[0.14] text-xs font-semibold text-zinc-200 hover:border-white/30 hover:text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install</span>
              </button>
            )}
            <Link
              href={hasActiveProgram ? "/program" : "/tracker"}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-5 h-9 rounded-full bg-[#DFFF00] hover:bg-[#EAFF4D] text-black text-xs sm:text-sm font-bold tracking-tight transition-colors whitespace-nowrap"
            >
              <span>{hasActiveProgram ? "Lanjut Program" : "Buka Aplikasi"}</span>
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-label="Menu navigasi"
              className="md:hidden w-9 h-9 rounded-full border border-white/[0.12] flex items-center justify-center text-zinc-300 hover:text-white"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-white/[0.08] bg-[#09090B] px-5 py-4 space-y-1">
            {[
              { href: "#fitur", label: "Fitur" },
              { href: "#program", label: "Program 5 Minggu" },
              { href: "#katalog", label: "Katalog 324 Gerakan" },
              { href: "#tampilan", label: "Tampilan Aplikasi" },
              { href: "#faq", label: "FAQ" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2.5 text-sm font-medium text-zinc-300 hover:text-[#DFFF00] border-b border-white/[0.05] last:border-b-0"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      <main>
        {/* 2. HERO SECTION — Editorial Typography + Live Interactive Session Panel */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-14 sm:pt-20 sm:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Editorial Copy */}
            <div className="lg:col-span-7 space-y-7 animate-hero-enter">
              <div className="flex items-center gap-2.5 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.12em] sm:tracking-[0.18em] text-zinc-500">
                <span className="w-6 h-px bg-[#DFFF00]" />
                <span>OFFLINE-FIRST WORKOUT TRACKER &amp; AI FORM COACH</span>
              </div>

              <h1 className="font-metric text-[42px] sm:text-7xl lg:text-[78px] font-black uppercase leading-[0.96] tracking-tight text-white">
                Latihan terukur.
                <br />
                Postur terjaga.
                <br />
                <span className="italic text-[#DFFF00]">Tanpa distraksi.</span>
              </h1>

              <p className="text-base sm:text-lg text-zinc-400 max-w-xl leading-relaxed">
                Catat beban dan repetisi dalam hitungan detik, susun program 5 minggu otomatis,
                dan koreksi teknik langsung lewat kamera HP — bekerja penuh tanpa sinyal dan tanpa login.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/tracker"
                  className="inline-flex items-center justify-center gap-2.5 px-6 sm:px-7 h-12 rounded-full bg-[#DFFF00] hover:bg-[#EAFF4D] text-black text-sm font-extrabold tracking-tight transition-colors"
                >
                  <span>{hasActiveProgram ? "Buka Tracker" : "Mulai Latihan"}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                {!hasActiveProgram && (
                  <Link
                    href="/program/new"
                    className="inline-flex items-center justify-center gap-2 px-6 h-12 rounded-full border border-white/[0.14] hover:border-white/30 text-sm font-semibold text-white transition-colors"
                  >
                    <span>Buat Program 5 Minggu</span>
                  </Link>
                )}
              </div>

              {/* Clean Numeric Strip */}
              <div className="pt-6 border-t border-white/[0.08] grid grid-cols-3 gap-3 sm:gap-6 max-w-lg">
                <div>
                  <div className="font-metric text-3xl sm:text-4xl font-black text-white tabular-nums">
                    {EXERCISES_DATABASE.length}
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mt-1">
                    Gerakan Terkurasi
                  </div>
                </div>
                <div>
                  <div className="font-metric text-3xl sm:text-4xl font-black text-white tabular-nums">
                    {ALL_RULESETS.length}
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mt-1">
                    RuleSet Kamera 2D
                  </div>
                </div>
                <div>
                  <div className="font-metric text-3xl sm:text-4xl font-black text-[#DFFF00] tabular-nums">
                    {savedSessionCount > 0 ? savedSessionCount : "100%"}
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mt-1">
                    {savedSessionCount > 0 ? "Sesi Tersimpan" : "Offline & Privat"}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Workout Surface (GymLife clean dark metric frame) */}
            <div className="lg:col-span-5 animate-panel-enter">
              <div className="rounded-3xl bg-[#111113] border border-white/[0.08] p-5 sm:p-6 space-y-5">
                {/* Top Status Row */}
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#DFFF00] animate-live-dot" />
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-400">
                      LIVE SESSION
                    </span>
                  </div>
                  <span className="font-mono text-sm font-bold text-white tabular-nums">
                    {formatClock(heroElapsedSec)}
                  </span>
                </div>

                {/* Quick Exercise Switcher */}
                <div className="grid grid-cols-3 gap-1.5 bg-[#09090B] p-1 rounded-xl border border-white/[0.06]">
                  {HERO_EXERCISES.map((ex, idx) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleSelectHeroExercise(idx)}
                      className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                        heroExIdx === idx
                          ? "bg-[#DFFF00] text-black"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {ex.short}
                    </button>
                  ))}
                </div>

                {/* Active Exercise Header */}
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#DFFF00]">
                    {heroEx.muscle}
                  </div>
                  <div className="font-metric text-2xl sm:text-3xl font-black uppercase text-white mt-0.5">
                    {heroEx.name}
                  </div>
                </div>

                {/* GymLife-style 3-Metric Row (SETS / REPS / WEIGHT) */}
                <div className="grid grid-cols-3 divide-x divide-white/[0.08] bg-[#09090B] border border-white/[0.08] rounded-2xl py-4 text-center">
                  <div className="px-2">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                      SETS
                    </div>
                    <div className="font-metric text-2xl sm:text-3xl font-black text-white tabular-nums mt-1">
                      {heroSetDone}/{heroEx.sets}
                    </div>
                  </div>
                  <div className="px-2">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                      REPS
                    </div>
                    <div className="font-metric text-2xl sm:text-3xl font-black text-white tabular-nums mt-1">
                      {heroEx.reps}
                    </div>
                  </div>
                  <div className="px-2">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                      BEBAN
                    </div>
                    <div className="font-metric text-2xl sm:text-3xl font-black text-[#DFFF00] tabular-nums mt-1">
                      {heroWeight}
                      <span className="text-xs font-mono text-zinc-400 ml-0.5">kg</span>
                    </div>
                  </div>
                </div>

                {/* Weight Adjuster + Log Set CTA */}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setHeroWeight((w) => Math.max(4, w - 2))}
                    aria-label="Kurangi beban 2 kg"
                    className="w-11 h-11 rounded-xl bg-[#09090B] border border-white/[0.1] hover:border-white/25 flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroWeight((w) => w + 2)}
                    aria-label="Tambah beban 2 kg"
                    className="w-11 h-11 rounded-xl bg-[#09090B] border border-white/[0.1] hover:border-white/25 flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleLogHeroSet}
                    className="flex-1 h-11 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] active:scale-[0.97] text-black font-metric font-black text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>{heroRestSec > 0 ? `ISTIRAHAT ${heroRestSec}s` : "SELESAIKAN SET"}</span>
                  </button>
                </div>

                {heroRestSec > 0 && (
                  <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-[#DFFF00] transition-all duration-1000 ease-linear"
                      style={{ width: `${(heroRestSec / 90) * 100}%` }}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 pt-1">
                  <span>Coba klik tombol di atas</span>
                  <Link href="/tracker" className="text-zinc-300 hover:text-[#DFFF00] transition-colors">
                    Buka sesi penuh →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. NUMBERED 3-COLUMN ARCHITECTURAL FEATURE GRID (01 / 02 / 03 — GymLife style) */}
        <section id="fitur" className="border-y border-white/[0.08]">
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
            <Reveal delay={0} className="px-6 sm:px-8 py-12 sm:py-16 space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                <span className="text-[#DFFF00]">01</span> / PROGRES &amp; TIMER
              </div>
              <h2 className="font-metric text-3xl sm:text-4xl font-black text-white leading-tight">
                Progres beban,
                <br />
                makin jelas.
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Catat set, beban, repetisi, dan timer istirahat otomatis dalam satu layar padat data.
                Volume latihan mingguan tersimpan rapi di perangkatmu.
              </p>
            </Reveal>

            <Reveal delay={90} className="px-6 sm:px-8 py-12 sm:py-16 space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                <span className="text-[#DFFF00]">02</span> / KATALOG GERAKAN
              </div>
              <h2 className="font-metric text-3xl sm:text-4xl font-black text-white leading-tight">
                {EXERCISES_DATABASE.length}+ gerakan.
                <br />
                <span className="italic text-[#DFFF00]">Video di bawah 1 menit.</span>
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Terkurasi seimbang di 5 kategori alat — Barbell, Dumbbell, Bodyweight, Kettlebell,
                dan Weight Plate — lengkap dengan panduan napas dan kesalahan umum.
              </p>
            </Reveal>

            <Reveal delay={180} className="px-6 sm:px-8 py-12 sm:py-16 space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                <span className="text-[#DFFF00]">03</span> / AI FORM COACH
              </div>
              <h2 className="font-metric text-3xl sm:text-4xl font-black text-white leading-tight">
                Koreksi postur.
                <br />
                Langsung di kamera.
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Deteksi pose 2D MediaPipe membaca kedalaman squat, sudut punggung, dan hitungan rep
                secara lokal di browser tanpa mengirim video ke server mana pun.
              </p>
            </Reveal>
          </div>
        </section>

        {/* 4. SPLIT EDITORIAL SECTION — 5-Week Program Builder (GymLife "Your clients. Your workouts. One place.") */}
        <section id="program" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-start">
            <div className="lg:col-span-6 space-y-6">
              <div className="flex items-center gap-3 text-[11px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                <span className="w-6 h-px bg-zinc-600" />
                <span>UNTUK SEMUA LEVEL LATIHAN</span>
              </div>

              <h2 className="font-metric text-5xl sm:text-6xl lg:text-7xl font-black uppercase leading-[0.94] tracking-tight text-white">
                Jadwalmu.
                <br />
                Progresmu.
                <br />
                <span className="italic text-[#DFFF00]">Satu tempat.</span>
              </h2>

              <p className="text-sm sm:text-base text-zinc-400 max-w-md leading-relaxed">
                Susun siklus program 5 minggu otomatis menyesuaikan tujuan, jadwal hari, dan alat yang
                kamu punya — lengkap dengan progresi volume dan minggu deload.
              </p>

              {/* Interactive Goal & Level Switchers */}
              <div className="space-y-4 pt-2 max-w-md">
                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                    TUJUAN
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PROGRAM_GOALS.map((g, i) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGoalIdx(i)}
                        className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                          goalIdx === i
                            ? "bg-[#DFFF00] text-black border-[#DFFF00]"
                            : "bg-[#111113] text-zinc-400 border-white/[0.08] hover:text-white"
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                    LEVEL &amp; SPLIT
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PROGRAM_LEVELS.map((lv, i) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => setLevelIdx(i)}
                        className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                          levelIdx === i
                            ? "bg-white text-black border-white"
                            : "bg-[#111113] text-zinc-400 border-white/[0.08] hover:text-white"
                        }`}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right GymLife-style Active Roster / Schedule Panel */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#111113] border border-white/[0.08] overflow-hidden">
                <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-400">
                    JADWAL {currentSplit.split.toUpperCase()} · {PROGRAM_GOALS[goalIdx].toUpperCase()}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-[#DFFF00] tabular-nums">
                    {currentSplit.days}
                  </span>
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {currentSplit.sessions.map((s) => (
                    <div
                      key={s.day + s.title}
                      className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-white/[0.08] flex items-center justify-center font-mono text-xs font-bold text-white shrink-0">
                          {s.day}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{s.title}</div>
                          <div className="text-[11px] font-mono text-zinc-500 tabular-nums mt-0.5">
                            {s.sets} · Minggu 1–5
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider shrink-0 text-zinc-400">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            s.status === "SIAP" ? "bg-[#DFFF00]" : "bg-zinc-600"
                          }`}
                        />
                        {s.status}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="px-6 py-4 border-t border-white/[0.08] bg-[#0C0C0E] flex items-center justify-between gap-4">
                  <span className="text-xs text-zinc-400">
                    Otomatis hitung target volume &amp; deload minggu ke-5.
                  </span>
                  <Link
                    href="/program/new"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#DFFF00] hover:bg-[#EAFF4D] text-black text-xs font-bold transition-colors shrink-0"
                  >
                    <span>Susun Jadwal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. INTERACTIVE ANATOMY & CATALOG EXPLORER */}
        <section id="katalog" className="border-t border-white/[0.08]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Left: Real Interactive Body Anatomy Map */}
              <div className="lg:col-span-5 flex flex-col gap-5">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                    <span className="text-[#DFFF00]">04</span> / PETA ANATOMI OTOT
                  </div>
                  <h2 className="font-metric text-3xl sm:text-4xl font-black uppercase leading-none text-white mt-1.5">
                    Pilih otot di tubuh.
                  </h2>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_MUSCLES.map((m) => {
                    const active = previewMuscles.includes(m.value);
                    return (
                      <button
                        key={m.label}
                        type="button"
                        onClick={() => handleTogglePreviewMuscle(m.value)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                          active
                            ? "bg-[#DFFF00] text-black border-[#DFFF00]"
                            : "bg-[#111113] text-zinc-300 border-white/[0.08] hover:border-white/25"
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex-1 rounded-3xl bg-[#111113] border border-white/[0.08] p-5 flex flex-col justify-between">
                  <div className="my-auto py-1">
                    <MuscleIllustration
                      selectedMuscles={previewMuscles}
                      onToggleMuscle={handleTogglePreviewMuscle}
                    />
                  </div>
                  <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex items-center justify-between text-xs font-mono">
                    <span className="text-zinc-400">Otot terpilih</span>
                    <span className="text-[#DFFF00] font-bold tabular-nums">
                      {matchingAnatomyCount} gerakan cocok
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Clean Hairline Exercise Catalog Table */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                      <span className="text-[#DFFF00]">05</span> / PRATINJAU KATALOG
                    </div>
                    <h3 className="font-metric text-3xl sm:text-4xl font-black uppercase leading-none text-white mt-1.5">
                      {EXERCISES_DATABASE.length} gerakan · 5 kategori alat.
                    </h3>
                  </div>
                  <Link
                    href="/tracker"
                    className="text-xs font-mono uppercase tracking-wider text-[#DFFF00] hover:underline shrink-0"
                  >
                    Lihat semua di Tracker →
                  </Link>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CATALOG_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCatalogFilter(f.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        catalogFilter === f.id
                          ? "bg-white text-black border-white"
                          : "bg-transparent text-zinc-400 border-white/[0.1] hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 rounded-3xl bg-[#111113] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden flex flex-col justify-between">
                  {filteredCatalog.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex-1 px-5 py-4 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-bold text-white truncate">
                          {ex.name.replace(/\s*\([^)]*\)/g, "")}
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5 flex items-center gap-2">
                          <span>{ex.primaryMuscleName.replace(/\s*\([^)]*\)/g, "")}</span>
                          <span>·</span>
                          <span className="font-mono uppercase text-[11px] text-zinc-400">
                            {ex.equipmentLabel}
                          </span>
                        </div>
                      </div>
                      <Link
                        href="/tracker"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/[0.1] hover:border-[#DFFF00] text-[11px] font-mono text-zinc-300 hover:text-[#DFFF00] transition-colors shrink-0"
                      >
                        <Play className="w-3 h-3" />
                        <span>Video &lt;1m</span>
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. 4-SCREEN APP STRIP (GymLife-style horizontal 4-device showcase) */}
        <section id="tampilan" className="border-t border-white/[0.08] py-20 sm:py-24">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2 className="font-metric text-4xl sm:text-6xl font-black uppercase leading-[0.95] text-white">
                Satu aplikasi.
                <br />
                <span className="italic text-[#DFFF00]">Empat alat inti.</span>
              </h2>
              <p className="text-sm text-zinc-400 max-w-sm leading-relaxed">
                Dirancang untuk dipakai satu tangan di tengah sesi latihan — kontras tinggi,
                angka tabular stabil, dan cepat dibuka bahkan tanpa koneksi.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Screen 1 */}
              <div className="space-y-3">
                <div className="rounded-[28px] bg-[#111113] border border-white/[0.1] p-5 h-72 flex flex-col justify-between screen-card-lift">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span>SET AKTIF</span>
                    <span className="text-[#DFFF00] tabular-nums">01:28</span>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-mono text-zinc-400">BARBELL BENCH PRESS</div>
                    <div className="font-metric text-4xl font-black text-white tabular-nums">
                      70 <span className="text-base text-[#DFFF00]">KG × 8</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 pt-2">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className={`h-1.5 rounded-full ${n <= 3 ? "bg-[#DFFF00]" : "bg-zinc-800"}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="py-2.5 rounded-xl bg-[#DFFF00] text-black text-center font-metric font-black text-xs uppercase tracking-wider">
                    SET 3 SELESAI
                  </div>
                </div>
                <div className="text-center text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                  TRACKER SET
                </div>
              </div>

              {/* Screen 2 */}
              <div className="space-y-3">
                <div className="rounded-[28px] bg-[#111113] border border-white/[0.1] p-5 h-72 flex flex-col justify-between screen-card-lift">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span>PROGRAM 5 MINGGU</span>
                    <span className="text-white tabular-nums">M2 / 5</span>
                  </div>
                  <div className="space-y-2.5">
                    {[
                      { label: "Dada", pct: "84%" },
                      { label: "Punggung", pct: "76%" },
                      { label: "Kaki", pct: "92%" },
                      { label: "Bahu", pct: "68%" },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono">
                          <span className="text-zinc-300">{row.label}</span>
                          <span className="text-zinc-500 tabular-nums">{row.pct}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-[#DFFF00]" style={{ width: row.pct }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500">Volume mingguan terukur</div>
                </div>
                <div className="text-center text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                  VOLUME &amp; JADWAL
                </div>
              </div>

              {/* Screen 3 */}
              <div className="space-y-3">
                <div className="rounded-[28px] bg-[#111113] border border-white/[0.1] p-5 h-72 flex flex-col justify-between screen-card-lift">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span>ALAT &amp; NUTRISI</span>
                    <span className="text-[#DFFF00]">TDEE</span>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="text-[10px] font-mono text-zinc-500">TARGET HARIAN</div>
                      <div className="font-metric text-4xl font-black text-white tabular-nums">
                        2.480 <span className="text-xs font-mono text-zinc-400">kkal</span>
                      </div>
                    </div>
                    <div className="h-2.5 rounded-full overflow-hidden flex gap-0.5">
                      <div className="bg-[#DFFF00] w-[30%]" />
                      <div className="bg-white w-[45%]" />
                      <div className="bg-zinc-600 w-[25%]" />
                    </div>
                    <div className="grid grid-cols-3 text-[10px] font-mono text-zinc-400 tabular-nums">
                      <span>P 186g</span>
                      <span className="text-center">K 279g</span>
                      <span className="text-right">L 69g</span>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500">BMI + Makanan Lokal ID</div>
                </div>
                <div className="text-center text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                  ALAT &amp; DATA
                </div>
              </div>

              {/* Screen 4 */}
              <div className="space-y-3">
                <div className="rounded-[28px] bg-[#111113] border border-white/[0.1] p-5 h-72 flex flex-col justify-between screen-card-lift">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span className="inline-flex items-center gap-1.5 text-white">
                      <Camera className="w-3 h-3 text-[#DFFF00]" />
                      POSE 2D
                    </span>
                    <span className="text-[#DFFF00] tabular-nums">94% FORM</span>
                  </div>
                  <div className="space-y-2 border border-white/[0.08] rounded-2xl p-3.5 bg-[#09090B]">
                    <div className="text-[10px] font-mono text-zinc-500">UMPAN BALIK LANGSUNG</div>
                    <div className="text-sm font-bold text-white">Kedalaman squat sejajar.</div>
                    <div className="text-xs text-zinc-400">
                      Punggung netral · Rep ke-6 terhitung otomatis.
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500">Diproses lokal di browser</div>
                </div>
                <div className="text-center text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                  AI FORM COACH
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. 3-PILLAR TRUST STRIP (Offline / Privacy / Backup — Zero Fake Testimonials) */}
        <section className="border-t border-white/[0.08]">
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
            <Reveal delay={0} className="px-6 sm:px-8 py-12 space-y-3">
              <WifiOff className="w-5 h-5 text-[#DFFF00]" />
              <h3 className="text-base font-bold text-white">100% Offline-First PWA</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Tetap responsif di ruang bawah tanah gym tanpa sinyal. Pasang langsung ke layar utama HP.
              </p>
            </Reveal>
            <Reveal delay={90} className="px-6 sm:px-8 py-12 space-y-3">
              <ShieldCheck className="w-5 h-5 text-[#DFFF00]" />
              <h3 className="text-base font-bold text-white">Privasi Kamera Lokal</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Analisis postur 2D berjalan di perangkatmu sendiri. Tidak ada video yang diunggah ke cloud.
              </p>
            </Reveal>
            <Reveal delay={180} className="px-6 sm:px-8 py-12 space-y-3">
              <HardDrive className="w-5 h-5 text-[#DFFF00]" />
              <h3 className="text-base font-bold text-white">Data Milikmu Sepenuhnya</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Tanpa akun wajib. Seluruh riwayat sesi dan jadwal 5 minggu tersimpan lokal di perangkatmu serta bisa dibagikan lewat kode singkat.
              </p>
            </Reveal>
          </div>
        </section>

        {/* 8. MINIMALIST FAQ */}
        <section id="faq" className="border-t border-white/[0.08] py-20 sm:py-24">
          <Reveal className="max-w-4xl mx-auto px-5 sm:px-8 space-y-8">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                <span className="text-[#DFFF00]">06</span> / PERTANYAAN UMUM
              </div>
              <h2 className="font-metric text-4xl sm:text-5xl font-black uppercase text-white mt-2">
                Yang sering ditanyakan.
              </h2>
            </div>

            <div className="border-t border-white/[0.08] divide-y divide-white/[0.08]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left"
                    >
                      <span className="text-sm sm:text-base font-bold text-white">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-300 ${
                          isOpen ? "rotate-180 text-[#DFFF00]" : ""
                        }`}
                      />
                    </button>
                    <div
                      className={`grid transition-all duration-300 ease-out ${
                        isOpen ? "grid-rows-[1fr] opacity-100 mt-3" : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="text-sm text-zinc-400 leading-relaxed pr-8">{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </section>
      </main>

      {/* 9. ARCHITECTURAL FOOTER (GymLife-inspired 3-column layout) */}
      <footer className="border-t border-white/[0.08] bg-[#09090B]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#DFFF00] text-black flex items-center justify-center">
                <BrandLogo className="w-5 h-5" />
              </div>
              <span className="font-metric text-xl font-black uppercase text-white">LOKCIN</span>
            </div>
            <p className="text-sm text-zinc-400 max-w-sm leading-relaxed">
              Aplikasi tracker latihan offline-first, katalog 324 gerakan, dan
              koreksi postur kamera 2D untuk latihan yang terukur.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/[0.12] text-[11px] font-mono text-zinc-400">
              <span>ID</span>
              <span>·</span>
              <span>OFFLINE-FIRST PWA</span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
              PRODUK
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-300">
              <li>
                <Link href="/tracker" className="hover:text-[#DFFF00] transition-colors">
                  Workout Tracker
                </Link>
              </li>
              {hasActiveProgram && (
                <li>
                  <Link href="/program" className="hover:text-[#DFFF00] transition-colors">
                    Jadwal Program Aktif
                  </Link>
                </li>
              )}
              <li>
                <Link href="/program/new" className="hover:text-[#DFFF00] transition-colors">
                  Buat Jadwal Baru
                </Link>
              </li>
              <li>
                <Link href="/demo" className="hover:text-[#DFFF00] transition-colors">
                  Mode Demo
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
              NAVIGASI
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-300">
              <li>
                <a href="#fitur" className="hover:text-[#DFFF00] transition-colors">
                  Fitur Utama
                </a>
              </li>
              <li>
                <a href="#katalog" className="hover:text-[#DFFF00] transition-colors">
                  Katalog 324 Gerakan
                </a>
              </li>
              <li>
                <a href="#tampilan" className="hover:text-[#DFFF00] transition-colors">
                  Tampilan Aplikasi
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#DFFF00] transition-colors">
                  Pertanyaan Umum
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/[0.08]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            <span>&copy; 2026 LOKCIN · INDUSTRIAL FITNESS ENGINE</span>
            <span>OFFLINE-FIRST · TANPA LOGIN</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
