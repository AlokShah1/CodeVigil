import React, { useId } from "react";
import { statusLabel } from "../lib/format.js";

const PHASE_LEVEL = {
  queued: 18,
  retrieving_files: 36,
  scanning_secrets: 56,
  checking_dependencies: 74,
  checking_configurations: 90,
  completed: 100,
  partial: 100,
};

const PHASE_STEP = {
  queued: 1,
  retrieving_files: 2,
  scanning_secrets: 3,
  checking_dependencies: 4,
  checking_configurations: 5,
};

export function ScanWaveLoader({ status = "queued", note = "" }) {
  const clipId = useId();
  const gradId = useId();
  const level = PHASE_LEVEL[status] ?? 22;
  const step = PHASE_STEP[status];
  // Circle interior spans y = 8..152 (height = 144)
  const fillTopY = 152 - (144 * level) / 100;

  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-line bg-surfaceCard/80 px-5 py-6 text-center"
      role="status"
      aria-live="polite"
      aria-label={`Scan status: ${statusLabel(status)}`}
    >
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
          <defs>
            <clipPath id={clipId}>
              <circle cx="80" cy="80" r="70" />
            </clipPath>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--brand-primary)" />
              <stop offset="100%" stopColor="var(--brand-hover)" />
            </linearGradient>
          </defs>

          {/* Vessel background */}
          <circle cx="80" cy="80" r="70" fill="var(--surface-raised)" />

          {/* Clipped liquid waves */}
          <g clipPath={`url(#${clipId})`}>
            <g
              style={{
                transform: `translateY(${fillTopY.toFixed(1)}px)`,
                transition: "transform 700ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              {/* Back wave crest in warm complementary gold */}
              <path
                className="scan-wave-back"
                d="M 0 0 Q 25 -10 50 0 T 100 0 T 150 0 T 200 0 T 250 0 T 300 0 T 350 0 T 400 0 L 400 180 L 0 180 Z"
                fill="var(--gold-accent)"
                fillOpacity="0.52"
              />
              {/* Front wave body in primary wine gradient */}
              <path
                className="scan-wave-front"
                d="M 0 4 Q 25 13 50 4 T 100 4 T 150 4 T 200 4 T 250 4 T 300 4 T 350 4 T 400 4 L 400 180 L 0 180 Z"
                fill={`url(#${gradId})`}
                fillOpacity="0.94"
              />
            </g>
          </g>

          {/* Outer gold-tinted ring */}
          <circle
            cx="80"
            cy="80"
            r="70"
            fill="none"
            stroke="var(--gold-accent)"
            strokeOpacity="0.55"
            strokeWidth="2"
          />
        </svg>

        {/* Centered high-contrast phase readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <div className="rounded-full border border-line bg-panel/95 px-3 py-1 shadow-sm">
            <span className="font-mono text-xs font-semibold text-ink">
              {step ? `Phase ${step}/5` : statusLabel(status)}
            </span>
          </div>
        </div>
      </div>

      <p className="mt-3 text-sm font-semibold text-ink">{statusLabel(status)}</p>
      <p className="mt-1 max-w-xs text-xs text-muted">{note || "Working on your scan..."}</p>
    </div>
  );
}
