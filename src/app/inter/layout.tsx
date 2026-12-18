import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Inter (Class XI-XII) BIEK Karachi Board Prep, Free | BoardBrain",
  description: "Free Class XI and XII prep for BIEK Karachi: past papers for all groups, MCQ practice, Daily 10, a study plan and an AI Guru in Urdu & English.",
  alternates: { canonical: "/inter" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
