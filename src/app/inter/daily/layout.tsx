import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Daily 10: Ten BIEK Inter MCQs a Day | BoardBrain",
  description: "Ten real BIEK Class XI-XII MCQs every day with explanations. Build a streak before your Inter board exams.",
  alternates: { canonical: "/inter/daily" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
