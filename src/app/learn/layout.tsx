import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Watch & Learn: Chapter Video Lessons for Matric & Inter | BoardBrain",
  description: "Checked video lessons for every chapter of Class 9-12 science and maths, played inside BoardBrain.",
  alternates: { canonical: "/learn" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
