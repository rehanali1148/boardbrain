import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "5-Min Matric MCQ Blitz with Explanations: BSEK & AKU-EB | BoardBrain",
  description: "Practise real Class 9-10 board MCQs with a short explanation after every answer. Free, no sign-up.",
  alternates: { canonical: "/student/practice" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
