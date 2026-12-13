import {test} from "node:test";
import assert from "node:assert/strict";
import {learnFor} from "../src/lib/resources";
import {retained, type AttemptRecord} from "../src/lib/learnerModel";
import {visualFor} from "../src/lib/visualLessons";
import topics from "../src/lib/topicIndex.json";
import docs from "../src/lib/akuMaterials.json";
test("the lesson example matches oscillation, not road speed",()=>{
 assert.match(learnFor("matric","Physics","Simple Harmonic Motion & Waves")?.example||"",/swing/i);
 assert.equal(visualFor("Physics","Waves")?.calc(4),8);
 assert.equal(visualFor("Physics","Electromagnetic Waves and Electronics"),undefined);
});
test("correct answers require separate questions and delayed evidence",()=>{
 const rows=Array.from({length:5},(_,i)=>({qid:String(i),chapter:"x",subject:"y",chosen:"A",isCorrect:true,at:1,ms:35000} as AttemptRecord));
 assert.equal(retained(rows,"y","x"),false);
 rows[4].at+=86400000;
 assert.equal(retained(rows,"y","x"),true);
 rows[4].qid="2";
 assert.equal(retained(rows,"y","x"),false);
});
test("study library separates school levels",()=>{
 for(const [b,g] of topics)assert.ok(b==="AKU-EB"||b===(+g<11?"BSEK":"BIEK"));
 for(const g of [9,10,11,12]){
 assert.ok(docs.some(r=>r.g.includes(g)&&r.s==="Physics"&&r.k==="Syllabus"));
 assert.ok(topics.some(r=>r[0]==="AKU-EB"&&r[1]===g&&r[2]==="Physics"));
 }
 for(const r of docs)assert.equal(new URL(r.u).origin,"https://examinationboard.aku.edu");
});

import atlas from "../src/lib/studyAtlas.json";
test("each topic has a source chart or three concept steps and consistent options",()=>{
 const entries=Object.entries(atlas);
 const keys=new Set(topics.map(row=>row.join("|")));
 assert.equal(entries.length,1812);
 for(const [id,d] of entries){
  assert.ok(keys.delete(id));
  if("steps" in d)assert.equal(d.steps.length,3);
  else assert.ok(Object.values(d.counts).every(n=>Number(n)>0));
  if("options" in d)assert.ok(d.options[d.answer]);
  if("chapter" in d)assert.equal(new URL(d.chapter[1]).hostname,"sabaq.pk");
  if("related" in d)assert.ok(["sabaq.pk","learnenglishteens.britishcouncil.org"].includes(new URL(d.related[1]).hostname));
 }
 assert.equal(keys.size,0);
});
