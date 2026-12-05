"use client";

import React, { useState } from "react";
import {
  X,
  Lock,
  CheckCircle2,
  Layers,
  LineChart,
  ShieldCheck,
  Bell
} from "lucide-react";
import { CableMachineIcon } from "@/components/icons/EquipmentIcons";

interface ProFeatureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProFeatureModal: React.FC<ProFeatureModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [joined, setJoined] = useState(false);
  const [email, setEmail] = useState("");

  if (!isOpen) return null;

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setJoined(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/80 overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full sm:max-w-lg bg-[#111113] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[92vh] sm:my-auto animate-in slide-in-from-bottom-6 duration-200">
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Tutup Modal"
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-[#18181B] text-zinc-400 hover:text-white border border-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="shrink-0 pt-6 pb-5 px-5 sm:px-6 bg-[#111113] border-b border-white/[0.08] text-center relative">
          {/* Pro ShieldCheck Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-400 text-[11px] font-metric font-extrabold uppercase tracking-wider mb-3">
            <ShieldCheck className="w-3.5 h-3.5 fill-current" />
            <span>LOCKIN PRO SUITE</span>
          </div>

          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-black flex items-center justify-center mx-auto mb-3">
            <CableMachineIcon className="w-7 h-7 stroke-[2.2]" />
          </div>

          <h2 className="font-metric text-2xl sm:text-3xl font-black uppercase text-white tracking-tight leading-tight">
            UPGRADE PRO SEGERA HADIR
          </h2>
          <p className="text-xs sm:text-sm text-zinc-300 mt-1.5 max-w-md mx-auto leading-relaxed font-sans px-2">
            Katalog 28 gerakan Cable &amp; Machine kini sudah terbuka gratis untuk semua pengguna. Paket Pro disiapkan khusus untuk sinkronisasi cloud dan periodisasi otomatis.
          </p>
        </div>

        {/* Features Content: scrollable body */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto min-h-0 flex-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500 block">
            RENCANA FITUR PRO BERIKUTNYA:
          </span>

          <div className="grid grid-cols-1 gap-3">
            {/* Feature 1 */}
            <div className="p-3.5 rounded-2xl bg-[#141418] border border-zinc-800 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-400/15 text-amber-400 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5">
                <Layers className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-metric text-sm font-bold uppercase text-white">
                  Sinkronisasi Cloud Antar Perangkat
                </h4>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Riwayat set, jadwal 5 minggu, ukuran tubuh, dan log kalori otomatis tersinkron antara HP dan laptop lewat login opsional.
                </p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="p-3.5 rounded-2xl bg-[#141418] border border-zinc-800 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 flex items-center justify-center shrink-0 mt-0.5">
                <LineChart className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-metric text-sm font-bold uppercase text-white">
                  Hypertrophy Periodization &amp; Deload
                </h4>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Target RPE harian dan penjadwalan minggu deload otomatis berdasarkan akumulasi kelelahan otot tubuh.
                </p>
              </div>
            </div>
          </div>

          {/* Interactive VIP Waiting List */}
          <div className="p-4 rounded-2xl bg-[#16161A] border border-amber-500/30">
            {!joined ? (
              <form onSubmit={handleJoin} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-400" />
                  <span className="font-metric text-xs font-black uppercase text-amber-300 tracking-wide">
                    Dapatkan Akses Awal VIP · Diskon 50%
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Masukkan alamat email Anda..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#090A0D] border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-metric font-extrabold text-xs uppercase tracking-wider shrink-0 transition-all active:scale-95"
                  >
                    GABUNG
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center gap-2.5 py-1 text-emerald-400">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span className="font-metric text-xs font-bold uppercase">
                  Terima kasih! Anda telah terdaftar di Antrean VIP Pro Member.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer: shrink-0 */}
        <div className="shrink-0 p-4 sm:p-5 bg-[#090A0D] border-t border-zinc-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white font-metric font-bold text-xs uppercase tracking-wider transition-colors"
          >
            TUTUP
          </button>
        </div>
      </div>
    </div>
  );
};
