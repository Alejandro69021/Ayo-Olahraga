import React from "react";

interface IconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  size?: number;
}

/**
 * Custom Sports-Grade Geometric SVG Icon System for Ayo Olahraga.
 * Crisp solid/monoline geometry (Hevy / Whoop standard), zero childish stickmen, zero muddy fillOpacity.
 */

export function BrandLogo({ className = "w-6 h-6", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* PAKAT 45-degree Industrial Olympic Barbell Mark */}
      <g transform="rotate(-45 32 32)">
        <rect x="4" y="28.5" width="56" height="7" rx="3.5" fill="currentColor" fillOpacity="0.88" />
        <rect x="12.5" y="14" width="8.5" height="36" rx="2.8" fill="currentColor" />
        <rect x="43" y="14" width="8.5" height="36" rx="2.8" fill="currentColor" />
        <rect x="6" y="20" width="5" height="24" rx="2" fill="currentColor" />
        <rect x="53" y="20" width="5" height="24" rx="2" fill="currentColor" />
      </g>
    </svg>
  );
}

export function BarbellIcon({ className = "w-8 h-8", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Olympic Bar */}
      <rect x="1.5" y="10.75" width="21" height="2.5" rx="1.25" fill="currentColor" />
      {/* Inner Heavy Bumper Plates */}
      <rect x="5.5" y="4.5" width="3" height="15" rx="1.2" fill="currentColor" />
      <rect x="15.5" y="4.5" width="3" height="15" rx="1.2" fill="currentColor" />
      {/* Outer Secondary Plates */}
      <rect x="2.75" y="7" width="2" height="10" rx="0.8" fill="currentColor" />
      <rect x="19.25" y="7" width="2" height="10" rx="0.8" fill="currentColor" />
    </svg>
  );
}

export function DumbbellIcon({ className = "w-8 h-8", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Angled Hex Dumbbell (-45deg industrial silhouette) */}
      <g transform="rotate(-45 12 12)">
        <rect x="8.25" y="10.6" width="7.5" height="2.8" rx="1" fill="currentColor" />
        <rect x="5" y="6.25" width="3" height="11.5" rx="1.2" fill="currentColor" />
        <rect x="16" y="6.25" width="3" height="11.5" rx="1.2" fill="currentColor" />
        <rect x="2.5" y="8.25" width="2" height="7.5" rx="0.9" fill="currentColor" />
        <rect x="19.5" y="8.25" width="2" height="7.5" rx="0.9" fill="currentColor" />
      </g>
    </svg>
  );
}

export function BodyweightIcon({ className = "w-8 h-8", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Modern Athletic Push-Up / Calisthenics Silhouette */}
      <circle cx="18.2" cy="7.2" r="2.2" fill="currentColor" />
      <path
        d="M15.8 10.2L9.2 12.6L4.2 16.5C3.5 17 3.8 18.2 4.7 18.2H7.6L11 15.6L14.2 14.3V17.4C14.2 18.1 14.8 18.6 15.5 18.6H16.6C17.2 18.6 17.7 18.1 17.7 17.5V12.2C17.7 10.9 16.9 9.8 15.8 10.2Z"
        fill="currentColor"
      />
      <rect x="3" y="19.8" width="18" height="1.8" rx="0.9" fill="currentColor" />
    </svg>
  );
}

export function KettlebellIcon({ className = "w-8 h-8", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Solid Cast-Iron Kettlebell with Negative-Space Handle Window */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8 7.5C8 4.9 9.8 3 12 3C14.2 3 16 4.9 16 7.5V9.2C18.3 10.4 19.8 12.8 19.8 15.5C19.8 18.3 18.2 20.4 16 21H8C5.8 20.4 4.2 18.3 4.2 15.5C4.2 12.8 5.7 10.4 8 9.2V7.5ZM10.2 7.5V8.6C10.8 8.4 11.4 8.3 12 8.3C12.6 8.3 13.2 8.4 13.8 8.6V7.5C13.8 6.1 13 5.2 12 5.2C11 5.2 10.2 6.1 10.2 7.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PlateIcon({ className = "w-8 h-8", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Precision Olympic Bumper Plate with Cutout Grips */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.25C6.615 2.25 2.25 6.615 2.25 12C2.25 17.385 6.615 21.75 12 21.75C17.385 21.75 21.75 17.385 21.75 12C21.75 6.615 17.385 2.25 12 2.25ZM12 9.25C10.481 9.25 9.25 10.481 9.25 12C9.25 13.519 10.481 14.75 12 14.75C13.519 14.75 14.75 13.519 14.75 12C14.75 10.481 13.519 9.25 12 9.25ZM8.2 5.6C9.3 5 10.6 4.7 12 4.7C13.4 4.7 14.7 5 15.8 5.6L14.8 7.5C13.9 7.1 13 6.85 12 6.85C11 6.85 10.1 7.1 9.2 7.5L8.2 5.6ZM8.2 18.4L9.2 16.5C10.1 16.9 11 17.15 12 17.15C13 17.15 13.9 16.9 14.8 16.5L15.8 18.4C14.7 19 13.4 19.3 12 19.3C10.6 19.3 9.3 19 8.2 18.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function CableMachineIcon({ className = "w-8 h-8", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <line x1="3" y1="4" x2="21" y2="4" />
      <line x1="5.5" y1="4" x2="5.5" y2="20" />
      <line x1="18.5" y1="4" x2="18.5" y2="20" />
      <rect x="3.5" y="13.5" width="4" height="5.5" rx="0.8" fill="currentColor" stroke="none" />
      <path d="M5.5 6.5L12 11.5L18.5 6.5" />
      <line x1="12" y1="11.5" x2="12" y2="15.5" />
      <line x1="9" y1="15.5" x2="15" y2="15.5" />
    </svg>
  );
}
