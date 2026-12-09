"""Build src/lib/inter/interBank.json (BIEK Class XI-XII past-paper questions) from the transcription files.

Input: one JSON file per class+subject (e.g. 12th_physics.json), typed from ilmkidunya scans of the real annual papers,
MCQ answers worked out (never copied from the scan's marks). Format: see TRANSCRIBE_RULES.md in the transcription folder.

Usage: python build_inter_bank.py <transcribed_dir> [out_json]
The bank is served by the API only (server side), never bundled into a browser page.
"""
import json, os, re, sys

SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "..", "..", "src", "lib", "inter", "interBank.json")
ABBR = {"Physics": "PHY", "Chemistry": "CHE", "Botany": "BOT", "Zoology": "ZOO", "Mathematics": "MAT", "Computer Science": "CS",
        # Compulsory, Commerce and Humanities subjects (second transcription round, Dec 2026)
        "English": "ENG", "Urdu": "URD", "Urdu Elective": "URE", "Urdu Literature": "URL", "Islamiat": "ISL",
        "Pakistan Studies": "PST", "Accounting": "ACC", "Business Mathematics": "BMT", "Commercial Geography": "CGE",
        "Economics": "ECO", "Civics": "CIV", "Islamic History": "IHI", "General History": "GHI", "Geography": "GEO",
        "Education": "EDU", "Sociology": "SOC", "Psychology": "PSY", "Logic": "LOG", "Library Science": "LIB",
        "Persian": "PER", "Arabic": "ARB", "Home Economics": "HEC"}
CANON = {"physics": "Physics", "chemistry": "Chemistry", "botany": "Botany", "zoology": "Zoology", "biology": "Botany",
         "mathematics": "Mathematics", "maths": "Mathematics", "computer science": "Computer Science",
         **{k.lower(): k for k in ["English", "Urdu", "Urdu Elective", "Urdu Literature", "Islamiat", "Pakistan Studies", "Accounting",
                                   "Business Mathematics", "Commercial Geography", "Economics", "Civics", "Islamic History",
                                   "General History", "Geography", "Education", "Sociology", "Psychology", "Logic",
                                   "Library Science", "Persian", "Arabic", "Home Economics"]},
         "pak studies": "Pakistan Studies", "pakistan study": "Pakistan Studies", "urdu (elective)": "Urdu Elective",
         "islamic studies": "Islamiat"}


def group_code(g: str) -> str:
    g = (g or "").lower()
    if "general" in g: return "G"
    if "option ii" in g or "visual" in g: return "VB"
    if "option i" in g or "c++" in g or "c/" in g: return "C"
    return ""


out, seen, stats = [], set(), {}
for fname in sorted(os.listdir(SRC)):
    if not fname.endswith(".json") or not re.match(r"1[12]th_", fname):
        continue
    try:
        data = json.load(open(os.path.join(SRC, fname), encoding="utf-8"))
    except Exception as e:
        print("skip (not valid JSON yet):", fname, e); continue
    cls = int(data.get("class") or fname[:2])
    subject = CANON.get(str(data.get("subject", "")).lower(), data.get("subject"))
    if subject not in ABBR:
        print("skip (unknown subject):", fname, subject); continue
    n = 0
    for p in data.get("papers", []):
        if p.get("duplicate_of"):
            continue
        # The XI 2017 "english-version" scans are a "2017-2018 Annual Examination" in a non-BIEK layout
        # (likely a college house exam); the real 2017 BIEK paper is the "new-version" one.
        src = str(p.get("source") or "")
        if cls == 11 and int(p["year"]) == 2017 and "english-version" in src and "new-version" not in src:
            continue
        year, gcode = int(p["year"]), group_code(p.get("group", ""))
        for q in p.get("questions", []):
            typ = q.get("type")
            fill_answer = None
            if typ in ("fill", "fill_blank", "truefalse", "true_false", "tf", "matching", "match"):
                # old-pattern items (fill-in-the-blank, true/false, matching): shown as a short question, key in the note
                typ, fill_answer = "short", q.get("answer")
                if isinstance(fill_answer, (list, dict)):
                    fill_answer = json.dumps(fill_answer, ensure_ascii=False)
            text = (q.get("text") or "").strip()
            if typ not in ("mcq", "short", "long") or not text:
                continue
            opts = q.get("options") if typ == "mcq" else None
            if typ == "mcq" and (not isinstance(opts, list) or len(opts) != 4):
                continue
            sec = (q.get("section") or ("A" if typ == "mcq" else "B")).upper()[:1]
            qno = str(q.get("qno") or n)
            base = f"BIEK-{cls}-{ABBR[subject]}-{year}{('-' + gcode) if gcode else ''}-{sec}-{re.sub(r'[^A-Za-z0-9]+', '', qno)}"
            qid, k = base, 2
            while qid in seen:
                qid, k = f"{base}-{k}", k + 1
            seen.add(qid)
            rec = {"id": qid, "c": cls, "s": subject, "y": year, "g": p.get("group") or "Science", "sec": sec, "q": qno,
                   "t": typ, "x": text, "tp": (q.get("topic") or "").strip() or "General"}
            if opts:
                rec["o"] = [str(o).strip() for o in opts]
                if q.get("answer") in ("A", "B", "C", "D"):
                    rec["a"] = q["answer"]
            if q.get("marks") not in (None, ""):
                rec["m"] = q["marks"]
            note = " ".join(x for x in [f"Answer: {fill_answer}." if fill_answer else "", str(q.get("note") or "").strip()] if x)
            if note:
                rec["n"] = note
            out.append(rec); n += 1
    stats[f"{cls} {subject}"] = n

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
# Tiny list of subjects that have questions, per class: the pages import this to hide empty subjects
have = {c: sorted({r["s"] for r in out if r["c"] == c}) for c in (11, 12)}
with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "interSubjects.json"), "w", encoding="utf-8") as f:
    json.dump({str(c): v for c, v in have.items()}, f, ensure_ascii=False, indent=1)
print(json.dumps(stats, indent=1))
print("total", len(out), "| MCQs with answer", sum(1 for r in out if r.get("a")), "->", os.path.abspath(OUT))
