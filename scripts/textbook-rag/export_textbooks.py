"""Export textbook_index.db as clean paragraph chunks (JSON) for BoardBrain's textbook RAG."""
import json, re, sqlite3, sys

DB = "textbooks/textbook_index.db"
SKIP_TITLES = {"My English", "Secondary Stage English"}  # literature readers: no help for study questions
SUBJECT = {"Biology": "Biology", "Chemistry": "Chemistry", "Physics": "Physics", "Math": "Mathematics",
           "Computer Science": "Computer Science", "Pak Studies": "Pakistan Studies", "Islamiyat": "Islamiyat"}

c = sqlite3.connect(DB)
books = c.execute("select book_id, title, grade from books").fetchall()
out = []
for bid, title, grade in books:
    if title in SKIP_TITLES:
        continue
    for page, body in c.execute("select page, body from pages where book_id=? order by cast(page as int)", (bid,)):
        text = str(body or "")
        lines = [l.strip() for l in text.splitlines()]
        # printed page number: a bare number on the first or last non-empty line
        nonempty = [l for l in lines if l]
        printed = None
        for cand in (nonempty[:1] + nonempty[-1:]):
            if re.fullmatch(r"\d{1,3}", cand):
                printed = int(cand)
                break
        # clean: drop bullet glyph lines, join wrapped lines into paragraphs
        cleaned = []
        for l in lines:
            l = re.sub(r"[ØŸ•▪■□●◦]", " ", l).strip()
            if re.fullmatch(r"\d{1,3}", l):
                continue
            cleaned.append(l)
        paras, cur = [], []
        for l in cleaned:
            if not l:
                if cur:
                    paras.append(" ".join(cur)); cur = []
                continue
            cur.append(l)
        if cur:
            paras.append(" ".join(cur))
        # merge paragraphs into ~650-char chunks
        chunk = ""
        def flush(ch):
            ch = re.sub(r"\s+", " ", ch).strip()
            letters = sum(x.isalpha() for x in ch)
            if len(ch) >= 160 and letters / max(len(ch), 1) > 0.6:
                out.append({"s": SUBJECT.get(title, title), "g": grade, "p": printed, "pdf": int(page), "t": ch})
        for p in paras:
            if len(chunk) + len(p) > 650 and chunk:
                flush(chunk); chunk = ""
            chunk = (chunk + " " + p).strip()
            while len(chunk) > 900:
                cut = chunk.rfind(". ", 300, 800)
                cut = cut + 1 if cut > 0 else 800
                flush(chunk[:cut]); chunk = chunk[cut:].strip()
        if chunk:
            flush(chunk)

json.dump(out, sys.stdout, ensure_ascii=False, separators=(",", ":"))
print(f"\n{len(out)} chunks", file=sys.stderr)
