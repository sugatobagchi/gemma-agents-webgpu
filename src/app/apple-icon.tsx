import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        fontSize: 62,
        background: "transparent",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 800,
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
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
    </div>,
    {
      ...size,
    },
  );
}
