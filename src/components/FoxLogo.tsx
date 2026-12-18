import React from "react";

interface FoxLogoProps {
  className?: string;
}

/**
 * Custom geometric Origami-PDF Fox logo for CalkuPDF.
 * Combines a folded A4 paper sheet corner with a modern minimalist fox face
 * in Amber (#D97706 / #F59E0B) and Slate (#0F172A).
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
      {/* Rounded dark slate badge background */}
      <rect width="64" height="64" rx="14" fill="#0F172A" />

      {/* Left ear (origami fold) */}
      <path d="M14 14L28 24L18 34L14 14Z" fill="#D97706" />
      <path d="M14 14L22 24L18 34L14 14Z" fill="#F59E0B" />

      {/* Right ear (origami fold) */}
      <path d="M50 14L36 24L46 34L50 14Z" fill="#B45309" />
      <path d="M50 14L42 24L46 34L50 14Z" fill="#D97706" />

      {/* Forehead / A4 paper diamond */}
      <path d="M28 24H36L46 34L32 50L18 34L28 24Z" fill="#F59E0B" />

      {/* Left white paper cheek */}
      <path d="M18 34L32 50L24 44L18 34Z" fill="#FFFFFF" />
      {/* Right white paper cheek */}
      <path d="M46 34L32 50L40 44L46 34Z" fill="#F1F5F9" />

      {/* Crisp geometric inner paper crease */}
      <path d="M32 24L40 34L32 50L24 34L32 24Z" fill="#D97706" fillOpacity="0.35" />

      {/* Eyes */}
      <circle cx="25.5" cy="35" r="2.1" fill="#0F172A" />
      <circle cx="38.5" cy="35" r="2.1" fill="#0F172A" />

      {/* Nose */}
      <path d="M29.2 46.5L32 50L34.8 46.5L32 45.2L29.2 46.5Z" fill="#0F172A" />
    </svg>
  );
}
