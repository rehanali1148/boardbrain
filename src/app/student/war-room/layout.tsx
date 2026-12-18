import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Board Exam War Room: Countdown, Must-Do Chapters & Mini Papers | BoardBrain",
  description: "Last-weeks board exam plan for Matric: exam countdown, must-do chapters, a 20-minute mini paper and a last-night revision sheet.",
  alternates: { canonical: "/student/war-room" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
