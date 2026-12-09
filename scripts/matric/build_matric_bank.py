"""Build src/lib/matricExtra.json from transcribed BSEK Matric non-science papers.

Usage: python -I scripts/matric/build_matric_bank.py <transcribed_dir>
Each input file is {"board":"BSEK","class":9|10,"subject":..,"papers":[{"year","group","source","questions":[..]}]}.
Output: a list of compact records the app turns into PastQuestion entries (see src/lib/pastPapers.ts).
"""
import json, os, re, sys

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "src", "lib", "matricExtra.json")
CANON = {"english": "English", "mathematics": "Mathematics", "urdu": "Urdu", "islamiat": "Islamiat",
         "pakistan studies": "Pakistan Studies", "pak studies": "Pakistan Studies", "pak-studies": "Pakistan Studies"}
SEC = {"mcq": "A", "short": "B", "long": "C"}

out, seen, skipped = [], set(), 0
for fn in sorted(os.listdir(SRC)):
    if not fn.endswith(".json"):
        continue
    d = json.load(open(os.path.join(SRC, fn), encoding="utf-8"))
    cls = int(d["class"]); sub = CANON.get(str(d["subject"]).strip().lower(), d["subject"])
    for p in d.get("papers", []):
        year = int(p["year"])
        for q in p.get("questions", []):
            text = (q.get("text") or "").strip()
            if not text:
                skipped += 1; continue
            typ = q.get("type") or "short"
            sec = q.get("section") if q.get("section") in ("A", "B", "C") else SEC.get(typ, "B")
            opts = q.get("options") if typ == "mcq" else None
            ans = q.get("answer") if opts and q.get("answer") in ("A", "B", "C", "D") and len(opts) == 4 else None
            if typ == "mcq" and not (opts and len(opts) == 4):
                opts = None  # keep as a written question when the options are not a clean A-D set
            key = f"{cls}|{sub}|{year}|{sec}|{q.get('qno')}"
            n = 2
            base = key
            while key in seen:
                key = f"{base}~{n}"; n += 1
            seen.add(key)
            qno = key.split("|", 4)[4]
            rec = {"g": cls, "s": sub, "y": year, "c": sec, "n": qno, "t": (q.get("topic") or "General").strip(), "q": text}
            if opts: rec["o"] = opts
            if ans: rec["a"] = ans
            if q.get("marks"): rec["m"] = q["marks"]
            out.append(rec)

json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
from collections import Counter
c = Counter((r["g"], r["s"]) for r in out)
print(len(out), "records;", skipped, "empty skipped")
for k, v in sorted(c.items()):
    mc = sum(1 for r in out if (r["g"], r["s"]) == k and r.get("a"))
    print(k, v, "answered MCQs:", mc)
