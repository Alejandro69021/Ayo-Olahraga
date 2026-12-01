import React from "react";

interface BrandMarkProps {
  className?: string;
  size?: number;
  variant?: "dark" | "volt";
}

/**
 * Custom 45-degree Industrial Olympic Barbell mark for PAKAT.
 * Crisp white diagonal shaft paired with heavy Volt bumper plates — unmistakable from 16px to 512px.
 */
export function BrandMark({
  className = "",
  size = 32,
  variant = "dark",
}: BrandMarkProps) {
  const isVolt = variant === "volt";
  const bg = isVolt ? "#DFFF00" : "#09090B";
  const border = isVolt ? "#DFFF00" : "#27272A";
  const plateColor = isVolt ? "#09090B" : "#DFFF00";
  const shaftColor = isVolt ? "#09090B" : "#FAFAFA";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="60" height="60" rx="14" fill={bg} stroke={border} strokeWidth="2.5" />
      <g transform="rotate(-45 32 32)">
        {/* Olympic Steel Shaft */}
        <rect x="7" y="29" width="50" height="6" rx="3" fill={shaftColor} />
        {/* Inner Heavy Bumper Plates */}
        <rect x="14.5" y="16.5" width="7.5" height="31" rx="2.6" fill={plateColor} />
        <rect x="42" y="16.5" width="7.5" height="31" rx="2.6" fill={plateColor} />
        {/* Outer Secondary Plates */}
        <rect x="8.5" y="21.5" width="4.5" height="21" rx="2" fill={plateColor} />
        <rect x="51" y="21.5" width="4.5" height="21" rx="2" fill={plateColor} />
      </g>
    </svg>
  );
}
