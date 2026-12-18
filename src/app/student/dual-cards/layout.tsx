import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Dual Study Cards: Matric Concepts in English & Urdu | BoardBrain",
  description: "Quick revision cards that explain Class 9-10 concepts side by side in English and Urdu.",
  alternates: { canonical: "/student/dual-cards" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
