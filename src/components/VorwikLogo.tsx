import React from "react";

interface VorwikLogoProps {
  size?: number;
  className?: string;
}

export function VorwikLogo({ size = 32, className = "" }: VorwikLogoProps) {
  return (
    <img
      src="/vorwik-logo.png"
      alt="VORWIK"
      width={size}
      height={size}
      className={`shrink-0 object-contain select-none ${className}`.trim()}
      style={{ width: size, height: size }}
    />
  );
}
