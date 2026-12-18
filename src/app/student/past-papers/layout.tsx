import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "Karachi Board & AKU-EB Past Papers with Answers, Class 9-10 | BoardBrain",
  description: "Free BSEK Karachi Board past papers and AKU-EB model papers for Class 9 and 10, with answers.",
  alternates: { canonical: "/student/past-papers" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
