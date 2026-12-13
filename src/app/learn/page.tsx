"use client";
import {useEffect,useState} from "react";
import materials from "@/lib/akuMaterials.json";
import index from "@/lib/topicIndex.json";
import {getMe} from "@/lib/me";
import TopicStudy,{lookup} from "@/components/learn/TopicStudy";
import LearnCard from "@/components/learn/LearnCard";
import {videosFor} from "@/components/learn/VideoLessons";
import {visualFor} from "@/lib/visualLessons";
const input="w-full min-w-0 bg-slate-950 rounded-xl border border-slate-600 p-3 text-white text-base";
const unique=(a:string[])=>Array.from(new Set(a)).sort();
export default function Library(){
 const [format,F]=useState("All topics");
 const [grade,G]=useState(9), [aku,A]=useState(false), [subject,S]=useState("Physics"), [topic,T]=useState(""), [q,Q]=useState(""),[kind,K]=useState("All");
 useEffect(()=>{
  const me=getMe(), params=new URLSearchParams(location.search);
  const cls=Number(params.get("grade")||me?.cls||9);
  G([9,10,11,12].includes(cls)?cls:9);
  A((params.get("board")||me?.board)==="AKU-EB");
 },[]);
 const board=aku?"AKU-EB":grade>10?"BIEK":"BSEK",level=grade>10?"inter":"matric";
 const rows=index.filter(r=>r[0]===board&&r[1]===grade);
 const docs=aku?materials.filter(r=>r.g.includes(grade)):[];
 const subjects=unique([...rows.map(r=>String(r[2])),...docs.map(r=>r.s)]);
 const sub=subjects.includes(subject)?subject:subjects[0];
 const available=unique(rows.filter(r=>r[2]===sub).map(r=>String(r[3]))).filter(t=>t.toLowerCase().includes(q.trim().toLowerCase()));
 const formats=["All topics","With videos","Interactive charts","Related collections"];
 const matches=(t:string,f:string)=>f===formats[1]?(videosFor(level,sub,t).length>0||!!lookup(board,grade,sub,t)?.chapter):f===formats[3]?!!lookup(board,grade,sub,t)?.related:f===formats[2]?!!visualFor(sub,t):true;
 const topics=available.filter(t=>matches(t,format));
 const active=topics.includes(topic)?topic:topics.find(t=>visualFor(sub,t))||topics[0];
 const list=docs.filter(r=>r.s===sub);
 function reset(){T("");Q("");K("All");F("All topics")}
 return <div className="max-w-4xl space-y-5 mx-auto text-slate-100">
 <header className="flex justify-between gap-4 text-sm text-teal-300"><a href="/login">← Change profile</a><a href={aku&&grade>10?"https://examinationboard.aku.edu/learning-materials":grade>10?"/inter":"/student"}>{aku&&grade>10?"AKU-EB materials ↗":"Dashboard →"}</a></header>
 <div><p className="text-xs font-bold tracking-widest text-emerald-300">BOARDBRAIN / STUDY LIBRARY</p><h1 className="text-3xl font-bold mt-2">Explore a topic</h1><p className="text-sm text-slate-300 mt-2">Class {grade} · {board} · {grade>10?"HSSC":"SSC"} · Free study resources</p></div>
 <div className="grid gap-3 sm:grid-cols-3 rounded-2xl bg-slate-900 p-4">
 <label>Class<select aria-label="Class" className={input} value={grade} onChange={e=>{G(+e.target.value);reset()}}>{[9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label>
 <label>Board<select aria-label="Board" className={input} value={board} onChange={e=>{A(e.target.value==="AKU-EB");reset()}}><option>{grade>10?"BIEK":"BSEK"}</option><option>AKU-EB</option></select></label>
 <label>Subject<select aria-label="Subject" className={input} value={sub} onChange={e=>{S(e.target.value);reset()}}>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
 </div>
 {aku && <details key={grade+sub} open={!active} className="rounded-xl p-4 bg-sky-950/50 border border-sky-800"><summary className="cursor-pointer font-semibold text-sky-200">Official AKU-EB documents · {list.length}</summary>
 <p className="text-sm my-3">Check your exam year with your school. Some files cover both grades. <a className="underline" href="https://examinationboard.aku.edu/learning-materials" target="_blank" rel="noreferrer">Visit AKU-EB ↗</a></p>
 <select aria-label="Document type" className={input} value={kind} onChange={e=>K(e.target.value)}>{["All",...unique(list.map(d=>d.k))].map(k=><option key={k}>{k}</option>)}</select>
 <ul className="max-h-72 overflow-auto">{list.filter(r=>kind==="All"||r.k===kind).map(r=><li key={r.u} className="py-3 border-b border-slate-700"><a href={r.u} target="_blank" rel="noreferrer" className="text-sky-200 underline">{r.n} ↗</a>{r.both&&<span className="text-sm"> · Check grade</span>}</li>)}</ul>
 </details>}
 {aku&&grade>10&&<p className="text-sm text-slate-300">Selected 2025 syllabus topics for four STEM subjects. Videos are supplementary. Check the official documents above for your exam session.</p>}
 {rows.some(r=>r[2]===sub)&&<div className="grid gap-3 sm:grid-cols-2"><div className="flex flex-wrap gap-2 sm:col-span-2">{formats.map(f=><button key={f} type="button" aria-pressed={format===f} onClick={()=>{F(f);T("")}} className={"rounded-xl p-3 text-sm "+(format===f?"bg-teal-300 text-slate-950":"bg-slate-800 text-white")}>{f} ({available.filter(t=>matches(t,f)).length})</button>)}</div>
 <label>Search {sub}<input type="search" className={input} value={q} placeholder="Type a topic" onChange={e=>{Q(e.target.value);T("")}}/></label>
 <label>Topic<select aria-label="Topic" disabled={!topics.length} className={input} value={active||""} onChange={e=>T(e.target.value)}>{topics.map(t=><option key={t}>{t}</option>)}</select></label></div>}
 {active?<section key={[board,grade,sub,active].join("|")} className="space-y-4"><h2 className="text-xl font-bold">{active}</h2>
 {!videosFor(level,sub,active).length&&!lookup(board,grade,sub,active)?.chapter&&<p className="text-sm text-slate-300">No direct reference video yet.</p>}
 <TopicStudy entry={lookup(board,grade,sub,active)} topic={active} sub={sub} board={board} grade={grade}/>
 <LearnCard subject={sub} level={level} chapter={active}/>
 <a className="block text-teal-300 underline" target="_blank" rel="noreferrer" href={"https://www.khanacademy.org/search?page_search_query="+encodeURIComponent(sub+" "+active)}>Search Khan Academy for this topic ↗</a></section>:<p role="status">{format!=="All topics"?"No matches for this filter. Choose All topics.":q?"No matching topic. Try a shorter search.":"Use the board documents for this subject. Topic lessons are not available yet."}</p>}
 </div>
}
