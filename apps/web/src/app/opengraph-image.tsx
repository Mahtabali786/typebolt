import { APP_NAME } from "@typinglab/shared";
import { ImageResponse } from "next/og";

/** The default social preview image, generated at build time. */
export const alt = `${APP_NAME}: typing tests, lessons and races`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 96,
        background: "#0c0c10",
        color: "#f8f8f4",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          fontSize: 52,
          fontWeight: 800,
          fontStyle: "italic",
        }}
      >
        <svg width="64" height="64" viewBox="0 0 64 64">
          <path d="M14 10H33L29 20H10Z" fill="#f8f8f4" />
          <path d="M36 10H56L52 20H45L40 31H49L25 58L31 38H22L32 20Z" fill="#facc15" />
        </svg>
        <div style={{ display: "flex" }}>
          <span style={{ color: "#f8f8f4" }}>Type</span>
          <span style={{ color: "#facc15" }}>Bolt</span>
        </div>
      </div>
      <div style={{ marginTop: 24, fontSize: 88, fontWeight: 700, lineHeight: 1.05 }}>
        Type with intent.
      </div>
      <div style={{ marginTop: 32, fontSize: 36, color: "#a1a1aa" }}>
        Typing tests · lessons · live races
      </div>
    </div>,
    size,
  );
}
