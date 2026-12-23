import { ImageResponse } from "next/og";
import type { ReactNode } from "react";

/**
 * Social preview images: the TypeBolt mark above whatever the image is about. Pass one column
 * box, not a fragment: the image renderer lays a fragment's children out in a row.
 */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

export function shareImage(children: ReactNode, init: { headers?: Record<string, string> } = {}) {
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
      {children}
    </div>,
    { ...SHARE_IMAGE_SIZE, ...init },
  );
}
