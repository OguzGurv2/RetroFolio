import type { MetadataRoute } from "next";
import { OWNER } from "@/_config/owner";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: OWNER.siteUrl, lastModified: new Date(), changeFrequency: "monthly", priority: 1 }];
}
