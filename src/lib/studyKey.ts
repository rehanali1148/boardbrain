import {getMe} from "./me";

// Legacy unassigned histories stay in their original store, never assigned to a new child.
export function studyKey(base:string){
 const me=getMe();
 if(!me?.profileId || me.type!=="student") return base;
 let board=me.board || "BIEK";
 try { if(me.level==="matric") board=(localStorage.getItem("boardbrain_board") as typeof board)||board; } catch {}
 return [base,me.profileId,board,me.cls,me.group].join(":");
}

