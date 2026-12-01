"use client";

import React from "react";
import { Trophy, X } from "lucide-react";

export const LeaderboardModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 animate-in fade-in duration-150">
      <div className="relative w-full sm:max-w-lg bg-[#111113] border-t sm:border border-white/[0.08] rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-white/[0.08] bg-[#111113] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#DFFF00] flex items-center justify-center text-black font-black">
              <Trophy className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="text-base font-black text-white tracking-tight">
                Papan Juara
              </h3>
              <p className="text-xs text-gray-400">
                Peringkat komunitas belum tersedia
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Papan Juara"
            className="p-1.5 rounded-xl bg-gray-800 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 text-center text-xs text-gray-400 leading-relaxed">
          Data latihan hanya disimpan lokal di perangkat ini tanpa akun server.
        </div>
      </div>
    </div>
  );
};

