import { ImageResponse } from "next/og";

export const alt = "Gemma — Local AI";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          fontSize: 128,
          fontWeight: 800,
          backgroundImage: "linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)",
          backgroundClip: "text",
          color: "transparent",
          display: "flex",
          whiteSpace: "nowrap",
          ...({
            "-webkit-background-clip": "text",
          } as React.CSSProperties),
        }}
      >
        &lt;SB /&gt;
      </div>
      <div
        style={{
          marginTop: 32,
          fontSize: 56,
          fontWeight: 700,
          color: "#f8fafc",
          letterSpacing: "-0.02em",
        }}
      >
        Gemma — Local AI
      </div>
      <div
        style={{
          marginTop: 16,
          fontSize: 28,
          color: "#94a3b8",
          maxWidth: 800,
          textAlign: "center",
          lineHeight: 1.4,
        }}
      >
        A Gemini-style chat interface powered by local Gemma on WebGPU
      </div>
    </div>,
    {
      ...size,
    },
  );
}
