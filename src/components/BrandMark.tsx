import React from "react";

interface BrandMarkProps {
  className?: string;
  size?: number;
  variant?: "dark" | "volt";
}

/**
 * Custom Industrial L + Lock-In Reticle mark for LOKCIN.
 * Sharp geometric L monogram paired with a Volt target-lock corner and precision core.
 */
export function BrandMark({
  className = "",
  size = 32,
  variant = "dark",
}: BrandMarkProps) {
  const isVolt = variant === "volt";
  const bg = isVolt ? "#DFFF00" : "#09090B";
  const border = isVolt ? "#DFFF00" : "#27272A";
  const accentColor = isVolt ? "#09090B" : "#DFFF00";
  const letterColor = isVolt ? "#09090B" : "#FAFAFA";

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
      <rect x="14" y="14" width="10" height="36" rx="3" fill={letterColor} />
      <rect x="14" y="40" width="36" height="10" rx="3" fill={letterColor} />
      <rect x="30" y="14" width="20" height="7.5" rx="2.5" fill={accentColor} />
      <rect x="42.5" y="14" width="7.5" height="20" rx="2.5" fill={accentColor} />
      <rect x="29" y="26.5" width="8.5" height="8.5" rx="2.5" fill={accentColor} />
    </svg>
  );
}
