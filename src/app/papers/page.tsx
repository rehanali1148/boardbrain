import type { Metadata } from "next";
import Link from "next/link";
import { allPaperPages, boardLabel } from "@/lib/paperPages";
import type { Board } from "@/lib/boards";

export const metadata: Metadata = {
  title: "Matric Past Papers & Model Papers: BSEK Karachi & AKU-EB | BoardBrain",
  description:
    "Free Class 9 and 10 past papers and model papers for the Karachi Board (BSEK) and AKU-EB: Physics, Chemistry, Biology, Mathematics and Computer Science, with MCQ answers and an AI Guru.",
  alternates: { canonical: "/papers" },
};

export default function PapersIndex() {
  const pages = allPaperPages();
  const boards: Board[] = ["BSEK", "AKU-EB"];
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header className="border-b border-slate-800 pb-4">
        <h1 className="text-xl md:text-2xl font-bold text-white">Matric Past Papers &amp; Model Papers</h1>
        <p className="text-xs text-slate-300 mt-1">
          Class 9 and 10 papers for the Karachi Board (BSEK) and AKU-EB, free. Every question is sorted by chapter, MCQs have answers,
          and the AI Guru explains any question in English or Urdu.
        </p>
      </header>
      {boards.map((b) => {
        const list = pages.filter((p) => p.board === b);
        const groups = Array.from(new Set(list.map((p) => `${p.grade}|${p.subject}`)));
        return (
          <section key={b} className="space-y-3">
            <h2 className="text-base font-bold text-amber-300">{boardLabel(b)}</h2>
            {groups.map((g) => {
              const [grade, subject] = g.split("|");
              return (
                <div key={g} className="bg-[#10192D] border border-slate-800 rounded-2xl p-3 space-y-2">
                  <h3 className="text-sm font-bold text-white">Class {grade} {subject}</h3>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {list.filter((p) => `${p.grade}|${p.subject}` === g).map((p) => (
                      <Link key={p.slug} href={`/papers/${p.slug}`} className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-sky-300 hover:text-white">
                        {p.model ? `Model paper ${p.year}` : `${p.year}`}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
