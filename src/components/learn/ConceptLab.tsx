"use client";
import {useState} from "react";
import {visualFor} from "@/lib/visualLessons";

export default function ConceptLab({subject,chapter}:{subject:string;chapter:string}){
 const d=visualFor(subject,chapter);
 const [x,setX]=useState(3);
 const [pick,setPick]=useState(-1);
 if(!d)return null;
 const pts=Array.from({length:10},(_,i)=>d.calc(i+1));
 const max=Math.max(...pts);
 const y=(i:number)=>132-106*pts[i]/max;
 const fmt=(v:number)=>Number(v.toPrecision(3)).toLocaleString("en",{maximumFractionDigits:5});
 return <section className="space-y-4 rounded-2xl border border-teal-700 bg-gradient-to-br from-teal-950 to-slate-950 p-5">
 <div><p className="text-xs uppercase tracking-widest text-teal-300">Try it yourself</p>
 <h2 className="text-xl font-bold mt-1 text-white">{d.title}</h2>
 <p lang="ur" dir="rtl" className="text-teal-100 text-lg leading-9">{d.ur}</p></div>
 <div className="bg-slate-950/70 p-3 rounded-xl">
 <p className="font-semibold text-teal-200" aria-live="polite">{d.y} = {fmt(d.calc(x))}</p>
 <svg viewBox="0 0 344 160" role="img" aria-label={d.y+" against "+d.x} className="w-full max-h-60">
 {[0,.5,1].map(v=><g key={v}><path d={"M56 "+(132-v*106)+"h274"} stroke="#345161"/><text x="49" y={136-v*106} textAnchor="end" fill="#cbd5e1" fontSize="11">{fmt(v*max)}</text></g>)}
 <polyline points={pts.map((_,i)=>(58+i*30)+","+y(i)).join(" ")} fill="none" stroke="#2dd4bf" strokeWidth="2.4"/>
 {pts.map((v,i)=><g key={i}><circle cx={58+i*30} cy={y(i)} r={x===i+1?6:3} fill={x===i+1?"#fcd34d":"#5eead4"}/><text x={58+i*30} y="151" fill="white" fontSize="12" textAnchor="middle">{i+1}</text></g>)}
 </svg>
 <label className="block text-sm">{d.x} = {x}<input className="block w-full my-3 accent-amber-300" type="range" min={1} max={10} value={x} onChange={e=>setX(+e.target.value)}/></label>
 {subject!=="Biology" && subject!=="Botany" && <a className="text-sky-300 underline text-sm" target="_blank" rel="noopener noreferrer" href={"https://phet.colorado.edu/sims/html/"+d.sim+"/latest/"+d.sim+"_en.html"}>Open PhET simulation ↗</a>}
 </div>
 <p className="font-semibold">{d.question}</p>
 <div className="flex gap-2 flex-wrap">{d.answers.map((a,i)=><button key={a} aria-pressed={pick===i} className={"p-3 rounded-xl border "+(pick===i?"bg-teal-800 border-teal-200":"border-slate-600 bg-slate-900")} onClick={()=>setPick(i)}>{a}</button>)}</div>
 <div aria-live="polite">{pick>=0 && (pick===d.correct?<p className="text-emerald-200">Correct. {d.why} Now explain it in your own words.</p>:<p className="text-amber-200">Try again. {d.why}</p>)}</div>
 </section>
}
