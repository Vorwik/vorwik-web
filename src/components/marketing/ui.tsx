"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

type Variant = "marketing" | "quiet" | "ghost" | "link";
type Size = "default" | "sm" | "icon";

export interface MarketingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function MarketingButton({
  variant = "marketing",
  size = "default",
  className = "",
  type = "button",
  ...props
}: MarketingButtonProps) {
  const variantClass = `mk-btn-${variant}`;
  const sizeClass = size === "default" ? "" : `mk-btn-${size}`;
  return (
    <button
      type={type}
      className={`mk-btn ${variantClass} ${sizeClass} ${className}`.trim()}
      {...props}
    />
  );
}

export function MarketingDialog({
  open,
  onOpenChange,
  className = "demo-dialog",
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => onOpenChange(false)}
    >
      <div
        className={`relative shadow-xl ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close dialog"
          onClick={() => onOpenChange(false)}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#5A605C] hover:bg-[#EFECE4] hover:text-[#202522]"
        >
          <X className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
}
