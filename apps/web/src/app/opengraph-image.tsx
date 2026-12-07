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
      <div style={{ fontSize: 40, color: "#8b95ff" }}>{APP_NAME}</div>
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
