import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allPaperPages, findPaperPage, boardLabel } from "@/lib/paperPages";

/** Public, search-indexable paper page: the whole paper as text, MCQ answers behind "Show answer". */
export const dynamicParams = false;

export function generateStaticParams() {
  return allPaperPages().map((p) => ({ slug: p.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const p = findPaperPage(params.slug);
  if (!p) return {};
  const mcqs = p.questions.filter((q) => q.section === "A").length;
  const description =
    `${p.title}: ${p.questions.length} questions${mcqs ? `, ${mcqs} MCQs with answers` : ""}, sorted by chapter. ` +
    "Free on BoardBrain, with an AI Guru that explains every question in English and Urdu.";
  return {
    title: `${p.title} | BoardBrain`,
    description,
    alternates: { canonical: `/papers/${p.slug}` },
    openGraph: { title: p.title, description, url: `/papers/${p.slug}`, type: "article", images: [{ url: "/og-boardbrain.png", width: 1200, height: 630 }] },
  };
}

const SECTION: Record<string, Record<string, string>> = {
  BSEK: { A: "Section A: Multiple Choice Questions", B: "Section B: Short Questions", C: "Section C: Long Questions" },
  "AKU-EB": { A: "Paper I: Multiple Choice Questions", B: "Paper II: Constructed-Response Questions (CRQs)", C: "Paper II: Extended-Response Questions (ERQs)" },
};

export default function PaperPage({ params }: { params: { slug: string } }) {
  const p = findPaperPage(params.slug);
  if (!p) notFound();
  const aku = p.board === "AKU-EB";
  const sections = (["A", "B", "C"] as const).map((s) => ({ s, qs: p.questions.filter((q) => q.section === s) })).filter((x) => x.qs.length);
  const related = allPaperPages().filter((x) => x.board === p.board && x.grade === p.grade && x.subject === p.subject && x.slug !== p.slug);
  const guru = (text: string) =>
    `/student/ustad?q=${encodeURIComponent(`Explain this ${p.title} question and how to answer it for full marks: ${text.slice(0, 500)}`)}`;

  return (
    <article className="max-w-4xl mx-auto space-y-5">
      <nav className="text-[11px] text-slate-400">
        <Link href="/papers" className="hover:text-white">Past &amp; model papers</Link> › {boardLabel(p.board)} › Class {p.grade} › {p.subject}
      </nav>
      <header className="border-b border-slate-800 pb-4 space-y-2">
        <h1 className="text-xl md:text-2xl font-bold text-white">{p.title}</h1>
        <p className="text-xs text-slate-300">
          {p.model
            ? `Official ${aku ? "AKU-EB" : "BSEK"} model paper: a sample of the exam pattern, not a past annual exam.`
            : `The BSEK Karachi Board SSC annual examination ${p.year}, Class ${p.grade} ${p.subject}, typed from the original paper.`}
          {aku && " AKU-EB publishes no answer key: the MCQ answers here were worked out by BoardBrain, and a few questions that are unclear in the paper itself are left out."}
        </p>
        <Link href="/student/past-papers" className="inline-block px-4 py-2 rounded-xl bg-brand-emerald text-slate-950 text-xs font-bold">
          Practise this paper free on BoardBrain
        </Link>
      </header>

      {sections.map(({ s, qs }) => (
        <section key={s} className="space-y-3">
          <h2 className="text-base font-bold text-amber-300">{SECTION[p.board][s]}</h2>
          {qs.map((q) => {
            const imageOnly = !!q.figure && q.options?.[0] === "Option A";
            return (
              <div key={q.id} className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-2 text-sm text-slate-100">
                <p className="text-[11px] text-slate-400">
                  Q{q.qno} • Chapter: {q.chapter}{q.marks && q.section !== "A" ? ` • ${q.marks} marks` : ""}
                </p>
                {!imageOnly && <p className="whitespace-pre-line">{q.text}</p>}
                {q.figure && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={q.figure} alt={`${p.title} question ${q.qno}`} loading="lazy" className="bg-white rounded-lg max-w-full" />
                )}
                {q.options && !imageOnly && (
                  <ol className="grid sm:grid-cols-2 gap-1 text-slate-200">
                    {q.options.map((o, i) => <li key={i}><b className="text-sky-300">{"ABCD"[i]}.</b> {o}</li>)}
                  </ol>
                )}
                <div className="flex flex-wrap gap-2 items-center pt-1">
                  {q.answer && (
                    <details className="text-xs">
                      <summary className="cursor-pointer text-emerald-300 font-bold">Show answer</summary>
                      <p className="mt-1">Correct option: <b>{q.answer}</b>{q.options && !imageOnly ? `: ${q.options["ABCD".indexOf(q.answer)]}` : ""}</p>
                    </details>
                  )}
                  <Link rel="nofollow" href={guru(imageOnly ? `${q.text}` : q.text)} className="text-[11px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 font-bold">
                    Explain with the AI Guru
                  </Link>
                </div>
              </div>
            );
          })}
        </section>
      ))}

      {related.length > 0 && (
        <section className="border-t border-slate-800 pt-4 space-y-2">
          <h2 className="text-sm font-bold text-white">More Class {p.grade} {p.subject} papers</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {related.map((r) => (
              <Link key={r.slug} href={`/papers/${r.slug}`} className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-sky-300 hover:text-white">
                {r.model ? `Model ${r.year}` : r.year}
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
