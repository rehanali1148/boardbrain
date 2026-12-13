"use client";
import {useEffect,useRef,useState} from "react";

// Draw the same study material as a silent, replayable clip on the device.
export default function RevisionClip({title,frames}:{title:string;frames:string[]}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [playing,setPlaying]=useState(false);
 const [url,setUrl]=useState("");
 const [note,setNote]=useState("");
 const deck=useRef(frames);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 useEffect(()=>{
  if(!playing)return;
  const c=canvas.current!,ctx=c.getContext("2d")!;
  let recorder:MediaRecorder|undefined,stream:MediaStream|undefined;
  let cancelled=false;
  const chunks:Blob[]=[];
  const slides:string[][]=[];
  function lines(text:string,size:number){
   ctx.font="bold "+size+"px Arial";
   const result:string[]=[];
   for(const p of text.split("\n")){
    let line="";
    for(const word of p.split(/\s+/)){
     if(ctx.measureText(line+" "+word).width>646&&line){result.push(line);line=""}
     line+=(line?" ":"")+word;
    }
    if(line)result.push(line);
   }
   return result;
  }
  for(const text of deck.current){
   const parts=lines(text,34);
   for(let i=0;i<parts.length;i+=7)slides.push(parts.slice(i,i+7));
  }
  const heading=lines(title,31);
  function draw(i:number,f:number){
   ctx.fillStyle="#08172e";ctx.fillRect(0,0,720,720);
   ctx.textAlign="center";
   ctx.fillStyle="#67e8f9";ctx.font="bold 23px Arial";
   ctx.fillText("BOARDBRAIN    /    "+(i+1)+" of "+slides.length,360,58);
   ctx.font="bold 31px Arial";ctx.fillStyle="#c7d2fe";
   heading.forEach((l,j)=>ctx.fillText(l,360,116+j*44,650));
   ctx.font="bold 34px Arial";ctx.fillStyle="#ffffff";
   slides[i].forEach((l,j)=>ctx.fillText(l,360,408+(j-(slides[i].length-1)/2)*56,650));
   ctx.fillStyle="#5eead4";ctx.fillRect(32,664,656*(i+f)/slides.length,10);
  }
  draw(0,0);
  try{
   stream=c.captureStream(10);
   recorder=new MediaRecorder(stream,{videoBitsPerSecond:600000});
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   recorder.onstop=()=>{
    if(!cancelled&&chunks.length)setUrl(URL.createObjectURL(new Blob(chunks,{type:chunks[0].type})));
    stream?.getTracks().forEach(t=>t.stop());
    if(!cancelled)setPlaying(false);
   };
   recorder.start();
  }catch{recorder=undefined;setNote("Live preview only on this browser.")}
  let i=0,elapsed=0;
  const timer=setInterval(()=>{
   if(document.hidden)return;
   const duration=35+slides[i].length*13;
   draw(i,++elapsed/duration);
   if(elapsed>=duration){
    elapsed=0;
    if(++i>=slides.length){
     clearInterval(timer);
     if(recorder?.state==="recording")recorder.stop();
     else setPlaying(false);
    }
   }
  },100);
  return ()=>{cancelled=true;clearInterval(timer);if(recorder?.state==="recording")recorder.stop();stream?.getTracks().forEach(t=>t.stop())};
 },[playing,title]);
 return <div className="pt-3 border-t border-slate-700">
 {url?<video aria-label="Revision clip" className="w-full max-w-md mx-auto" playsInline controls src={url}/>:<>
 <canvas className={playing?"w-full max-w-md mx-auto":"hidden"} width={720} height={720} ref={canvas} aria-label="Silent revision clip"/>
 <button type="button" className="py-3 text-teal-200 font-semibold" onClick={()=>setPlaying(!playing)}>{playing?"Stop clip":"▶ Play silent revision clip"}</button>
 <p className="text-xs text-slate-300">{note||"Created on this device from the study card. Keep this tab open for replay."}</p></>}
 </div>
}
