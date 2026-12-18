import type { MetadataRoute } from "next";
import { allPaperPages } from "@/lib/paperPages";

const SITE_URL = "https://boardbrain.schoolos.com.pk";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/papers`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/inter`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/inter/past-papers`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
    ...[
      "/student", "/student/practice", "/student/past-papers", "/student/ustad", "/student/war-room",
      "/student/labs", "/student/numericals", "/student/radar", "/student/dual-cards",
      "/inter/practice", "/inter/daily", "/inter/plan", "/inter/guru", "/learn",
    ].map((path) => ({ url: `${SITE_URL}${path}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...allPaperPages().map((p) => ({ url: `${SITE_URL}/papers/${p.slug}`, changeFrequency: "monthly" as const, priority: 0.8 })),
  ];
}
