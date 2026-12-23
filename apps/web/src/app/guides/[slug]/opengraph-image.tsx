import { notFound } from "next/navigation";

import { guideCover, IMAGE_COLORS } from "@/features/seo/components/guide-covers";
import { SHARE_IMAGE_SIZE, shareImage } from "@/features/seo/components/share-image";
import { guide, GUIDE_SLUGS } from "@/features/seo/guides";

/** A guide's sharing image: its heading and its drawing, made at build time. */
export const alt = "A TypeBolt typing guide";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return GUIDE_SLUGS.map((slug) => ({ slug }));
}

export default async function GuideImage({ params }: { params: Promise<{ slug: string }> }) {
  const page = guide((await params).slug);
  if (!page) notFound();
  return shareImage(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 32,
      }}
    >
      <div style={{ display: "flex", width: 520, fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>
        {page.heading}
      </div>
      <div style={{ display: "flex", transform: "scale(1.35)", marginRight: 56 }}>
        {guideCover(page.path, { colors: IMAGE_COLORS })}
      </div>
    </div>,
  );
}
