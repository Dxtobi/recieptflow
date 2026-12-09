import React from "react";

/**
 * One divider for every surface: light gray, 80% of the container width,
 * centred. Used instead of full-width borders between sections and rows.
 */
export default function Divider({ className = "" }: { className?: string }) {
  return (
    <div
      role="separator"
      className={`mx-auto h-px w-4/5 rounded-full ${className}`}
      style={{ background: "var(--line)" }}
    />
  );
}
