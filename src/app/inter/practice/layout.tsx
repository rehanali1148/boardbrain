import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "BIEK Inter MCQ Practice with Explanations, Class XI-XII | BoardBrain",
  description: "Practise real BIEK Karachi Inter board MCQs for Class XI and XII, all groups, with explanations.",
  alternates: { canonical: "/inter/practice" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
