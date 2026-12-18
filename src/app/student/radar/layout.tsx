import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "High-Yield Topic Radar: Most Repeated Matric Board Questions | BoardBrain",
  description: "See which Class 9-10 topics come up most often in BSEK and AKU-EB board papers so you can revise smarter.",
  alternates: { canonical: "/student/radar" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
