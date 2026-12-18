import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    // "/student/ustad?" and "/inter/guru?" are the per-question "Ask the AI Guru" links (hundreds of
    // unique URLs, and the Matric Guru asks the AI on open). The plain pages stay crawlable.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/teacher/", "/login", "/student/ustad?", "/inter/guru?"] },
    sitemap: "https://boardbrain.schoolos.com.pk/sitemap.xml",
  };
}
