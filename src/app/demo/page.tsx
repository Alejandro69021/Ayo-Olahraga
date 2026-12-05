"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  HardDrive,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BrandLogo } from "@/components/icons/EquipmentIcons";
import { EXERCISES_DATABASE, type ExerciseDetail } from "@/data/exercises";
import { FormCoachModal } from "@/components/form-coach/FormCoachModal";
import type { FormCoachSummary } from "@/components/form-coach/ResultSummary";
import { getAllSessionsOffline } from "@/lib/offline-storage";
import { getActivePlan } from "@/lib/program/storage";
import type { ProgramPlan } from "@/lib/program/program-types";

const QUICK_CAMERA_IDS = [
  {
    id: "bw-air-squat",
    badge: "TIER A · TAMPAK SAMPING",
    focus: "Cek kedalaman paralel & kestabilan torso",
  },
  {
    id: "bw-pushup",
    badge: "TIER A · TAMPAK SAMPING",
    focus: "Cek sudut siku & garis tubuh lurus",
  },
  {
    id: "bw-plank",
    badge: "TIER A · ISOMETRIK",
    focus: "Cek kesejajaran pinggul & durasi bersih",
  },
] as const;

const PUBLIC_SPACE_PRESETS = [
  {
    id: "rptra-cfd",
    tag: "TAMAN KOTA · RPTRA · CFD",
    duration: "15 Menit",
    title: "Latihan Ruang Publik Tanpa Alat",
    desc: "Kombinasi tubuh bagian bawah, dorong, pinggul, dan core yang bisa langsung dilakukan di taman atau rumah tanpa peralatan gym.",
    exerciseIds: ["bw-air-squat", "bw-pushup", "bw-glute-bridge", "bw-plank"],
  },
  {
    id: "komuter",
    tag: "PEKERJA KOMUTER · ANTI KAKU",
    duration: "12 Menit",
    title: "Aktivasi Postur & Core Harian",
    desc: "Cocok untuk pekerja yang duduk lama. Mengaktifkan glutes, punggung atas, betis, dan stabilitas core dengan beban tubuh sendiri.",
    exerciseIds: ["bw-glute-bridge", "bw-sky-divers", "bw-plank", "bw-calf-raise"],
  },
  {
    id: "calisthenics-park",
    tag: "TAMAN KALISTENIK · PULL-UP BAR",
    duration: "20 Menit",
    title: "Sesi Palang & Dips Ruang Terbuka",
    desc: "Memanfaatkan fasilitas pull-up bar dan parallel bar yang tersedia di taman kota atau ruang olahraga publik.",
    exerciseIds: ["bw-pullup", "bw-dips", "bw-pike-pushup", "bw-hanging-knees"],
  },
] as const;

export default function DemoPublicModePage() {
  const [isOnline, setIsOnline] = useState(true);
  const [swReady, setSwReady] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [activePlan, setActivePlan] = useState<ProgramPlan | null>(null);
  const [activeCoachExercise, setActiveCoachExercise] = useState<ExerciseDetail | null>(null);
  const [lastResults, setLastResults] = useState<Record<string, FormCoachSummary>>({});

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }

    getAllSessionsOffline()
      .then((sessions) => setSessionCount(sessions.length))
      .catch(() => {});

    getActivePlan()
      .then((plan) => setActivePlan(plan))
      .catch(() => {});

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const exerciseById = useMemo(() => {
    const map = new Map<string, ExerciseDetail>();
    for (const ex of EXERCISES_DATABASE) {
      map.set(ex.id, ex);
    }
    return map;
  }, []);

  return (
    <div className="min-h-screen bg-[#080808] text-zinc-100 selection:bg-[#DFFF00] selection:text-black">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#09090B]/95">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-[#141414] hover:bg-[#1E1E1E] border border-zinc-800 text-xs font-medium text-zinc-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </Link>
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#DFFF00] text-black flex items-center justify-center">
                <BrandLogo className="w-4 h-4 stroke-[2.8]" />
              </div>
              <span className="font-metric text-base font-black uppercase text-white">
                MODE RUANG PUBLIK &amp; DEMO
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border text-[11px] font-mono font-bold transition-colors ${
                isOnline
                  ? "bg-zinc-900 border-zinc-800 text-zinc-300"
                  : "bg-[#DFFF00]/15 border-[#DFFF00]/50 text-[#DFFF00]"
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isOnline ? "ONLINE" : "MODE OFFLINE · AKTIF"}</span>
            </div>
            <Link
              href="/tracker"
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[#DFFF00] hover:bg-[#e8ff4d] text-black font-metric font-black uppercase text-xs tracking-wide transition-colors"
            >
              <span>Tracker</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.6]" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        {/* Intro */}
        <section className="space-y-4">
          <div className="text-xs font-mono uppercase tracking-[0.18em] text-[#DFFF00]">
            URBAN HEALTH · AKSES CEPAT TANPA ALAT GYM
          </div>
          <h1 className="font-metric text-4xl sm:text-6xl font-black uppercase leading-[0.95] text-white">
            Olahraga mandiri di mana saja.
            <br />
            <span className="text-[#DFFF00] italic">Tanpa alat, tanpa kuota.</span>
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl leading-relaxed">
            Halaman pintas untuk langsung menguji koreksi postur kamera 2D, menjalankan sesi tanpa alat untuk
            taman kota atau RPTRA, dan membuktikan aplikasi tetap berjalan penuh saat HP masuk Mode Pesawat.
          </p>
        </section>

        {/* 1. Live Technical Proof Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-zinc-800 bg-[#101114] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase text-zinc-500">MODE TANPA INTERNET</span>
              {isOnline ? (
                <Wifi className="w-4 h-4 text-emerald-400" />
              ) : (
                <WifiOff className="w-4 h-4 text-[#DFFF00]" />
              )}
            </div>
            <div className="font-metric text-2xl font-black uppercase text-white">
              {isOnline ? "Siap Mode Pesawat" : "Berjalan Tanpa Internet"}
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {isOnline
                ? swReady
                  ? "Service Worker & model AI sudah tersimpan di cache. Coba aktifkan Mode Pesawat sekarang."
                  : "Buka halaman ini sekali saat online agar aset & model pose siap dipakai tanpa sinyal."
                : "Koneksi terputus, tetapi Tracker, Form Coach 2D, dan penyimpanan lokal tetap aktif."}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#101114] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase text-zinc-500">PRIVASI KAMERA</span>
              <ShieldCheck className="w-4 h-4 text-[#DFFF00]" />
            </div>
            <div className="font-metric text-2xl font-black uppercase text-white">0 Byte Upload</div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              MediaPipe PoseLandmarker berjalan 100% di RAM browser via WebAssembly. Tidak ada rekaman video
              yang dikirim ke server.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#101114] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase text-zinc-500">DATA LOKAL PERANGKAT</span>
              <HardDrive className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="font-metric text-2xl font-black uppercase text-white">
              {sessionCount} Sesi Tersimpan
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {activePlan
                ? `Program aktif: ${activePlan.name}. Semua riwayat latihan dan progres tersimpan aman langsung di perangkatmu.`
                : "Tanpa wajib akun. Riwayat set, progres beban, dan jadwal latihan tersimpan otomatis di perangkatmu."}
            </p>
          </div>
        </section>

        {/* 2. 1-Click Live Camera Form Coach Trial */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500">
                UJI COBA 1-KLIK · AI FORM COACH 2D
              </div>
              <h2 className="font-metric text-3xl font-black uppercase text-white mt-1">
                Langsung cek postur di kamera.
              </h2>
            </div>
            <span className="text-xs text-zinc-500">
              Posisikan HP menyamping sekitar 1,5–2 meter agar seluruh tubuh terlihat.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {QUICK_CAMERA_IDS.map((item) => {
              const ex = exerciseById.get(item.id);
              if (!ex) return null;
              const result = lastResults[item.id];
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-zinc-800 hover:border-zinc-700 bg-[#101114] p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-1"
                >
                  <div className="space-y-2">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#DFFF00]/10 border border-[#DFFF00]/30 font-mono text-[10px] font-bold text-[#DFFF00]">
                      {item.badge}
                    </span>
                    <h3 className="font-metric text-2xl font-black uppercase text-white leading-tight">
                      {ex.name}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">{item.focus}</p>
                  </div>

                  {result && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs font-mono text-emerald-300">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{result.repsAnalyzed} rep teranalisis</span>
                      </span>
                      <span className="font-bold text-[#DFFF00]">Skor {result.avgScore}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveCoachExercise(ex)}
                    className="w-full h-11 rounded-xl bg-[#DFFF00] hover:bg-[#e8ff4d] text-black font-metric font-black uppercase text-sm tracking-wide flex items-center justify-center gap-2 transition-colors"
                  >
                    <Camera className="w-4 h-4 stroke-[2.5]" />
                    <span>Buka Kamera Sekarang</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. Public Space No-Equipment Presets */}
        <section className="space-y-5">
          <div>
            <div className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-500">
              PAKET RUANG PUBLIK · 100% BODYWEIGHT
            </div>
            <h2 className="font-metric text-3xl font-black uppercase text-white mt-1">
              Sesi siap pakai tanpa alat gym.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PUBLIC_SPACE_PRESETS.map((preset) => {
              const href = `/tracker?exercises=${encodeURIComponent(preset.exerciseIds.join(","))}`;
              return (
                <div
                  key={preset.id}
                  className="rounded-2xl border border-zinc-800 hover:border-zinc-700 bg-[#101114] p-5 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-1"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-zinc-500 uppercase">{preset.tag}</span>
                      <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[#DFFF00] font-bold">
                        {preset.duration}
                      </span>
                    </div>
                    <h3 className="font-metric text-2xl font-black uppercase text-white leading-tight">
                      {preset.title}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">{preset.desc}</p>

                    <div className="pt-1 space-y-1">
                      {preset.exerciseIds.map((id) => {
                        const ex = exerciseById.get(id);
                        return (
                          <div
                            key={id}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0A0B0D] border border-zinc-800/80 text-[11px] text-zinc-300 flex items-center justify-between"
                          >
                            <span className="truncate">{ex?.name ?? id}</span>
                            <span className="font-mono text-[10px] text-zinc-500 shrink-0 ml-2">
                              {ex?.primaryMuscleName ?? ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <Link
                    href={href}
                    className="w-full h-11 rounded-xl border border-[#DFFF00]/40 bg-[#DFFF00]/10 hover:bg-[#DFFF00] text-[#DFFF00] hover:text-black font-metric font-black uppercase text-sm tracking-wide flex items-center justify-center gap-2 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Mulai Sesi Ini</span>
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Joint-Safe 30-Day Program CTA */}
        <section className="rounded-3xl bg-[#DFFF00] text-black p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-black/60">
              PENCEGAHAN CEDERA · RAMAH PEMULA
            </div>
            <h2 className="font-metric text-3xl sm:text-4xl font-black uppercase leading-tight text-black">
              Susun Program 30 Hari Ramah Sendi.
            </h2>
            <p className="text-sm text-black/75 leading-relaxed">
              Pilih keluhan bahu, lutut, atau punggung bawah agar sistem otomatis menukar gerakan berisiko
              tinggi dan menyisipkan minggu Deload.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/program/new"
              className="inline-flex items-center gap-2 px-5 h-12 rounded-2xl bg-[#080808] hover:bg-zinc-900 text-[#DFFF00] font-metric font-black uppercase text-sm tracking-wide transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Buka Wizard 7 Langkah</span>
            </Link>
            {activePlan && (
              <Link
                href="/program"
                className="inline-flex items-center gap-2 px-4 h-12 rounded-2xl border border-black/30 hover:border-black text-black font-metric font-black uppercase text-sm transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Jadwal Aktif</span>
              </Link>
            )}
          </div>
        </section>
      </main>

      {/* Live Form Coach Camera Modal */}
      <FormCoachModal
        exercise={activeCoachExercise}
        onClose={() => setActiveCoachExercise(null)}
        onComplete={(summary) => {
          if (activeCoachExercise) {
            setLastResults((prev) => ({ ...prev, [activeCoachExercise.id]: summary }));
          }
        }}
      />
    </div>
  );
}
