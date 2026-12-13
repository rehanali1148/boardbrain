"use client";
/**
 * The welcome screen: "Are you a student or a teacher?" -> name, class, board/group, school (optional) -> straight into
 * the right board. No password and no account; the details stay on this device (lib/me.ts).
 */
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowLeft, GraduationCap, Presentation, Lock } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { BOARDS, type Board } from "@/lib/boards";
import { INTER_GROUPS, type InterGroup } from "@/lib/inter/inter";
import { setLevel } from "@/lib/inter/useInter";
import { getMe, saveMe, clearMe, firstName, type Me } from "@/lib/me";

type Cls = 9 | 10 | 11 | 12;
const CLASSES: { c: Cls; label: string; sub: string }[] = [
  { c: 9, label: "Class 9", sub: "Matric" },
  { c: 10, label: "Class 10", sub: "Matric" },
  { c: 11, label: "Class XI", sub: "Inter Part I" },
  { c: 12, label: "Class XII", sub: "Inter Part II" },
];
const BOARD_LABEL: Record<Board, string> = { BSEK: "BSEK (Karachi Board)", "AKU-EB": "AKU-EB (Aga Khan Board)" };

const chip = (on: boolean, tone: "emerald" | "sky" | "amber" = "emerald") =>
  `px-3 py-2 rounded-xl text-sm font-bold border transition-all ${
    on
      ? tone === "sky"
        ? "bg-sky-400 text-slate-950 border-sky-300"
        : tone === "amber"
        ? "bg-brand-amber text-slate-950 border-amber-300"
        : "bg-brand-emerald text-slate-950 border-emerald-300"
      : "bg-slate-900/80 text-slate-200 border-slate-700 hover:border-slate-500"
  }`;
const input =
  "w-full bg-[#131D33] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-emerald";

export default function Welcome() {
  const router = useRouter();
  const { switchRole, setBoard, isLoading } = useAuth();
  const [profiles, setProfiles] = useState<Me[]>([]);
  const [saved, setSaved] = useState<Me | null>(null);
  const [step, setStep] = useState<"who" | "details">("who");
  const [type, setType] = useState<"student" | "teacher">("student");
  const [name, setName] = useState("");
  const [cls, setCls] = useState<Cls | 0>(0);
  const [board, setBoardPick] = useState<Board>("BSEK");
  const [akuSenior, setAkuSenior] = useState(false);
  const [group, setGroup] = useState<InterGroup>("Pre-Engineering");
  const [college, setCollege] = useState("");
  const [teachLevel, setTeachLevel] = useState<"matric" | "inter">("matric");
  const [subject, setSubject] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    try {
      const items=JSON.parse(localStorage.getItem("bb_profiles")||"[]");
      if(Array.isArray(items))setProfiles(items.filter(v=>v?.profileId && v.type==="student" && typeof v.name==="string"));
    } catch {}
    const m = getMe();
    setSaved(m);
    if (m) {
      setType(m.type);
      setName(m.name);
      if (m.cls) setCls(m.cls);
      setAkuSenior(m.level==="inter" && m.board==="AKU-EB");
      if (m.board) setBoardPick(m.board);
      if (m.group) setGroup(m.group);
      setCollege(m.college || "");
      setTeachLevel(m.level);
      setSubject(m.subject || "");
    }
  }, []);

  /** Open the right board for this profile. */
  const enter = async (m: Me, staffPin?: string) => {
    if (m.level === "inter") {
      setLevel("inter");
      if(m.type==="student" && m.board==="AKU-EB"){
        router.push("/learn?board=AKU-EB&grade="+m.cls);
        return;
      }
      try {
        const prev = JSON.parse(localStorage.getItem("boardbrain_inter") || "null") || {};
        localStorage.setItem("boardbrain_inter", JSON.stringify({ cls: m.cls === 12 ? 12 : m.cls === 11 ? 11 : prev.cls || 11, group: m.group || prev.group || "Pre-Engineering" }));
      } catch {
        /* storage blocked */
      }
      if (m.type === "teacher") {
        // Inter teachers get the teacher tools, starting with the BIEK paper generator
        await switchRole("teacher");
        router.push("/teacher/inter-paper");
        return;
      }
      router.push("/inter");
      return;
    }
    setLevel("matric");
    if (m.board) setBoard(m.board);
    if (m.type === "teacher") {
      // Teacher tools are open to every teacher (daily limits on the server); a staff PIN, if typed, must be right.
      await switchRole("teacher", staffPin); // throws on a wrong PIN
      router.push("/teacher");
      return;
    }
    await switchRole(m.cls === 9 ? "student_09" : "student_10");
    router.push("/student");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const n = name.trim().replace(/\s+/g, " ").slice(0, 60);
    if (n.length < 2) return setErr("Please write your name.");
    let m: Me;
    if (type === "student") {
      if (!cls) return setErr("Please choose your class.");
      const level = cls >= 11 ? "inter" : "matric";
      m = { type, name: n, profileId:saved?.profileId || crypto.getRandomValues(new Uint32Array(4)).join("-"), level, cls, college: college.trim().slice(0, 80) || undefined, ...(level === "inter" ? (akuSenior ? {board:"AKU-EB" as const} : { group }) : { board }) };
    } else {
      m = { type, name: n, level: teachLevel, college: college.trim().slice(0, 80) || undefined, subject: subject.trim().slice(0, 40) || undefined, ...(teachLevel === "matric" ? { board } : { group }) };
    }
    if(m.type==="student" && m.profileId){
      // Store only the display name and study settings for the local picker.
      const next=[{...m,college:undefined}, ...profiles.filter(p=>p.profileId!==m.profileId)];
      try{localStorage.setItem("bb_profiles",JSON.stringify(next));setProfiles(next)}catch{}
    }
    saveMe(m);
    try {
      await enter(m, type === "teacher" && teachLevel === "matric" && pin.trim() ? pin.trim() : undefined);
    } catch (e2: any) {
      const msg = String(e2?.message || "");
      setErr(msg.includes("STAFF_PIN_WRONG") ? "That staff PIN is not correct. Leave it empty to continue without it." : "Could not open the teacher tools. Check your connection and try again.");
    }
  };

  const others=profiles.filter(p=>p.profileId!==saved?.profileId);
  const chooser=others.length>0 && <div className="space-y-2">
    <p className="text-xs text-slate-300">Students on this device · anyone using the device can switch</p>
    {others.map(p=><div key={p.profileId} className="flex gap-2">
      <button type="button" className="flex-1 rounded-xl bg-slate-800 p-3 text-sm text-white" onClick={()=>{saveMe(p);location.assign("/login")}}>{firstName(p.name)} · {p.cls} · {p.board||"BIEK"}</button>
      <button className="text-xs text-sky-300" type="button" onClick={()=>{
        const next=profiles.filter(v=>v.profileId!==p.profileId);
        localStorage.setItem("bb_profiles",JSON.stringify(next)); setProfiles(next)
      }}>Hide</button>
    </div>)}
  </div>;
  // Returning visitor: one tap back in
  if (saved && step === "who") {
    return (
      <div className="space-y-3">
        <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/50 to-slate-900 border border-emerald-500/30 text-center">
          <p className="text-sm text-slate-300">Welcome back,</p>
          <p className="text-xl font-black text-white">{firstName(saved.name)}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            {saved.type === "teacher" ? "Teacher" : saved.cls ? CLASSES.find((c) => c.c === saved.cls)?.label : ""}
            {saved.level === "inter" && saved.board==="AKU-EB" ? " • AKU-EB HSSC" : saved.level === "inter" ? ` • Inter (BIEK)${saved.group ? ` • ${saved.group}` : ""}` : saved.board ? ` • ${saved.board}` : ""}
            {saved.college ? ` • ${saved.college}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => enter(saved).catch(() => setErr("Could not open. Please try again."))}
          disabled={isLoading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-brand-amber to-brand-emerald font-bold text-slate-950 text-sm flex items-center justify-center gap-2"
        >
          Continue <ArrowRight className="w-4 h-4" />
        </button>
        <div className="flex justify-between text-[11px]">
          <button type="button" onClick={() => setStep("details")} className="text-sky-400 underline">
            Change my details
          </button>
          <button
            type="button"
            onClick={() => {
              clearMe();
              setAkuSenior(false);
              setSaved(null);
              setName("");
              setCls(0);
              setCollege("");
            }}
            className="text-slate-400 underline"
          >
            Not {firstName(saved.name)}? Start fresh
          </button>
        </div>
        {chooser}
        {err && <p className="text-xs text-rose-300 text-center">{err}</p>}
      </div>
    );
  }

  if (step === "who") {
    return (
      <div className="space-y-3">
        {chooser}
        <p className="text-sm font-bold text-white text-center">Assalam-o-Alaikum! Are you a…</p>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ["student", "Student", "Class 9, 10, XI or XII", GraduationCap],
              ["teacher", "Teacher", "Matric or Inter", Presentation],
            ] as const
          ).map(([t, label, sub, Icon]) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                setStep("details");
              }}
              className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700 hover:border-brand-emerald hover:bg-brand-emerald/10 transition-all text-center space-y-1.5"
            >
              <Icon className="w-8 h-8 mx-auto text-brand-emerald" />
              <span className="block text-base font-black text-white">{label}</span>
              <span className="block text-[10px] text-slate-400">{sub}</span>
            </button>
          ))}
        </div>
        <p className="text-[10px] text-slate-500 text-center">Free. No password, no sign-up. Your details stay on this phone.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => setStep("who")} className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </button>
        <span className="text-[11px] font-bold text-brand-emerald">{type === "student" ? "Student" : "Teacher"}</span>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">Your name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={type === "student" ? "e.g. Ayesha Khan" : "e.g. Sir Imran"} className={input} autoComplete="given-name" maxLength={60} />
      </div>

      {type === "student" ? (
        <>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Your class</label>
            <div className="grid grid-cols-2 gap-2">
              {CLASSES.map((c) => (
                <button key={c.c} type="button" onClick={() => setCls(c.c)} className={chip(cls === c.c, c.c >= 11 ? "sky" : "emerald") + " text-left"} aria-pressed={cls === c.c}>
                  <span className="block">{c.label}</span>
                  <span className="block text-[10px] font-semibold opacity-80">{c.sub}</span>
                </button>
              ))}
            </div>
          </div>
          {cls === 9 || cls === 10 ? (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Your board</label>
              <div className="grid grid-cols-1 gap-2">
                {BOARDS.map((b) => (
                  <button key={b} type="button" onClick={() => setBoardPick(b)} className={chip(board === b) + " text-left"} aria-pressed={board === b}>
                    {BOARD_LABEL[b]}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {cls === 11 || cls === 12 ? (
            <div>
              <p className="text-sm text-white">Your board</p>
                <div className="grid grid-cols-2 gap-2 my-2">
                <button type="button" className={chip(!akuSenior,"sky")} aria-pressed={!akuSenior} onClick={()=>setAkuSenior(false)}>BIEK</button>
                <button type="button" className={chip(akuSenior,"sky")} aria-pressed={akuSenior} onClick={()=>setAkuSenior(true)}>AKU-EB</button>
                </div>
                {akuSenior ? <p className="text-sm text-sky-200">HSSC study library, syllabus links and practice checks. BIEK papers are separate.</p> : <><label className="block text-xs font-semibold text-slate-300 mb-1.5">Your group (Karachi Inter Board, BIEK)</label>
              <div className="grid grid-cols-2 gap-2">
                {INTER_GROUPS.map((g) => (
                  <button key={g} type="button" onClick={() => setGroup(g)} className={chip(group === g, "sky")} aria-pressed={group === g}>
                    {g}
                  </button>
                ))}
              </div></>}
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">You teach</label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setTeachLevel("matric")} className={chip(teachLevel === "matric")} aria-pressed={teachLevel === "matric"}>
                Matric (9-10)
              </button>
              <button type="button" onClick={() => setTeachLevel("inter")} className={chip(teachLevel === "inter", "sky")} aria-pressed={teachLevel === "inter"}>
                Inter (XI-XII)
              </button>
            </div>
          </div>
          {teachLevel === "matric" && (
            <div className="grid grid-cols-2 gap-2">
              {BOARDS.map((b) => (
                <button key={b} type="button" onClick={() => setBoardPick(b)} className={chip(board === b)} aria-pressed={board === b}>
                  {b}
                </button>
              ))}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Subject <span className="text-slate-500 font-normal">(optional)</span>
            </label>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Physics" className={input} maxLength={40} />
          </div>
        </>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
          {type === "student" ? (cls >= 11 ? "College" : "School") : "School or college"} <span className="text-slate-500 font-normal">(optional)</span>
        </label>
        <input value={college} onChange={(e) => setCollege(e.target.value)} placeholder={cls >= 11 ? "e.g. Govt. Degree College" : "e.g. City School"} className={input} maxLength={80} />
      </div>

      {type === "teacher" && teachLevel === "matric" && (
        <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-700/40 space-y-1.5">
          <label className="text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" /> School staff PIN <span className="text-slate-400 font-normal">(optional, most teachers leave this empty)</span>
          </label>
          <input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="Leave empty" className={input} maxLength={12} />
          <p className="text-[10px] text-slate-400">Every teacher gets the paper generator, Gold Notes for students and doubt replies free, with a fair daily limit.</p>
        </div>
      )}
      {type === "teacher" && teachLevel === "inter" && (
        <p className="text-[11px] text-slate-400">You will get the BIEK paper generator (real past-paper questions, Row A/B, answer key, print with your college name), plus BIEK past papers, MCQ practice and the AI Guru.</p>
      )}

      {err && <p className="text-xs text-rose-300 font-semibold bg-rose-950/40 border border-rose-500/30 rounded-lg p-2 text-center">{err}</p>}

      <button
        type="submit"
        disabled={isLoading}
        className="w-full py-3 rounded-xl bg-gradient-to-r from-brand-amber to-brand-emerald font-bold text-slate-950 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {isLoading ? "Opening…" : "Start"} <ArrowRight className="w-4 h-4" />
      </button>
      <p className="text-[10px] text-slate-500 text-center">No password. Your name and class stay on this device only.</p>
    </form>
  );
}
