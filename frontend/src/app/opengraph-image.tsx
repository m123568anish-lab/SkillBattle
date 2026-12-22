import { ImageResponse } from "next/og";

export const alt = "Qubira — Learn. Build. Compete.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          color: "#F4F6FC",
          background: "#090B10",
          fontFamily: "Arial, sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -180,
            right: -100,
            width: 600,
            height: 600,
            borderRadius: 300,
            background: "radial-gradient(circle, rgba(91,140,255,0.2) 0%, rgba(9,11,16,0) 72%)",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 20, zIndex: 1 }}>
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <defs>
              <linearGradient id="brand" x1="7" y1="8" x2="57" y2="56">
                <stop stopColor="#8B7CFF" />
                <stop offset=".54" stopColor="#5B8CFF" />
                <stop offset="1" stopColor="#45D6E8" />
              </linearGradient>
            </defs>
            <path
              d="M22 6h16l20 20v12L40 56H24L6 38V22L22 6Zm1 10-11 11v9l14 14h13l11-11v-9L34 16H23Z"
              fill="url(#brand)"
              fillRule="evenodd"
            />
            <path d="m37 37 19 19" stroke="url(#brand)" strokeWidth="7" strokeLinecap="square" />
          </svg>
          <span style={{ fontSize: 34, fontWeight: 800, letterSpacing: "0.16em" }}>QUBIRA</span>
          <span
            style={{
              marginLeft: "auto",
              color: "#A89FFF",
              background: "rgba(139,124,255,0.12)",
              border: "1px solid rgba(139,124,255,0.32)",
              borderRadius: 999,
              padding: "10px 18px",
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: "0.14em",
            }}
          >
            COMPETITIVE LEARNING
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, zIndex: 1 }}>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "0.18em", color: "#45D6E8" }}>
            ENGINEERING CAREER PREPARATION
          </span>
          <div style={{ fontSize: 66, lineHeight: 1.06, fontWeight: 800, maxWidth: 980, letterSpacing: "-0.04em" }}>
            Master technical skills. Prove your readiness.
          </div>
          <div style={{ fontSize: 23, color: "#A3AEC2" }}>
            Coding battles · AI study roadmaps · Placement intelligence
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #253044",
            paddingTop: 24,
            color: "#718096",
            fontSize: 16,
            zIndex: 1,
          }}
        >
          <span>Learn. Build. Compete.</span>
          <span style={{ color: "#45D6E8", fontWeight: 700 }}>qubira.in</span>
        </div>
      </div>
    ),
    size,
  );
}
