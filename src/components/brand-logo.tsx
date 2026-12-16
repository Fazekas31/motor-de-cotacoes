import React from "react";

interface BrandLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
}

export function BrandLogo({ variant = "dark", size = "md" }: BrandLogoProps) {
  const iconSize = size === "sm" ? 28 : size === "lg" ? 40 : 34;
  const titleClass =
    size === "sm" ? "text-base" : size === "lg" ? "text-xl" : "text-lg";
  const textColor = variant === "light" ? "text-white" : "text-[#0F172A]";
  const subColor = variant === "light" ? "text-blue-200" : "text-[#475569]";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="40" height="40" rx="10" fill="#2563EB" />
        <path
          d="M20 7L31 11.5V19.8C31 26.7 26.3 32.6 20 34.5C13.7 32.6 9 26.7 9 19.8V11.5L20 7Z"
          fill="#1D4ED8"
          stroke="#93C5FD"
          strokeWidth="1.5"
        />
        <path
          d="M14.5 16.5L20 26.5L25.5 16.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="13" r="1.75" fill="#F97316" />
      </svg>
      <div className="flex flex-col leading-tight">
        <span className={`font-bold tracking-tight ${titleClass} ${textColor}`}>
          Veloce
        </span>
        <span className={`text-[11px] font-medium tracking-wide uppercase ${subColor}`}>
          Proteção Veicular
        </span>
      </div>
    </div>
  );
}
