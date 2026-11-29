"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  HardDrive,
  Menu,
  Minus,
  Play,
  Plus,
  Sparkles,
  Timer,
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
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-500 ease-out ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
      } ${className}`}
    >
      {children}
    </div>
  );
}

const HERO_PHONE_EXERCISES = [
  { id: "squat", short: "Squat", name: "Barbell Back Squat", muscle: "Paha Depan & Glutes", defaultWeight: 70, reps: 8, rir: "RIR 2" },
  { id: "bench", short: "Bench", name: "Dumbbell Bench Press", muscle: "Dada & Triceps", defaultWeight: 24, reps: 10, rir: "RIR 2" },
  { id: "rdl", short: "RDL", name: "Romanian Deadlift", muscle: "Hamstrings & Punggung", defaultWeight: 60, reps: 10, rir: "RIR 2" },
] as const;

const QUICK_MUSCLES = [
  { label: "Dada", value: ExerciseAttributeValueEnum.CHEST },
  { label: "Punggung", value: ExerciseAttributeValueEnum.BACK },
  { label: "Bahu", value: ExerciseAttributeValueEnum.SHOULDERS },
  { label: "Paha Depan", value: ExerciseAttributeValueEnum.QUADRICEPS },
  { label: "Perut", value: ExerciseAttributeValueEnum.ABDOMINALS },
] as const;

const MARQUEE_ITEMS = [
  `${EXERCISES_DATABASE.length} Gerakan Terkurasi`,
  `${ALL_RULESETS.length} RuleSet Kamera 2D`,
  "Program 30 Hari Otomatis",
  "Offline-First PWA",
  "Tanpa Login",
  "Peta Otot Interaktif",
  "Backup & Restore JSON",
  "Rest Timer Otomatis",
];

const PROGRAM_GOALS = ["Hipertrofi", "Kekuatan", "Fat Loss"] as const;
const PROGRAM_LEVELS = ["Pemula", "Menengah", "Lanjutan"] as const;
const PROGRAM_EQUIP = ["Full Gym", "Dumbbell", "Bodyweight"] as const;

const CATALOG_FILTERS = [
  { id: "all", label: "Semua" },
  { id: "barbell", label: "Barbell" },
  { id: "dumbbell", label: "Dumbbell" },
  { id: "bodyweight", label: "Bodyweight" },
] as const;

const FAQ_ITEMS = [
  {
    q: "Apakah video kamera diunggah ke server?",
    a: "Tidak. Deteksi pose MediaPipe dijalankan langsung di browser perangkat kamu. Video tidak direkam dan tidak pernah keluar dari HP atau laptop.",
  },
  {
    q: "Bisa dipakai kalau di gym tidak ada sinyal?",
    a: "Bisa. Ayo-Olahraga dibuat sebagai PWA offline-first. Setelah dibuka sekali atau dipasang ke layar utama, tracker, jadwal, dan riwayat tetap jalan tanpa internet.",
  },
  {
    q: "Bagaimana cara pindah HP tanpa login akun?",
    a: "Buka halaman Tracker, masuk ke menu Alat & Data, lalu pilih tab Riwayat & Backup. Unduh file JSON cadanganmu dan impor di perangkat baru.",
  },
  {
    q: "Apakah semua gerakan punya koreksi postur penuh?",
    a: "Tidak semua gerakan cocok dibaca dari satu kamera 2D. Karena itu 46 gerakan dibagi jujur ke Tier A (analisis penuh tampak samping), Tier B (tampak depan), dan Tier C (penghitung rep).",
  },
] as const;

export default function LandingPage() {
  const [activePlan, setActivePlan] = useState<ProgramPlan | null>(null);
  const [savedSessionCount, setSavedSessionCount] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Hero interactive phone state
  const [heroExIdx, setHeroExIdx] = useState(0);
  const [heroWeight, setHeroWeight] = useState<number>(HERO_PHONE_EXERCISES[0].defaultWeight);
  const [heroSetNum, setHeroSetNum] = useState(2);
  const [heroElapsedSec, setHeroElapsedSec] = useState(18 * 60 + 24);
  const [heroRestSec, setHeroRestSec] = useState(0);
  const [justLoggedSet, setJustLoggedSet] = useState(false);
  const [heroCameraPreview, setHeroCameraPreview] = useState(false);
  const [activeScreenIdx, setActiveScreenIdx] = useState(1);

  // Bento #01 real BodyAnatomyMap state
  const [previewMuscles, setPreviewMuscles] = useState<ExerciseAttributeValueEnum[]>([
    ExerciseAttributeValueEnum.CHEST,
    ExerciseAttributeValueEnum.SHOULDERS,
  ]);

  // Bento #02 program generator preview state
  const [goalIdx, setGoalIdx] = useState(0);
  const [levelIdx, setLevelIdx] = useState(1);
  const [equipIdx, setEquipIdx] = useState(0);

  // Bento #03 live EXERCISES_DATABASE catalog preview state
  const [catalogFilter, setCatalogFilter] = useState<(typeof CATALOG_FILTERS)[number]["id"]>("all");
  const [checkedCatalogIds, setCheckedCatalogIds] = useState<string[]>([EXERCISES_DATABASE[0]?.id ?? ""]);

  // FAQ accordion
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("exercises")) {
        window.location.replace(`/tracker${window.location.search}`);
        return;
      }
    }

    let mounted = true;
    getActivePlan()
      .then((plan) => {
        if (mounted && plan) setActivePlan(plan);
      })
      .catch(() => {});

    getAllSessionsOffline()
      .then((sessions) => {
        if (mounted) setSavedSessionCount(sessions.length);
      })
      .catch(() => {});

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
      setHeroElapsedSec((s) => s + 1);
      setHeroRestSec((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleSelectHeroEx = (idx: number) => {
    setHeroExIdx(idx);
    setHeroWeight(HERO_PHONE_EXERCISES[idx].defaultWeight);
    setHeroSetNum(2);
    setHeroRestSec(0);
  };

  const handleHeroDoneSet = () => {
    setHeroSetNum((prev) => (prev >= 4 ? 1 : prev + 1));
    setHeroRestSec(60);
    setJustLoggedSet(true);
    window.setTimeout(() => setJustLoggedSet(false), 1400);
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

  const handleToggleCatalogItem = (id: string) => {
    setCheckedCatalogIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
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
    return list.slice(0, 4);
  }, [catalogFilter]);

  const formatClock = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  };

  const heroEx = HERO_PHONE_EXERCISES[heroExIdx];
  const recommendedDays = levelIdx === 0 ? "3 hari/minggu" : levelIdx === 1 ? "4 hari/minggu" : "5 hari/minggu";
  const recommendedSplitName =
    levelIdx === 0 ? "Full Body" : levelIdx === 1 ? "Upper / Lower" : "Push Pull Legs";

  return (
    <div className="min-h-screen bg-[#080808] text-zinc-100 selection:bg-[#DFFF00] selection:text-black overflow-x-clip">
      {/* 1. FIXED FULL-WIDTH GLASSY NAVBAR */}
      <header className={`landing-navbar ${isScrolled || isMobileMenuOpen ? "is-scrolled" : ""}`}>
        <div className="landing-navbar-inner">
          <Link href="/" className="flex items-center gap-2.5 group justify-self-start">
            <div className="w-9 h-9 rounded-xl bg-[#DFFF00] text-black flex items-center justify-center">
              <BrandLogo className="w-5 h-5 stroke-[2.8]" />
            </div>
            <span className="font-metric text-xl font-black tracking-tight uppercase text-white group-hover:text-[#DFFF00] transition-colors">
              AYO-OLAHRAGA
            </span>
          </Link>

          <nav className="hidden md:flex items-center justify-center gap-7 text-sm font-medium text-zinc-400 justify-self-center">
            <a href="#fitur" className="hover:text-white transition-colors">
              Fitur
            </a>
            <a href="#tampilan" className="hover:text-white transition-colors">
              Tampilan
            </a>
            <a href="#faq" className="hover:text-white transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 justify-self-end">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 h-10 rounded-full border border-zinc-800 bg-zinc-900 hover:border-zinc-700 text-xs font-semibold text-zinc-200 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#DFFF00]" />
                <span>Pasang PWA</span>
              </button>
            )}
            {activePlan && (
              <Link
                href="/program"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 h-10 rounded-full border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-semibold text-emerald-300 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Jadwal Aktif</span>
              </Link>
            )}
            <Link
              href="/tracker"
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 h-10 rounded-full bg-[#DFFF00] hover:bg-[#e8ff4d] text-black font-metric font-black uppercase text-xs sm:text-sm tracking-wide transition-colors"
            >
              <span>Buka Tracker</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-label={isMobileMenuOpen ? "Tutup menu" : "Buka menu"}
              className="md:hidden w-11 h-11 rounded-xl border border-zinc-800 bg-zinc-900 flex items-center justify-center text-zinc-200"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-zinc-900 bg-[#0A0A0A] px-4 py-4 space-y-2">
            {[
              { href: "#fitur", label: "Fitur" },
              { href: "#tampilan", label: "Tampilan" },
              { href: "#faq", label: "FAQ" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-zinc-200 hover:bg-zinc-900"
              >
                <span>{item.label}</span>
                <ArrowRight className="w-4 h-4 text-zinc-500" />
              </a>
            ))}
            <div className="pt-2 grid grid-cols-2 gap-2">
              <Link
                href="/program/new"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 h-11 rounded-xl border border-zinc-800 bg-zinc-900 text-xs font-metric font-bold uppercase text-white"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#DFFF00]" />
                <span>Buat Program</span>
              </Link>
              <Link
                href={activePlan ? "/program" : "/tracker"}
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 h-11 rounded-xl bg-[#DFFF00] text-black text-xs font-metric font-black uppercase"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{activePlan ? "Jadwal Aktif" : "Mulai Latihan"}</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="pt-[72px]">
        {/* 2. HERO SECTION WITH REAL INTERACTIVE PHONE FRAME */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Hero Left */}
            <div className="lg:col-span-6 space-y-6">
              <div className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500">
                OFFLINE PWA · TRACKER &amp; FORM COACH 2D
              </div>

              <h1 className="font-metric text-5xl sm:text-7xl lg:text-[82px] font-black uppercase leading-[0.93] tracking-tight text-white">
                CATAT SET.
                <br />
                <span className="text-[#DFFF00] italic pr-2">JAGA POSTUR.</span>
              </h1>

              <p className="text-base text-zinc-400 leading-relaxed max-w-lg">
                Pelacak beban, jadwal latihan 30 hari, dan koreksi postur kamera HP dalam satu web app.
                Langsung pakai tanpa bikin akun dan tetap jalan saat sinyal di gym hilang.
              </p>

              {/* Real Fullstack Local Context Pill (IndexedDB) */}
              {(activePlan || savedSessionCount > 0) && (
                <div className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs text-zinc-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>
                    {savedSessionCount > 0 ? `${savedSessionCount} sesi tersimpan di perangkat` : "Program aktif siap dipakai"}
                  </span>
                  {activePlan && (
                    <Link
                      href="/program"
                      className="font-mono font-bold text-[#DFFF00] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Lanjutkan {activePlan.name}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/tracker"
                  className="inline-flex items-center justify-center gap-2 px-6 h-12 rounded-2xl bg-[#DFFF00] hover:bg-[#e8ff4d] text-black font-metric font-black uppercase text-base tracking-wide transition-colors"
                >
                  <span>Mulai Latihan</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.8]" />
                </Link>
                <Link
                  href="/program/new"
                  className="inline-flex items-center justify-center gap-2 px-5 h-12 rounded-2xl border border-zinc-800 bg-[#111214] hover:border-zinc-700 text-white font-metric font-bold uppercase text-sm tracking-wide transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#DFFF00]" />
                  <span>Susun Program 30 Hari</span>
                </Link>
              </div>

              <div className="pt-5 border-t border-zinc-900 grid grid-cols-3 gap-4 max-w-md">
                <div>
                  <div className="font-metric text-3xl font-black text-white leading-none">
                    {EXERCISES_DATABASE.length}
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mt-1.5">
                    Gerakan
                  </div>
                </div>
                <div>
                  <div className="font-metric text-3xl font-black text-[#DFFF00] leading-none">
                    {ALL_RULESETS.length}
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mt-1.5">
                    RuleSet 2D
                  </div>
                </div>
                <div>
                  <div className="font-metric text-3xl font-black text-white leading-none">100%</div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mt-1.5">
                    Offline Lokal
                  </div>
                </div>
              </div>
            </div>

            {/* Hero Right: Realistic Interactive Phone Mockup */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end">
              <div className="w-full max-w-[360px] rounded-[40px] border-[6px] border-zinc-800 bg-[#0B0C0F] p-4 shadow-[0_28px_80px_rgba(0,0,0,0.75)]">
                {/* Phone Notch & Status */}
                <div className="flex items-center justify-between px-2 pb-3 text-[10px] font-mono text-zinc-500">
                  <span>{formatClock(heroElapsedSec)}</span>
                  <div className="w-20 h-4 rounded-full bg-black border border-zinc-900" />
                  <span className="text-emerald-400">PWA</span>
                </div>

                {/* Inner Screen */}
                <div className="rounded-[28px] bg-[#111216] border border-white/[0.06] p-4 space-y-4">
                  {/* Top Bar */}
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                        SESI AKTIF · {heroEx.rir}
                      </div>
                      <div className="font-metric text-xl font-black uppercase text-white leading-tight mt-0.5">
                        {heroEx.name}
                      </div>
                      <div className="text-[11px] text-zinc-400">{heroEx.muscle}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHeroCameraPreview((v) => !v)}
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                        heroCameraPreview
                          ? "bg-[#DFFF00] border-[#DFFF00] text-black"
                          : "bg-zinc-900 border-zinc-800 hover:border-[#DFFF00]/60 text-[#DFFF00]"
                      }`}
                      title="Pratinjau Form Coach 2D"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>

                  {heroCameraPreview && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-[11px] font-mono text-emerald-300">
                      <span>FORM 2D · PARALEL OK</span>
                      <span className="font-bold text-[#DFFF00]">92°</span>
                    </div>
                  )}

                  {/* Quick Exercise Tabs */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {HERO_PHONE_EXERCISES.map((ex, idx) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleSelectHeroEx(idx)}
                        className={`h-8 rounded-xl text-[11px] font-metric font-bold uppercase tracking-wide transition-colors ${
                          idx === heroExIdx
                            ? "bg-[#DFFF00] text-black"
                            : "bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
                        }`}
                      >
                        {ex.short}
                      </button>
                    ))}
                  </div>

                  {/* Live Set & Weight Controls */}
                  <div className="grid grid-cols-3 gap-2 text-center pt-1">
                    <div className="p-2.5 rounded-2xl bg-[#0A0B0D] border border-zinc-800/80">
                      <div className="text-[10px] font-mono text-zinc-500">SET</div>
                      <div className="font-metric text-2xl font-black text-white mt-0.5">
                        {heroSetNum}
                        <span className="text-zinc-600 text-sm">/4</span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-2xl bg-[#0A0B0D] border border-zinc-800/80">
                      <div className="text-[10px] font-mono text-zinc-500">REPS</div>
                      <div className="font-metric text-2xl font-black text-white mt-0.5">{heroEx.reps}</div>
                    </div>
                    <div className="p-2.5 rounded-2xl bg-[#0A0B0D] border border-zinc-800/80">
                      <div className="text-[10px] font-mono text-zinc-500">BEBAN</div>
                      <div className="font-metric text-2xl font-black text-[#DFFF00] mt-0.5">
                        {heroWeight}
                        <span className="text-[11px] ml-0.5">KG</span>
                      </div>
                    </div>
                  </div>

                  {/* Real Weight Stepper */}
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-[#0A0B0D] border border-zinc-800/80">
                    <button
                      type="button"
                      onClick={() => setHeroWeight((w) => Math.max(0, w - 2.5))}
                      aria-label="Kurangi beban 2.5 kg"
                      className="w-9 h-9 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="text-[11px] font-mono text-zinc-400">ATUR BEBAN (±2,5 KG)</span>
                    <button
                      type="button"
                      onClick={() => setHeroWeight((w) => w + 2.5)}
                      aria-label="Tambah beban 2.5 kg"
                      className="w-9 h-9 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Interactive Tactile DONE Circle/Pill */}
                  <div className="pt-1 flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={handleHeroDoneSet}
                      className={`w-28 h-28 rounded-full font-metric font-black uppercase tracking-wider text-lg flex flex-col items-center justify-center transition-all active:scale-95 ${
                        justLoggedSet
                          ? "bg-emerald-400 text-black scale-105"
                          : "bg-[#DFFF00] hover:bg-[#e8ff4d] text-black"
                      }`}
                    >
                      {justLoggedSet ? (
                        <>
                          <CheckCircle2 className="w-6 h-6 stroke-[2.8]" />
                          <span className="text-xs mt-0.5">TERCATAT</span>
                        </>
                      ) : (
                        <>
                          <span>DONE</span>
                          <span className="text-[10px] font-mono font-bold text-black/70">
                            SET {heroSetNum}
                          </span>
                        </>
                      )}
                    </button>

                    {/* Live Rest Bar */}
                    <div className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#0A0B0D] border border-zinc-800/80 text-[11px] font-mono">
                      <span className="inline-flex items-center gap-1.5 text-zinc-400">
                        <Timer className="w-3.5 h-3.5 text-[#DFFF00]" />
                        <span>{heroRestSec > 0 ? "ISTIRAHAT OTOT" : "REST TIMER SIAP"}</span>
                      </span>
                      <span className="font-bold text-white tabular-nums">
                        {heroRestSec > 0 ? `00:${String(heroRestSec).padStart(2, "0")}` : "01:00"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. SMOOTH MARQUEE STRIP */}
        <section
          aria-label="Ringkasan fitur"
          className="border-y border-zinc-900 bg-[#0B0C0E] py-3.5 overflow-hidden select-none"
        >
          <div className="animate-marquee flex items-center gap-8">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <div key={idx} className="flex items-center gap-8 shrink-0">
                <span className="font-metric text-sm sm:text-base font-bold uppercase tracking-wider text-zinc-300">
                  {item}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#DFFF00]" />
              </div>
            ))}
          </div>
        </section>

        {/* 4. REAL-PRODUCT BENTO GRID (#fitur) */}
        <section id="fitur" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <Reveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end mb-10 sm:mb-14">
              <div className="lg:col-span-7 space-y-3">
                <div className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500">
                  APA YANG ADA DI DALAM
                </div>
                <h2 className="font-metric text-4xl sm:text-5xl font-black uppercase leading-[0.96] text-white">
                  Fokus ke latihan,
                  <br />
                  <span className="text-[#DFFF00] italic">bukan ngurus aplikasi.</span>
                </h2>
              </div>
              <p className="lg:col-span-5 text-sm sm:text-base text-zinc-400 leading-relaxed">
                Coba langsung komponen asli Ayo-Olahraga di bawah ini—dari peta anatomi otot sampai daftar
                gerakan dan simulator jadwal 30 hari.
              </p>
            </div>
          </Reveal>

          {/* Row 1: 7 + 5 (Real BodyAnatomyMap + Solid Volt Generator) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-5">
            {/* 01 / REAL INTERACTIVE BODY ANATOMY MAP */}
            <Reveal className="lg:col-span-7">
              <div className="h-full rounded-[24px] border border-white/[0.08] hover:border-zinc-700 bg-[#101114] p-6 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center transition-all duration-300 ease-out hover:-translate-y-1.5">
                <div className="md:col-span-6 space-y-4">
                  <div className="text-[11px] font-mono uppercase tracking-widest text-zinc-500">
                    01 / PETA OTOT INTERAKTIF
                  </div>
                  <h3 className="font-metric text-2xl sm:text-3xl font-black uppercase text-white leading-tight">
                    Klik otot langsung di tubuh.
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                    Sentuh bagian tubuh di samping atau tombol di bawah untuk menyaring katalog gerakan secara
                    instan.
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_MUSCLES.map((m) => {
                      const active = previewMuscles.includes(m.value);
                      return (
                        <button
                          key={m.label}
                          type="button"
                          onClick={() => handleTogglePreviewMuscle(m.value)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                            active
                              ? "bg-[#DFFF00] text-black border-[#DFFF00]"
                              : "bg-[#0A0B0D] text-zinc-300 border-zinc-800 hover:border-zinc-700"
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#DFFF00]/10 border border-[#DFFF00]/30 text-xs font-mono font-bold text-[#DFFF00]">
                    <span>{matchingAnatomyCount} GERAKAN COCOK UNTUK OTOT TERPILIH</span>
                  </div>
                </div>

                {/* Real SVG Anatomy Component */}
                <div className="md:col-span-6 rounded-2xl bg-[#090A0D] border border-zinc-800/80 p-3">
                  <MuscleIllustration
                    selectedMuscles={previewMuscles}
                    onToggleMuscle={handleTogglePreviewMuscle}
                  />
                </div>
              </div>
            </Reveal>

            {/* 02 / SIGNATURE SOLID VOLT PROGRAM GENERATOR */}
            <Reveal delay={60} className="lg:col-span-5">
              <div className="h-full rounded-[24px] bg-[#DFFF00] text-black p-6 sm:p-7 flex flex-col justify-between gap-5 transition-transform duration-300 ease-out hover:-translate-y-1.5">
                <div>
                  <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-black/60 mb-2">
                    02 / PROGRAM 30 HARI
                  </div>
                  <h3 className="font-metric text-2xl sm:text-3xl font-black uppercase leading-tight text-black">
                    Susun jadwal otomatis dalam 7 langkah.
                  </h3>
                  <p className="text-sm text-black/75 mt-2 leading-relaxed">
                    Menyesuaikan alat yang kamu punya, otot prioritas, keluhan sendi, dan minggu Deload.
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setGoalIdx((i) => (i + 1) % PROGRAM_GOALS.length)}
                    className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-black/10 hover:bg-black/15 border border-black/15 text-xs font-mono"
                  >
                    <span className="text-black/65">Tujuan</span>
                    <span className="font-bold text-black">{PROGRAM_GOALS[goalIdx]} ↻</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLevelIdx((i) => (i + 1) % PROGRAM_LEVELS.length)}
                    className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-black/10 hover:bg-black/15 border border-black/15 text-xs font-mono"
                  >
                    <span className="text-black/65">Level</span>
                    <span className="font-bold text-black">{PROGRAM_LEVELS[levelIdx]} ↻</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEquipIdx((i) => (i + 1) % PROGRAM_EQUIP.length)}
                    className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-black/10 hover:bg-black/15 border border-black/15 text-xs font-mono"
                  >
                    <span className="text-black/65">Alat</span>
                    <span className="font-bold text-black">{PROGRAM_EQUIP[equipIdx]} ↻</span>
                  </button>

                  <div className="mt-2 w-full flex items-center justify-between px-4 h-11 rounded-xl bg-[#080808] text-[#DFFF00] font-mono text-xs font-bold">
                    <span>
                      {recommendedSplitName} · {recommendedDays}
                    </span>
                    <span className="text-[10px] text-zinc-400">RIR 2 · DELOAD</span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Row 2: 3 Interactive Cards (Live Catalog, Rising Volume Bars, Form Coach + Offline) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* 03 / LIVE 46-EXERCISE CATALOG */}
            <Reveal>
              <div className="h-full rounded-[24px] border border-white/[0.08] hover:border-zinc-700 bg-[#101114] p-6 flex flex-col justify-between gap-4 transition-all duration-300 ease-out hover:-translate-y-1.5">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 mb-2">
                    03 / KATALOG GERAKAN
                  </div>
                  <h3 className="font-metric text-2xl font-black uppercase text-white">
                    {EXERCISES_DATABASE.length} gerakan.{" "}
                    <span className="text-[#DFFF00] italic">Siap dipakai.</span>
                  </h3>
                </div>

                {/* Live Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {CATALOG_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCatalogFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors ${
                        catalogFilter === f.id
                          ? "bg-[#DFFF00] text-black font-bold"
                          : "bg-[#0A0B0D] text-zinc-400 border border-zinc-800 hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Interactive Real Exercise Rows */}
                <div className="space-y-1.5">
                  {filteredCatalog.map((ex) => {
                    const checked = checkedCatalogIds.includes(ex.id);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleToggleCatalogItem(ex.id)}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0A0B0D] border border-zinc-800/80 hover:border-zinc-700 text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-medium truncate ${
                              checked ? "line-through text-zinc-500" : "text-zinc-200"
                            }`}
                          >
                            {ex.name}
                          </div>
                          <div className="text-[10px] text-zinc-500">{ex.primaryMuscleName}</div>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            checked
                              ? "bg-[#DFFF00] text-black"
                              : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                          }`}
                        >
                          {checked ? "DONE" : "3×10"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Reveal>

            {/* 04 / VOLUME MINGGUAN WITH RISING BARS */}
            <Reveal delay={60}>
              <div className="group h-full rounded-[24px] border border-white/[0.08] hover:border-zinc-700 bg-[#101114] p-6 flex flex-col justify-between gap-5 transition-all duration-300 ease-out hover:-translate-y-1.5">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 mb-2">
                    04 / PROGRES &amp; VOLUME
                  </div>
                  <h3 className="font-metric text-2xl font-black uppercase text-white">
                    Pantau set mingguan tiap otot.
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 mt-2 leading-relaxed">
                    Hitung otomatis set efektif 7 hari terakhir dibanding target program, plus kalkulator BMI
                    dan TDEE.
                  </p>
                </div>
                <div className="grid grid-cols-5 gap-2 h-28 p-3 rounded-xl bg-[#0A0B0D] border border-zinc-800/80">
                  {[
                    { label: "Dada", h: "68%", accent: false, delay: "0ms" },
                    { label: "Pung", h: "82%", accent: false, delay: "70ms" },
                    { label: "Kaki", h: "60%", accent: false, delay: "140ms" },
                    { label: "Bahu", h: "76%", accent: false, delay: "210ms" },
                    { label: "Lengan", h: "92%", accent: true, delay: "280ms" },
                  ].map((bar) => (
                    <div key={bar.label} className="flex flex-col items-center gap-1.5 h-full">
                      <div className="w-full flex-1 rounded-t-md bg-zinc-900/90 flex items-end overflow-hidden">
                        <div
                          style={{ height: bar.h, animationDelay: bar.delay }}
                          className={`w-full rounded-t-md animate-bar-rise origin-bottom transition-transform duration-300 ease-out group-hover:scale-y-110 ${
                            bar.accent
                              ? "bg-[#DFFF00]"
                              : "bg-zinc-700 group-hover:bg-[#DFFF00]/80"
                          }`}
                        />
                      </div>
                      <span className="text-[9px] font-mono text-zinc-500">{bar.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>

            {/* 05 / FORM COACH 2D + OFFLINE BACKUP */}
            <Reveal delay={120}>
              <div className="h-full rounded-[24px] border border-white/[0.08] hover:border-zinc-700 bg-[#101114] p-6 flex flex-col justify-between gap-5 transition-all duration-300 ease-out hover:-translate-y-1.5">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 mb-2">
                    05 / FORM COACH &amp; OFFLINE
                  </div>
                  <h3 className="font-metric text-2xl font-black uppercase text-white">
                    Kamera lokal &amp; data milikmu.
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 mt-2 leading-relaxed">
                    MediaPipe 2D berjalan di browser tanpa upload video. Riwayat tersimpan lokal dan bisa
                    diekspor ke JSON kapan saja.
                  </p>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0A0B0D] border border-zinc-800/80">
                    <span className="font-mono font-bold text-[#DFFF00]">TIER A</span>
                    <span className="text-zinc-300">Squat, Push-Up, RDL, Plank</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0A0B0D] border border-zinc-800/80">
                    <span className="font-mono font-bold text-emerald-400">TIER B/C</span>
                    <span className="text-zinc-300">Curl, Press, Row, Rep Counter</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <div className="p-2.5 rounded-xl bg-[#0A0B0D] border border-zinc-800/80 flex items-center gap-1.5">
                      <WifiOff className="w-3.5 h-3.5 text-[#DFFF00] shrink-0" />
                      <span className="text-[10px] font-mono text-zinc-300">Offline PWA</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#0A0B0D] border border-zinc-800/80 flex items-center gap-1.5">
                      <HardDrive className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="text-[10px] font-mono text-zinc-300">Backup JSON</span>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 5. CROPPED 4-PHONE SCREEN GALLERY (#tampilan) */}
        <section id="tampilan" className="border-y border-zinc-900 bg-[#0B0C0E] pt-16 sm:pt-20 pb-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <Reveal>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
                <div>
                  <div className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500 mb-2">
                    TAMPILAN DI DALAM APLIKASI
                  </div>
                  <h2 className="font-metric text-3xl sm:text-5xl font-black uppercase text-white leading-tight">
                    Satu alur dari <span className="text-[#DFFF00] italic">pemanasan sampai backup.</span>
                  </h2>
                </div>
                <Link
                  href="/tracker"
                  className="text-xs font-mono font-bold text-zinc-400 hover:text-[#DFFF00] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>BUKA APLIKASI PENUH</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Screen 1: Pilih Alat */}
                <button
                  type="button"
                  onClick={() => setActiveScreenIdx(0)}
                  className="group block text-left w-full"
                >
                  <div
                    className={`h-60 rounded-t-[30px] border-t-[5px] border-x-[5px] bg-[#101114] p-4 overflow-hidden transition-all duration-300 ease-out group-hover:-translate-y-2 ${
                      activeScreenIdx === 0 ? "border-[#DFFF00]/70 -translate-y-1.5" : "border-zinc-800"
                    }`}
                  >
                    <div className="w-14 h-1.5 rounded-full bg-zinc-800 mx-auto mb-4" />
                    <div className="text-[10px] font-mono text-zinc-500 mb-2">LANGKAH 01 · ALAT</div>
                    <div className="grid grid-cols-2 gap-2">
                      {["Barbell", "Dumbbell", "Bodyweight", "Kettlebell"].map((eq, i) => (
                        <div
                          key={eq}
                          className={`p-2.5 rounded-xl border text-[11px] font-metric font-bold uppercase ${
                            i < 3
                              ? "border-[#DFFF00]/50 bg-[#DFFF00]/10 text-[#DFFF00]"
                              : "border-zinc-800 bg-zinc-900 text-zinc-400"
                          }`}
                        >
                          {eq}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    className={`border-t pt-3 text-center text-[11px] font-mono uppercase tracking-widest transition-colors ${
                      activeScreenIdx === 0
                        ? "border-[#DFFF00]/60 text-[#DFFF00]"
                        : "border-zinc-800 text-zinc-400 group-hover:text-white"
                    }`}
                  >
                    01 · PILIH ALAT &amp; OTOT
                  </div>
                </button>

                {/* Screen 2: Live Tracker */}
                <button
                  type="button"
                  onClick={() => setActiveScreenIdx(1)}
                  className="group block text-left w-full"
                >
                  <div
                    className={`h-60 rounded-t-[30px] border-t-[5px] border-x-[5px] bg-[#101114] p-4 overflow-hidden transition-all duration-300 ease-out group-hover:-translate-y-2 ${
                      activeScreenIdx === 1 ? "border-[#DFFF00]/70 -translate-y-1.5" : "border-zinc-800"
                    }`}
                  >
                    <div className="w-14 h-1.5 rounded-full bg-zinc-800 mx-auto mb-4" />
                    <div className="text-[10px] font-mono text-[#DFFF00] mb-2">LIVE SET LOGGER</div>
                    <div className="space-y-1.5">
                      {[
                        { set: "SET 1", val: "60 kg × 10", done: true },
                        { set: "SET 2", val: "65 kg × 10", done: true },
                        { set: "SET 3", val: "70 kg × 8", done: false },
                      ].map((r) => (
                        <div
                          key={r.set}
                          className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#090A0D] border border-zinc-800 text-[11px]"
                        >
                          <span className="font-mono text-zinc-500">{r.set}</span>
                          <span className="font-bold text-white">{r.val}</span>
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center ${
                              r.done ? "bg-[#DFFF00] text-black" : "border border-zinc-700"
                            }`}
                          >
                            {r.done && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    className={`border-t pt-3 text-center text-[11px] font-mono uppercase tracking-widest transition-colors ${
                      activeScreenIdx === 1
                        ? "border-[#DFFF00]/60 text-[#DFFF00]"
                        : "border-zinc-800 text-zinc-400 group-hover:text-white"
                    }`}
                  >
                    02 · CATAT SET &amp; REST
                  </div>
                </button>

                {/* Screen 3: Form Coach */}
                <button
                  type="button"
                  onClick={() => setActiveScreenIdx(2)}
                  className="group block text-left w-full"
                >
                  <div
                    className={`h-60 rounded-t-[30px] border-t-[5px] border-x-[5px] bg-[#101114] p-4 overflow-hidden transition-all duration-300 ease-out group-hover:-translate-y-2 ${
                      activeScreenIdx === 2 ? "border-[#DFFF00]/70 -translate-y-1.5" : "border-zinc-800"
                    }`}
                  >
                    <div className="w-14 h-1.5 rounded-full bg-zinc-800 mx-auto mb-4" />
                    <div className="flex items-center justify-between text-[10px] font-mono mb-2">
                      <span className="text-zinc-500">FORM COACH 2D</span>
                      <span className="text-emerald-400">LOKAL</span>
                    </div>
                    <div className="rounded-xl bg-[#090A0D] border border-zinc-800 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">Back Squat</span>
                        <span className="font-mono text-xs font-bold text-[#DFFF00]">92°</span>
                      </div>
                      <div className="space-y-1 text-[10px] text-emerald-300">
                        <div className="flex items-center gap-1.5">
                          <Check className="w-3 h-3" /> Kedalaman paralel OK
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Check className="w-3 h-3" /> Torso stabil
                        </div>
                      </div>
                    </div>
                  </div>
                  <div
                    className={`border-t pt-3 text-center text-[11px] font-mono uppercase tracking-widest transition-colors ${
                      activeScreenIdx === 2
                        ? "border-[#DFFF00]/60 text-[#DFFF00]"
                        : "border-zinc-800 text-zinc-400 group-hover:text-white"
                    }`}
                  >
                    03 · KAMERA POSTUR 2D
                  </div>
                </button>

                {/* Screen 4: Program 30 Hari */}
                <button
                  type="button"
                  onClick={() => setActiveScreenIdx(3)}
                  className="group block text-left w-full"
                >
                  <div
                    className={`h-60 rounded-t-[30px] border-t-[5px] border-x-[5px] bg-[#101114] p-4 overflow-hidden transition-all duration-300 ease-out group-hover:-translate-y-2 ${
                      activeScreenIdx === 3 ? "border-[#DFFF00]/70 -translate-y-1.5" : "border-zinc-800"
                    }`}
                  >
                    <div className="w-14 h-1.5 rounded-full bg-zinc-800 mx-auto mb-4" />
                    <div className="text-[10px] font-mono text-zinc-500 mb-2">PROGRAM 30 HARI</div>
                    <div className="space-y-1.5">
                      {[
                        { day: "Senin", label: "Upper Body A", active: true },
                        { day: "Selasa", label: "Lower Body A", active: false },
                        { day: "Kamis", label: "Upper Body B", active: false },
                      ].map((d) => (
                        <div
                          key={d.day}
                          className={`px-2.5 py-2 rounded-lg border text-[11px] flex items-center justify-between ${
                            d.active
                              ? "bg-[#DFFF00] text-black border-[#DFFF00] font-bold"
                              : "bg-[#090A0D] text-zinc-300 border-zinc-800"
                          }`}
                        >
                          <span>{d.day}</span>
                          <span className="text-[10px] font-mono">{d.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    className={`border-t pt-3 text-center text-[11px] font-mono uppercase tracking-widest transition-colors ${
                      activeScreenIdx === 3
                        ? "border-[#DFFF00]/60 text-[#DFFF00]"
                        : "border-zinc-800 text-zinc-400 group-hover:text-white"
                    }`}
                  >
                    04 · JADWAL 30 HARI
                  </div>
                </button>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 6. FAQ RINGKAS (#faq) */}
        <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <Reveal>
            <div className="mb-8">
              <div className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500 mb-2">FAQ</div>
              <h2 className="font-metric text-3xl sm:text-4xl font-black uppercase text-white">
                Pertanyaan yang sering muncul.
              </h2>
            </div>

            <div className="space-y-2.5">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className={`rounded-2xl border transition-colors ${
                      isOpen ? "border-zinc-700 bg-[#111216]" : "border-zinc-800/90 bg-[#0D0E11]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full min-h-[54px] px-5 py-4 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="text-sm sm:text-base font-semibold text-white">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[#DFFF00] transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-sm text-zinc-400 leading-relaxed">{item.a}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </Reveal>
        </section>

        {/* 7. SOLID VOLT FINAL CTA */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
          <Reveal>
            <div className="rounded-[28px] bg-[#DFFF00] text-black p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-3">
                <div className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-black/60">
                  BROWSER &amp; PWA
                </div>
                <h2 className="font-metric text-4xl sm:text-6xl font-black uppercase leading-[0.94] text-black">
                  Siap latihan
                  <br />
                  hari ini?
                </h2>
                <p className="text-sm sm:text-base text-black/75 max-w-md leading-relaxed">
                  Langsung buka tracker atau susun program 30 harimu. Gratis tanpa akun.
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-3">
                <Link
                  href="/tracker"
                  className="group w-full py-3.5 px-6 rounded-2xl bg-[#080808] hover:bg-zinc-900 text-white flex items-center justify-between transition-colors"
                >
                  <span className="font-metric text-lg font-black uppercase tracking-wide">
                    Buka Tracker Latihan
                  </span>
                  <ArrowRight className="w-5 h-5 text-[#DFFF00] group-hover:translate-x-0.5 transition-transform" />
                </Link>

                <Link
                  href="/program/new"
                  className="group w-full py-3.5 px-6 rounded-2xl bg-[#080808] hover:bg-zinc-900 text-white flex items-center justify-between transition-colors"
                >
                  <span className="font-metric text-lg font-black uppercase tracking-wide">
                    Susun Program 30 Hari
                  </span>
                  <ArrowRight className="w-5 h-5 text-[#DFFF00] group-hover:translate-x-0.5 transition-transform" />
                </Link>

                {activePlan && (
                  <Link
                    href="/program"
                    className="group w-full h-11 px-6 rounded-2xl border border-black/30 hover:border-black text-black flex items-center justify-between transition-colors"
                  >
                    <span className="text-sm font-metric font-black uppercase">Buka Jadwal Aktif</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* 8. FOOTER */}
      <footer className="border-t border-zinc-900 bg-[#060607]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#DFFF00] text-black flex items-center justify-center">
                <BrandLogo className="w-4 h-4 stroke-[2.8]" />
              </div>
              <span className="font-metric text-base font-black uppercase text-white">AYO-OLAHRAGA</span>
            </div>
            <p className="text-xs text-zinc-500">
              Offline-first gym tracker &amp; 2D Form Coach lokal di browser.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm text-zinc-400">
            <Link href="/tracker" className="hover:text-white transition-colors">
              Tracker
            </Link>
            <Link href="/program/new" className="hover:text-white transition-colors">
              Buat Program
            </Link>
            <Link href="/program" className="hover:text-white transition-colors">
              Jadwal
            </Link>
            <Link href="/demo" className="hover:text-[#DFFF00] transition-colors">
              Mode Ruang Publik
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
