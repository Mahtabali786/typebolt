import { APP_NAME } from "@typinglab/shared";

import { SHARE_IMAGE_SIZE, shareImage } from "@/features/seo/components/share-image";

/** The default social preview image, generated at build time. */
export const alt = `${APP_NAME}: typing tests, lessons and races`;
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return shareImage(
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ marginTop: 24, fontSize: 88, fontWeight: 700, lineHeight: 1.05 }}>
        Type with intent.
      </div>
      <div style={{ marginTop: 32, fontSize: 36, color: "#a1a1aa" }}>
        Typing tests · lessons · live races
      </div>
    </div>,
  );
}
