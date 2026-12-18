import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "BIEK Inter Past Papers with Answers, Class XI & XII, All Groups | BoardBrain",
  description: "Free BIEK Karachi Inter past papers for Class XI and XII (Pre-Medical, Pre-Engineering, Commerce, Computer Science and more), with answers.",
  alternates: { canonical: "/inter/past-papers" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
