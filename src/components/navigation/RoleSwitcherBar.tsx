"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/authContext";
import { UserCheck, Moon, Sun, ShieldAlert, Sparkles, LogIn, Play } from "lucide-react";
import BoardBrainLogo from "./BoardBrainLogo";
import OrientationVideoModal from "@/components/common/OrientationVideoModal";
import { track } from "@vercel/analytics";

export default function RoleSwitcherBar() {
  const { user, roleKey, switchRole: setRole, isExamLightMode, toggleExamLightMode, isLoading, board, setBoard } = useAuth();
  const [showHelpModal, setShowHelpModal] = useState(false);
  const router = useRouter();
  const pathname = usePathname() || "";
  const onInter = pathname.startsWith("/inter");

  // Switching role also moves you to that role's home if you are on the other role's pages.
  const switchRole = async (role: "student_10" | "student_09" | "teacher" | "campus_head") => {
    // Moving between staff roles needs the PIN again, so send staff to the login page for that
    if ((role === "teacher" || role === "campus_head") && !(roleKey === "teacher" || roleKey === "campus_head")) {
      router.push("/login");
      return;
    }
    if ((role === "teacher" || role === "campus_head") && role !== roleKey) {
      router.push("/login");
      return;
    }
    await setRole(role);
    const staff = role === "teacher" || role === "campus_head";
    if (staff && pathname.startsWith("/student")) router.push("/teacher");
    if (!staff && pathname.startsWith("/teacher")) router.push("/student");
  };

  const isTeacherRole = roleKey === "teacher" || roleKey === "campus_head";

  if (pathname === "/learn" || pathname === "/login") return null;
  return (
    <header className="no-print bg-[#10192D] border-b border-slate-800 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-3 sticky top-0 z-50 shadow-md">
      {/* Brand & Campus Tag */}
      <div className="flex items-center gap-2">
        <div className="bg-gradient-to-r from-brand-amber to-brand-emerald text-black font-extrabold px-2 py-0.5 rounded text-[11px] tracking-wider uppercase flex items-center gap-1 shadow-sm">
          <Sparkles className="w-3 h-3" />
          <span>Open Pilot</span>
        </div>
        <BoardBrainLogo size={32} />
        <span className="text-slate-500 hidden lg:inline">•</span>
        <span className="text-slate-400 font-normal hidden lg:inline">Free for BSEK &amp; AKU-EB students</span>
      </div>

      {/* Role Switcher Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none">
        <span className="text-slate-400 font-medium mr-1 flex items-center gap-1">
          <UserCheck className="w-3.5 h-3.5 text-brand-emerald" />
          <span className="hidden md:inline">Role:</span>
        </span>

        {/* Matric demo students; hidden on the Inter pages */}
        {!onInter && (
        <>
        <button
          onClick={() => switchRole("student_10")}
          disabled={isLoading}
          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
            roleKey === "student_10"
              ? "bg-brand-emerald text-slate-950 shadow-sm shadow-emerald-500/20"
              : "bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          Class 10
        </button>

        <button
          onClick={() => switchRole("student_09")}
          disabled={isLoading}
          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
            roleKey === "student_09"
              ? "bg-brand-sky text-slate-950 shadow-sm shadow-sky-500/20"
              : "bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          Class 9
        </button>
        </>
        )}

        {/* Exam board: everything a student sees (papers, chapters, practice, radar, AI Guru) follows this choice */}
        {!isTeacherRole && onInter && (
          <span className="ml-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-400 text-slate-950">Inter • BIEK</span>
        )}
        {!isTeacherRole && !onInter && (
          <div className="ml-1 flex items-center gap-1 bg-slate-900/80 border border-slate-700 rounded-full p-0.5" role="group" aria-label="Exam board">
            {(["BSEK", "AKU-EB"] as const).map((b) => (
              <button
                key={b}
                onClick={() => {
                  if (b === board) return;
                  setBoard(b);
                  try { track("board_pick", { board: b }); } catch {}
                }}
                aria-pressed={board === b}
                title={b === "BSEK" ? "Karachi Board (BSEK)" : "Aga Khan University Examination Board"}
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold transition-all ${
                  board === b ? (b === "AKU-EB" ? "bg-violet-400 text-slate-950" : "bg-brand-amber text-slate-950") : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {b === "BSEK" ? "Karachi Board" : "AKU-EB"}
              </button>
            ))}
          </div>
        )}

        {/* Staff chips only appear for a signed-in staff session; staff sign in with a PIN on the login page */}
        {isTeacherRole && (
        <>
        <button
          onClick={() => switchRole("teacher")}
          disabled={isLoading || roleKey === "teacher"}
          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
            roleKey === "teacher"
              ? "bg-brand-amber text-slate-950 shadow-sm shadow-amber-500/20"
              : "bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          Teacher (Sir Farhan)
        </button>

        <button
          onClick={() => switchRole("campus_head")}
          disabled={isLoading || roleKey === "campus_head"}
          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
            roleKey === "campus_head"
              ? "bg-brand-rose text-slate-950 shadow-sm shadow-rose-500/20"
              : "bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          Head (Mrs. Nasreen)
        </button>
        </>
        )}

        {/* Exam Light Mode Toggle */}
        <button
          onClick={toggleExamLightMode}
          title="Toggle Exam Paper Light Mode"
          className="ml-2 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700 flex items-center gap-1.5 transition-all"
        >
          {isExamLightMode ? (
            <>
              <Moon className="w-3.5 h-3.5 text-brand-indigo" />
              <span className="hidden sm:inline">Midnight</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-brand-amber" />
              <span className="hidden sm:inline">Paper Mode</span>
            </>
          )}
        </button>

        {/* How-To Video (گائیڈ) Button */}
        <button
          onClick={() => setShowHelpModal(true)}
          title="Watch How-To Video with Urdu Voiceover"
          className={`ml-2 px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 transition-all shadow-sm ${
            isTeacherRole
              ? "bg-amber-950/80 text-amber-300 hover:bg-amber-900 border-amber-500/50"
              : "bg-emerald-950/80 text-emerald-300 hover:bg-emerald-900 border-emerald-500/50"
          }`}
        >
          <Play className="w-3 h-3 fill-current" />
          <span className="hidden sm:inline">How-To Video (گائیڈ)</span>
        </button>

        {/* Pilot Login Portal Link */}
        <Link
          href="/login"
          title="Go to Pilot Login Portal"
          className="ml-2 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-950/80 text-brand-emerald hover:bg-emerald-900 border border-emerald-500/40 flex items-center gap-1 transition-all"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Pilot Login</span>
        </Link>
      </div>

      {/* Orientation / Help Video Modal */}
      <OrientationVideoModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        videoSrc={
          isTeacherRole
            ? "/videos/boardbrain_teacher_walkthrough_with_voiceover.mp4"
            : "/videos/boardbrain_student_walkthrough_with_voiceover.mp4"
        }
        title={
          isTeacherRole
            ? "🎓 Teacher Masterclass & Pilot Briefing — Your Board Exam AI Guru"
            : "🚀 Welcome to BoardBrain! — Student Orientation Walkthrough"
        }
        subtitle={
          isTeacherRole
            ? "مکمل ویڈیو بریفنگ مع اردو وائس اوور • اساتذہ اور اسکول قیادت کے لیے"
            : "اردو وائس اوور کے ساتھ مکمل گائیڈ • رٹے کے بغیر بورڈ امتحان میں A-1 گریڈ کیسے حاصل کرنا ہے"
        }
        theme={isTeacherRole ? "teacher" : "student"}
      />
    </header>
  );
}
