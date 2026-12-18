import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Do-Raha Study Plan: Inter Board + MDCAT, ECAT, NET & FAST | BoardBrain",
  description: "One study plan for the BIEK Inter board exam and entry tests: MDCAT, ECAT, NUST NET and FAST.",
  alternates: { canonical: "/inter/plan" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
