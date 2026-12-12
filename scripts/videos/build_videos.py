"""Merge the curated video lists (out_*.json, every video oEmbed-checked) into src/lib/videos.json.

Usage: python -I scripts/videos/build_videos.py <folder with out_*.json>
Output: {"<level>|<subject>|<chapter>" (lowercase): [[provider, id, title, channel, lang, embed?], ...]}
"""
import glob, json, os, re, sys
from urllib.parse import urlparse

sys.stdout.reconfigure(encoding="utf-8")
SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "src", "lib", "videos.json")

ID_OK = {
    "youtube": re.compile(r"^[A-Za-z0-9_-]{11}$"),
    "vimeo": re.compile(r"^\d{5,12}$"),
    "dailymotion": re.compile(r"^[A-Za-z0-9]{5,12}$"),
    "ted": re.compile(r"^[a-z0-9_]{3,120}$"),
}
# "other" providers only when the iframe src is on a known education host
OTHER_HOSTS = ("www.khanacademy.org", "khanacademy.org", "embed.ted.com", "phet.colorado.edu", "archive.org")

out, stats = {}, {"chapters": 0, "videos": 0, "dropped": 0}
for f in sorted(glob.glob(os.path.join(SRC, "out_*.json"))):
    for ch in json.load(open(f, encoding="utf-8")):
        k = f"{ch['level']}|{ch['subject']}|{ch['chapter']}".lower()
        lst = out.setdefault(k, [])
        seen = {(v[0], v[1]) for v in lst}
        for v in ch.get("videos") or []:
            p = (v.get("provider") or "").lower()
            vid = str(v.get("id") or "").strip()
            row = None
            if p in ID_OK and ID_OK[p].match(vid):
                row = [p, vid, v.get("title", "")[:140], v.get("channel", "")[:60], v.get("lang", "")]
            elif p == "other" and urlparse(v.get("embed") or "").scheme == "https" and urlparse(v["embed"]).hostname in OTHER_HOSTS:
                row = [p, vid or v["embed"], v.get("title", "")[:140], v.get("channel", "")[:60], v.get("lang", ""), v["embed"]]
            if not row or not row[2] or (row[0], row[1]) in seen:
                stats["dropped"] += 1
                continue
            seen.add((row[0], row[1]))
            lst.append(row)
        lst[:] = lst[:4]

out = {k: v for k, v in out.items() if v}
stats["chapters"] = len(out)
stats["videos"] = sum(len(v) for v in out.values())
json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(stats)
