import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/teacher/", "/login"] },
    sitemap: "https://boardbrain.schoolos.com.pk/sitemap.xml",
  };
}
