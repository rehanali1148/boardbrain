import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Socratic AI Guru: Ask Any Matric Question in Urdu or English | BoardBrain",
  description: "Ask the BoardBrain AI Guru any Class 9-10 question and get a step-by-step explanation in English or Urdu, based on the BSEK and AKU-EB syllabus.",
  alternates: { canonical: "/student/ustad" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
