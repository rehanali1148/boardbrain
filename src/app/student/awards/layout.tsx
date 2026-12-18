import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Awards & Badges for Study Streaks | BoardBrain",
  description: "Earn badges and keep a study streak while you prepare for your Matric board exams.",
  alternates: { canonical: "/student/awards" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
