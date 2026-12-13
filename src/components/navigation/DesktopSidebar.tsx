"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/authContext";
import { useInterProfile } from "@/lib/inter/useInter";
import {
  LayoutDashboard,
  Target,
  FlaskConical,
  MessageSquareHeart,
  FileText,
  BarChart3,
  Flame,
  Award,
  BookOpen,
  GraduationCap,
  Sparkles,
  Medal
} from "lucide-react";
import BoardBrainLogo from "./BoardBrainLogo";

export default function DesktopSidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const isTeacher = user?.role === "teacher" || user?.role === "campus_head";

  const studentLinks = [
    { label: "Today's Command", href: "/student", icon: LayoutDashboard },
    { label: "Board Exam War Room", href: "/student/war-room", icon: Flame },
    { label: "Awards & Badges", href: "/student/awards", icon: Medal },
    { label: "5-Min MCQ Blitz", href: "/student/practice", icon: Target },
    { label: "Step Numericals & OCR", href: "/student/numericals", icon: BookOpen },
    { label: "Dual Study Cards", href: "/student/dual-cards", icon: Award },
    { label: "15-Mark Lab Arena", href: "/student/labs", icon: FlaskConical },
    { label: "High-Yield Topic Radar", href: "/student/radar", icon: Flame },
    { label: user?.board === "AKU-EB" ? "AKU-EB Model Papers" : "Karachi Board Past Papers", href: "/student/past-papers", icon: BookOpen },
    { label: "Socratic AI Guru", href: "/student/ustad", icon: MessageSquareHeart },
  ];

  const teacherLinks = [
    { label: "Class Overview", href: "/teacher", icon: LayoutDashboard },
    { label: "Class Badge Wall", href: "/teacher/badges", icon: Medal },
    { label: "60s Exam Generator", href: "/teacher/generator", icon: FileText },
    { label: "Inter (BIEK) Paper Generator", href: "/teacher/inter-paper", icon: FileText },
    { label: "Doubt Escalations", href: "/teacher/doubts", icon: MessageSquareHeart },
    { label: "Class Weakness Heatmap", href: "/teacher/heatmap", icon: BarChart3 },
    { label: "Teacher Gold Notes", href: "/teacher/gold-notes", icon: Award },
  ];

  // Inter (BIEK Class XI-XII) has its own section of the app
  const interLinks = [
    { label: "Inter Home", href: "/inter", icon: LayoutDashboard },
    { label: "Daily 10 (streak)", href: "/inter/daily", icon: Target },
    { label: "Do-Raha Study Plan", href: "/inter/plan", icon: Flame },
    { label: "BIEK MCQ Practice", href: "/inter/practice", icon: Target },
    { label: "BIEK Past Papers", href: "/inter/past-papers", icon: BookOpen },
    { label: "AI Guru (Inter)", href: "/inter/guru", icon: MessageSquareHeart },
    { label: "Switch to Matric", href: "/student", icon: GraduationCap },
  ];
  const onInter = (pathname || "").startsWith("/inter");

  const links = isTeacher ? teacherLinks : onInter ? interLinks : [...studentLinks, { label: "Switch to Inter (XI-XII)", href: "/inter", icon: GraduationCap }];

  const { profile: interProfile } = useInterProfile();
  const onInterPage = (pathname || "").startsWith("/inter");

  if (pathname === "/learn" || pathname === "/login") return null;
  return (
    <aside className="no-print hidden md:flex flex-col w-64 bg-[#0B1120] border-r border-slate-800/80 p-4 shrink-0 h-[calc(100vh-45px)] sticky top-[45px] overflow-y-auto">
      {/* User Mini Profile Card */}
      <div className="bg-[#10192D] border border-slate-800 rounded-xl p-3 mb-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-brand-indigo to-brand-emerald flex items-center justify-center font-bold text-white shadow-inner text-sm">
            {user?.full_name ? user.full_name.slice(0, 2).toUpperCase() : "NA"}
          </div>
          <div className="overflow-hidden">
            <h4 className="text-xs font-bold text-slate-100 truncate">{user?.full_name}</h4>
            <p className="text-[11px] text-slate-400 capitalize">
              {user?.role === "teacher"
                ? "Faculty"
                : `Class ${onInterPage ? (interProfile.cls === 11 ? "XI" : "XII") : user?.class_grade || 10}${user?.section ? ` • ${user.section}` : ""}${user?.campus ? ` • ${user.campus}` : ""}`}
            </p>
            <p className="text-[10px] text-brand-emerald font-semibold">
              {onInterPage ? `BIEK • ${interProfile.group}` : user?.board || "BSEK"}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Section */}
      <nav className="space-y-1 flex-1">
        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-3 mb-2">
          {isTeacher ? "Teacher Co-Pilot" : "Student Command"}
        </p>
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? "bg-brand-emerald/15 text-brand-emerald font-bold border-l-2 border-brand-emerald shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? "text-brand-emerald" : "text-slate-400"}`} />
              <span>{link.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Brand & AI Coach Tagline Card */}
      <div className="my-3 px-3 py-2.5 rounded-xl bg-[#10192D] border border-slate-800 shadow-sm flex items-center">
        <BoardBrainLogo size={32} />
      </div>

      {/* Video Presentation Quick Link */}
      <a
        href={isTeacher ? "/videos/boardbrain_teacher_walkthrough_with_voiceover.mp4" : "/videos/boardbrain_student_walkthrough_with_voiceover.mp4"}
        target="_blank"
        rel="noreferrer"
        className={`my-1.5 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold border transition-all ${
          isTeacher
            ? "bg-amber-950/60 hover:bg-amber-900/60 text-brand-amber border-amber-500/40"
            : "bg-sky-950/60 hover:bg-sky-900/60 text-brand-sky border-sky-500/40"
        }`}
      >
        <span>🎬 {isTeacher ? "ویڈیو گائیڈ چلائیں (Teacher Video)" : "ویڈیو گائیڈ چلائیں (Student Video)"}</span>
      </a>

      {/* Switch Account / Pilot Login */}
      <Link
        href="/login"
        className="my-2 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700/60 transition-all"
      >
        <span>🔄 Switch Pilot Account / Login</span>
      </Link>
      <Link
        href="/about"
        className="mb-2 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-[11px] underline"
      >
        <span>About & Privacy</span>
      </Link>

      {/* Bottom Board Badge */}
      <div className="mt-auto pt-4 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <GraduationCap className="w-4 h-4 text-brand-amber" />
          <span>BSEK & AKU-EB</span>
        </div>
        <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">v1.0</span>
      </div>
    </aside>
  );
}
