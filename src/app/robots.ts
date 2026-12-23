import type { MetadataRoute } from "next";
import { OWNER } from "@/_config/owner";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${OWNER.siteUrl}/sitemap.xml` };
}
