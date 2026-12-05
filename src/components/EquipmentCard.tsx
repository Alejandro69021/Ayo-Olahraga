"use client";

import React from "react";
import { Check, Lock } from "lucide-react";

interface EquipmentCardProps {
  id: string;
  name: string;
  subtitle: string;
  desc: string;
  countLabel?: string;
  IconComponent: React.ComponentType<{ className?: string }>;
  selected: boolean;
  onToggle: () => void;
  locked?: boolean;
  onLockedClick?: () => void;
}

/**
 * Clean Athletic Equipment Card
 * Matte dark surface, restrained Volt accent for active cards, and amber for locked Pro features.
 */
export const EquipmentCard: React.FC<EquipmentCardProps> = ({
  name,
  subtitle,
  desc,
  countLabel,
  IconComponent,
  selected,
  onToggle,
  locked = false,
  onLockedClick,
}) => {
  const handleClick = () => {
    if (locked) {
      onLockedClick?.();
    } else {
      onToggle();
    }
  };

  return (
    <div
      onClick={handleClick}
      role="checkbox"
      aria-checked={selected}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
      className={`relative cursor-pointer p-4 rounded-2xl h-full transition-colors duration-150 flex flex-col justify-between gap-3 group outline-none select-none ${
        locked
          ? "bg-[#111113] border border-amber-500/30 hover:border-amber-400/75"
          : selected
          ? "bg-[#141611] border border-[#DFFF00]/45 hover:border-[#DFFF00]/80"
          : "bg-[#111113] border border-white/[0.08] hover:border-white/20 hover:bg-[#151518]"
      }`}
    >
      <div>
        {/* Top Row: Vector Icon + Single Clean Indicator */}
        <div className="flex items-start justify-between gap-2">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors border ${
              locked
                ? "bg-amber-400/12 text-amber-400 border-amber-400/25 group-hover:bg-amber-400/20"
                : selected
                ? "bg-[#DFFF00]/12 text-[#DFFF00] border-[#DFFF00]/30"
                : "bg-zinc-800/80 text-zinc-400 border-white/[0.05] group-hover:text-zinc-200 group-hover:bg-zinc-800"
            }`}
          >
            <IconComponent className="w-5 h-5 stroke-[2.2]" />
          </div>

          {locked ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 text-amber-400 text-[10px] font-metric font-bold uppercase tracking-wider">
              <Lock className="w-2.5 h-2.5 stroke-[2.6]" />
              PRO
            </span>
          ) : (
            <div
              className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                selected
                  ? "bg-[#DFFF00] border-[#DFFF00] text-black"
                  : "border-zinc-700 bg-zinc-900/80 text-transparent"
              }`}
            >
              <Check
                className={`w-3.5 h-3.5 stroke-[3] ${
                  selected ? "opacity-100" : "opacity-0"
                }`}
              />
            </div>
          )}
        </div>

        {/* Content Section */}
        <div className="mt-3">
          <h3 className="font-metric text-base sm:text-lg font-bold uppercase tracking-tight text-white leading-tight">
            {name}
          </h3>
          <p
            className={`text-[11px] font-medium mt-0.5 tracking-wide ${
              locked
                ? "text-amber-400/85"
                : selected
                ? "text-zinc-300"
                : "text-zinc-500"
            }`}
          >
            {subtitle}
          </p>
          <p className="text-xs text-zinc-400 mt-1.5 leading-snug line-clamp-2 font-sans">
            {desc}
          </p>
        </div>
      </div>

      {/* Uniform Bottom Metadata Footer */}
      <div
        className={`pt-2.5 border-t flex items-center justify-between text-[11px] font-mono ${
          locked ? "border-amber-500/20 text-amber-400" : "border-white/[0.06]"
        }`}
      >
        <span
          className={
            locked
              ? "font-medium text-amber-400/90"
              : selected
              ? "text-zinc-300"
              : "text-zinc-500"
          }
        >
          {countLabel || (locked ? "Katalog Mesin Pro" : "Siap digunakan")}
        </span>

        {locked && (
          <span className="text-[10px] font-metric font-bold uppercase tracking-wider text-amber-400 group-hover:translate-x-0.5 transition-transform">
            Lihat Detail →
          </span>
        )}
      </div>
    </div>
  );
};
