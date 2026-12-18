import type { Metadata } from "next";

// Own title + canonical for this page (the page itself is a client component and cannot export metadata).
export const metadata: Metadata = {
  title: "15-Mark Lab Arena: Matric Practical Exam Prep | BoardBrain",
  description: "Prepare for the 15-mark Class 9-10 practical exam: experiments, viva questions and lab steps for Physics, Chemistry and Biology.",
  alternates: { canonical: "/student/labs" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
