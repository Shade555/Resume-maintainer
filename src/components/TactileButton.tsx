"use client";

import React from "react";
import { playTactileClick } from "@/lib/ui/sound";

interface TactileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "amber" | "emerald" | "danger";
  size?: "sm" | "md" | "lg";
  led?: "emerald" | "amber" | "red" | "off";
  pressed?: boolean;
  sound?: "press" | "toggle" | "success" | "latch";
}

export function TactileButton({
  variant = "default",
  size = "md",
  led,
  pressed = false,
  sound = "press",
  className = "",
  onClick,
  children,
  ...props
}: TactileButtonProps) {
  const sizeClass =
    size === "sm"
      ? "px-3 py-1.5 text-xs rounded-lg"
      : size === "lg"
        ? "px-5 py-3 text-sm rounded-xl"
        : "px-4 py-2 text-xs sm:text-sm rounded-xl";

  const variantClass =
    variant === "amber"
      ? "skeuo-btn skeuo-btn-amber"
      : variant === "emerald"
        ? "skeuo-btn skeuo-btn-emerald"
        : variant === "danger"
          ? "skeuo-btn border-red-900/70 text-red-200 hover:text-red-100"
          : "skeuo-btn";

  const ledClass =
    led === "emerald"
      ? "led-jewel led-emerald"
      : led === "amber"
        ? "led-jewel led-amber"
        : led === "red"
          ? "led-jewel led-red"
          : led === "off"
            ? "led-jewel led-off"
            : "";

  return (
    <button
      {...props}
      data-pressed={pressed ? "true" : undefined}
      onClick={(e) => {
        if (!props.disabled) {
          playTactileClick(sound);
        }
        onClick?.(e);
      }}
      className={`${variantClass} ${sizeClass} ${className}`}
    >
      {led && <span className={ledClass} aria-hidden="true" />}
      {children}
    </button>
  );
}
