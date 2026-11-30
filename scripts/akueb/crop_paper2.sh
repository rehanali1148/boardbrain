cat > /tmp/c2.py <<'PY'
# Paper II: crop each "Q.n." question (all its pages), trimming blank answer lines; also dump its text and marks.
import fitz, re, os, json, glob, sys
from PIL import Image
base=os.path.expanduser('~/ustad_ai/akueb')
papers=json.loads(sys.argv[1])
out=os.path.join(base,'crops2'); os.makedirs(out,exist_ok=True)
JUNK=re.compile(r'Teaching|Model Paper|AKU-EB|^Page \d|PLEASE TURN|END OF PAPER|^[_\s.]+$|Space for|rough work|^\s*$',re.I)
res={}
for pid,rel in papers.items():
    p=glob.glob(os.path.join(base,'*',rel))[0]
    doc=fitz.open(p); marks=[]
    for pn,page in enumerate(doc):
        if pn==0: continue
        for w in page.get_text('words'):
            if re.fullmatch(r'Q\.\d{1,2}\.?',w[4]) and w[0]<110: marks.append((pn,w[1],int(re.sub(r'\D','',w[4]))))
    seq=[];want=1
    for m in marks:
        if m[2]==want: seq.append(m); want+=1
    os.makedirs(os.path.join(out,pid),exist_ok=True); qs=[]
    for i,(pn,y,q) in enumerate(seq):
        end=(seq[i+1][0],seq[i+1][1]) if i+1<len(seq) else (len(doc)-1,1e9)
        parts=[]; text=''
        for pg in range(pn,end[0]+1):
            page=doc[pg]; H=page.rect.height; W=page.rect.width
            top=y-6 if pg==pn else 40; bot=min(end[1]-4 if pg==end[0] else H-40, H-40)
            if bot<=top+5: continue
            ys=[]; figs=[]
            d=page.get_text('dict')
            for b in d['blocks']:
                if b['type']==1:
                    r=fitz.Rect(b['bbox'])
                    if r.y0>=top-2 and r.y1<=bot+2: figs.append((r.y0,r.y1,r.width))
                    continue
                for l in b['lines']:
                    if abs(l['dir'][1])>0.2: continue  # rotated watermark
                    t=''.join(s['text'] for s in l['spans'])
                    r=fitz.Rect(l['bbox'])
                    if r.y0<top-2 or r.y1>bot+2: continue
                    if JUNK.search(t.strip()): continue
                    ys.append((r.y0,r.y1)); text+=t+' '
            for dr in page.get_drawings():
                r=dr['rect']
                if r.height>H*0.5 or r.height<2.5 or r.width<2.5: continue
                if r.y0>=top-2 and r.y1<=bot+2 and (r.width>4 or r.height>4): figs.append((r.y0,r.y1,r.width))
            if not ys: continue
            tb=max(b for a,b in ys)
            ys+= [(f[0],f[1]) for f in figs if f[0] < tb or f[2] < 0.75*W]   # full-width pictures after the text are answer lines
            c0=max(top,min(a for a,b in ys)-4); c1=min(bot,max(b for a,b in ys)+6)
            pix=page.get_pixmap(matrix=fitz.Matrix(1.5,1.5),clip=fitz.Rect(30,c0,W-30,c1))
            parts.append(Image.frombytes('RGB',(pix.width,pix.height),pix.samples))
        if not parts: continue
        Wd=max(im.width for im in parts); img=Image.new('RGB',(Wd,sum(im.height for im in parts)),'white'); yy=0
        for im in parts: img.paste(im,(0,yy)); yy+=im.height
        img=img.convert('L')
        if img.width>900: img=img.resize((900,int(img.height*900/img.width)))
        img.quantize(32).save(os.path.join(out,pid,f'{q}.png'),optimize=True)
        mk=re.search(r'Total\s*(\d+)\s*Marks?',text,re.I)
        qs.append(dict(q=q,marks=int(mk.group(1)) if mk else None,either=bool(re.search(r'\bEITHER\b',text)),text=re.sub(r'\s+',' ',text).strip(),h=img.height))
    res[pid]=qs
json.dump(res,open('/tmp/p2.json','w'),ensure_ascii=False)
print({k:[(x['q'],x['marks'],x['either'],x['h']) for x in v] for k,v in res.items()})
PY
rm -rf ~/ustad_ai/akueb/crops2; /home/ubuntu/trading_bot/venv/bin/python3 -W ignore /tmp/c2.py '{"PHY9-2026": "physics-model-paper-ix-paper-ii-20261027143835.pdf", "PHY10-2027": "physics-model-paper-x-paper-ii-_-20261027104645.pdf", "CHE9-2026": "chemistry-model-paper-ix-paper-ii-_-20261028060043.pdf", "CHE10-2027": "chemistry-model-paper-x-paper-ii-20261028062238.pdf", "BIO9-2026": "biology-model-paper-ix-paper-ii-_-20261028072206.pdf", "BIO10-2027": "biology-model-paper-x-paper-ii-20261028073519.pdf", "PHY9-2023": "physics-model-paper-ix-paper-ii.pdf", "PHY10-2023": "physics-model-paper-x-paper-ii.pdf", "CHE9-2023": "chemistry-model-paper-ix-paper-ii.pdf", "CHE10-2023": "chemistry-model-paper-x-paper-ii.pdf", "BIO9-2023": "biology-model-paper-ix-paper-ii.pdf", "BIO10-2023": "biology-model-paper-x-paper-ii.pdf"}'
