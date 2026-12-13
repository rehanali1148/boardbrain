"use client";
import {useState} from "react";
import atlas from "@/lib/studyAtlas.json";
import Clip from "./RevisionClip";

type Entry={
 counts?:Record<string,number>; steps?:string[]; source?:string;
 question?:string; options?:string[]; answer?:number; why?:string;
 chapter?:string[]; related?:string[];
};
export function lookup(board:string,grade:number,sub:string,t:string){
 return (atlas as unknown as Record<string,Entry>)[[board,grade,sub,t].join("|")];
}
export default function TopicStudy({entry:e,topic,sub,grade,board}:{entry:Entry;topic:string;sub:string;grade:number;board:string}){
 const [choice,pick]=useState(-1);
 const [expanded,expand]=useState(false);
 const [step,setStep]=useState(0);
 const bars=Object.entries(e.counts||{}).sort(([a],[b])=>b.localeCompare(a));
 const peak=Math.max(...bars.map(r=>r[1]),1);
 const q=[topic,sub,"Class",grade,board==="AKU-EB"?"AKU-EB":"Sindh Board","lecture"].join(" ");
 const link="block text-teal-200 underline py-2";
 const frames=e.steps||[...(e.question?[e.question,...(e.options?[e.options.map((s,i)=>"ABCD"[i]+". "+s).join("   "), "Practice key · "+e.options[e.answer!],...(e.why?[e.why]:[])]:["Give one key idea and explain it in your own words."])]:[]), "Questions in this collection", ...Array.from({length:Math.ceil(bars.length/5)},(_,i)=>bars.slice(i*5,i*5+5).map(([year,n])=>year+"   ·   "+n).join("\n"))];
 return <>
 <div className="rounded-2xl bg-slate-900 p-4">
 {e.chapter&&<a className={link} target="_blank" rel="noreferrer" href={e.chapter[1]}>Sabaq video chapter · {e.chapter[0]} ↗</a>}
 {e.related&&<a className={link} target="_blank" rel="noreferrer" href={e.related[1]}>Related video collection · {e.related[0]} ↗</a>}
 <a className={link} target="_blank" rel="noreferrer" href={"https://www.youtube.com/results?search_query="+encodeURIComponent(q)}>Search YouTube for this lesson ↗</a>
 <p className="text-xs text-slate-300">Search results are external and unreviewed. Check your syllabus before studying.</p>
 </div>
 <section className="bg-slate-900 rounded-2xl p-4 space-y-3">
 {e.steps&&<><h3 className="font-bold text-teal-200">Step-by-step revision</h3>
 {e.steps.slice(0,step+1).map((x,i)=><div key={i}>{i>0&&<div className="text-center text-teal-300">↓</div>}<div className="bg-teal-950 p-3 rounded-lg">{i+1}. {x}</div></div>)}
 <button type="button" className="p-3 rounded-lg bg-teal-800" onClick={()=>setStep((step+1)%3)}>{step===2?"Start again":"Reveal next step"}</button></>}
 {bars.length>0&&<><h3 className="font-bold text-sky-200">Questions in this collection</h3>
 <p className="text-xs text-slate-300">Counts reflect available papers only. They do not predict future marks.</p>
 {bars.slice(0,expanded?bars.length:5).map(([year,n])=><div key={year} className="flex gap-2 items-center text-sm"><span className="w-24">{year}</span><div className="flex-1"><div className="h-3 bg-sky-400 rounded-sm" style={{width:n/peak*100+"%"}}/></div><strong>{n}</strong></div>)}
 {bars.length>5&&<button type="button" onClick={()=>expand(!expanded)} className="text-teal-300 py-2">{expanded?"Show fewer years":"All years"}</button>}</>}
 <Clip title={topic} frames={frames}/>
 </section>
 {e.question&&<section className="bg-slate-900 rounded-2xl p-4 space-y-3">
 <p className="text-xs text-sky-200">Practice · {e.source}</p><p dir="auto" className="leading-8 whitespace-pre-line">{e.question}</p>
 {e.options?.map((o,i)=><button type="button" key={i} aria-pressed={choice===i} onClick={()=>pick(i)} className={"block w-full p-3 rounded-xl text-start "+(choice===i?"bg-teal-800":"bg-slate-800")}><b>{"ABCD"[i]} · </b><bdi>{o}</bdi></button>)}
 {choice>=0&&<div role="status">{choice===e.answer?"Matches the practice key.":"Try again. Check the wording."} {choice===e.answer&&e.why}</div>}
 <p className="text-xs text-slate-400">Teacher review pending. Confirm disputed answers with your teacher.</p>
 </section>}
 </>;
}
