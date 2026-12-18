import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Inter AI Guru: BIEK Class XI-XII Questions in Urdu & English | BoardBrain",
  description: "Ask any Class XI-XII question and get a step-by-step explanation in English or Urdu, based on the BIEK syllabus.",
  alternates: { canonical: "/inter/guru" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
