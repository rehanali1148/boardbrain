import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Matric Board Exam Prep for BSEK & AKU-EB, Free | BoardBrain",
  description: "Free Class 9 & 10 board exam prep for Karachi (BSEK) and AKU-EB students: daily plan, MCQ practice, past papers and an AI Guru in Urdu & English.",
  alternates: { canonical: "/student" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
