import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Step-by-Step Numericals for Matric Physics & Chemistry | BoardBrain",
  description: "Solve Class 9-10 board numericals step by step, or snap a photo of a question and get it worked out.",
  alternates: { canonical: "/student/numericals" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
