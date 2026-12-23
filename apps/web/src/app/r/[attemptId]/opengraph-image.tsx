import { APP_NAME } from "@typinglab/shared";
import { notFound } from "next/navigation";

import { SHARE_IMAGE_SIZE, shareImage } from "@/features/seo/components/share-image";

import { loadCard } from "./load-card";

/**
 * The preview of a shared result: the score itself. The typist's name is in the link's title
 * instead, because a name can be in any script and the image has one font.
 */
export const alt = `A typing test result on ${APP_NAME}`;
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

export default async function ResultImage({ params }: { params: Promise<{ attemptId: string }> }) {
  const card = await loadCard((await params).attemptId);
  if (!card) notFound();
  return shareImage(
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 24, marginTop: 24 }}>
        <span style={{ fontSize: 220, fontWeight: 800, lineHeight: 1, color: "#facc15" }}>
          {String(Math.round(card.wpm))}
        </span>
        <span style={{ fontSize: 72, fontWeight: 700 }}>wpm</span>
      </div>
      <div style={{ display: "flex", marginTop: 24, fontSize: 44, color: "#a1a1aa" }}>
        {`${card.accuracy.toFixed(1)}% accuracy · ${String(Math.round(card.consistency))}% consistency`}
      </div>
    </div>,
    // A result can be unshared at any time: don't keep its picture.
    { headers: { "Cache-Control": "no-store" } },
  );
}
