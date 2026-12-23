import type { MetadataRoute } from "next";
import { OWNER } from "@/_config/owner";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: OWNER.seoTitle, short_name: OWNER.name, start_url: "/", display: "standalone", theme_color: "#07120d", background_color: "#020a06",
    icons: [192, 512].map((s) => ({ src: `/icons/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png" })),
  };
}
