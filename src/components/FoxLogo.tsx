import React from "react";

interface FoxLogoProps {
  className?: string;
}

/**
 * CalkuPDF Origami-PDF Fox Logo v2.
 * Geometric fox folded from a crisp A4 sheet with warm Amber gradients
 * and an unmistakable folded-paper ear detail.
 */
export function FoxLogo({ className = "h-11 w-11" }: FoxLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="CalkuPDF Fox Logo"
    >
      <defs>
        <linearGradient id="foxBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="foxAmber" x1="16" y1="14" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Rounded dark slate badge */}
      <rect width="64" height="64" rx="15" fill="url(#foxBg)" />
      <rect x="1" y="1" width="62" height="62" rx="14" stroke="#FFFFFF" strokeOpacity="0.08" />

      {/* Left origami ear */}
      <path d="M13 13L27.5 23.5L17.5 34.5L13 13Z" fill="#D97706" />
      <path d="M13 13L22 23.5L17.5 34.5L13 13Z" fill="#FBBF24" />

      {/* Right origami ear with crisp A4 folded-corner white highlight */}
      <path d="M51 13L36.5 23.5L46.5 34.5L51 13Z" fill="#B45309" />
      <path d="M51 13L42 23.5L46.5 34.5L51 13Z" fill="#F59E0B" />
      <path d="M51 13L45.5 17L47.5 22L51 13Z" fill="#FFFFFF" fillOpacity="0.9" />

      {/* Main geometric face */}
      <path d="M27.5 23.5H36.5L46.5 34.5L32 51.5L17.5 34.5L27.5 23.5Z" fill="url(#foxAmber)" />

      {/* Crisp white origami cheeks */}
      <path d="M17.5 34.5L32 51.5L23.5 45.5L17.5 34.5Z" fill="#FFFFFF" />
      <path d="M46.5 34.5L32 51.5L40.5 45.5L46.5 34.5Z" fill="#F1F5F9" />

      {/* Center paper fold crease */}
      <path d="M32 23.5L39.5 34.5L32 51.5L24.5 34.5L32 23.5Z" fill="#B45309" fillOpacity="0.22" />

      {/* Clever eyes */}
      <circle cx="25.5" cy="35" r="2.2" fill="#0F172A" />
      <circle cx="24.9" cy="34.3" r="0.65" fill="#FFFFFF" />
      <circle cx="38.5" cy="35" r="2.2" fill="#0F172A" />
      <circle cx="37.9" cy="34.3" r="0.65" fill="#FFFFFF" />

      {/* Geometric nose */}
      <path d="M28.8 47.6L32 51.5L35.2 47.6L32 46.2L28.8 47.6Z" fill="#0F172A" />
    </svg>
  );
}
