"use client";

import { useId, type ReactNode } from "react";

const palettes = {
  arena: ["#261530", "#ec5955", "#ffcd73"],
  learn: ["#082537", "#139e94", "#a9f6ca"],
  home: ["#151739", "#7167dc", "#ffd296"],
};

export const primary =
  "q-action-main inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#a9cdff] px-5 py-3 text-sm font-bold text-[#141622] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
export const secondary =
  "q-action-outline inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-black/20 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15";

export default function Horizon({
  tone,
  label,
  title,
  children,
}: {
  tone: keyof typeof palettes;
  label: string;
  title: ReactNode;
  children: ReactNode;
}) {
  const id = useId().replace(/:/g, "");
  const [base, sky, sun] = palettes[tone];
  return (
    <section
      style={{ backgroundColor: base }}
      className="q-illustration relative isolate overflow-hidden rounded-[26px] border border-white/10 text-white"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 540 320"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-y-0 right-0 -z-10 h-full w-full opacity-30 sm:w-[54%] sm:opacity-100"
      >
        <defs>
          <linearGradient id={id + "sky"} x2="0" y2="1">
            <stop stopColor={base} />
            <stop offset=".54" stopColor={sky} />
            <stop offset="1" stopColor={sun} />
          </linearGradient>
          <linearGradient id={id + "veil"}>
            <stop stopColor={base} />
            <stop offset=".64" stopColor={base} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path fill={"url(#" + id + "sky)"} d="M0 0h540v320H0z" />
        {Array.from({ length: 31 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 157) % 540}
            cy={12 + ((i * i * 13) % 105)}
            r={i % 4 === 0 ? 1.5 : 0.75}
            fill="white"
            opacity=".65"
          />
        ))}
        <circle cx="325" cy="148" r="107" fill={sun} opacity=".14" />
        <circle cx="325" cy="148" r="83" fill={sun} />
        <path d="M0 211L152 92l82 90 36-21 76 36 94-96 100 76v143H0" fill={base} opacity=".44" />
        <path d="M0 222l111-63 120 58 49-23 68 29 114-75 78 39v133H0" fill={base} opacity=".75" />
        <path fill="#0b1024" d="M0 232l110-27 72 43 76-17 44-50 43-8 58 65 60-12 77-52v146H0" />
        {tone === "arena" ? (
          <g transform="translate(326 132)" stroke="#1c1227" strokeWidth="5">
            {[-1, 1].map((n) => (
              <g key={n} transform={"rotate(" + n * 44 + ")"}>
                <path d="M0-78L10-55 6 31H-6L-10-55Z" fill="white" />
                <path d="M0-64V27" stroke="#f77b5e" />
                <path d="M-24 29H24M0 29V59" strokeWidth="10" />
                <circle cy="60" r="6" />
              </g>
            ))}
          </g>
        ) : (
          <path d="M315 181V80l52 13-52 20" stroke="#111329" strokeWidth="5" fill={sky} />
        )}
        <path
          d="M175 320Q220 273 340 260T335 224Q302 218 325 188"
          fill="none"
          stroke={sun}
          strokeDasharray="6 7"
          strokeWidth="3"
        />
        <path fill={"url(#" + id + "veil)"} d="M0 0h540v320H0z" />
      </svg>
      <div className="p-6 sm:w-[66%] sm:p-9 lg:p-10">
        <p className="mb-3 text-xs font-bold uppercase tracking-[.18em]" style={{ color: sun }}>
          {label}
        </p>
        <h1 className="break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl xl:text-5xl">
          {title}
        </h1>
        {children}
      </div>
    </section>
  );
}
