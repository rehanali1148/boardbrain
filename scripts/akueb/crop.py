import fitz, re, os, sys, glob
base=os.path.expanduser('~/ustad_ai/akueb')
papers={
 'CHE9-2026':'CHEM/chemistry-model-paper-ix-paper-i-_-20261028055836.pdf',
 'CHE10-2027':'CHEM/chemistry-model-paper-x-paper-i-20261028062034.pdf',
 'PHY9-2026':'PHYS/physics-model-paper-ix-paper-i-20261027143645.pdf',
 'PHY10-2027':'PHYS/physics-model-paper-x-paper-i-_-20261027104113.pdf',
 'BIO9-2026':'BIOL/biology-model-paper-ix-paper-i-_-20261028071955.pdf',
 'BIO10-2027':'BIOL/biology-model-paper-x-paper-i-20261028073328.pdf',
}
out=os.path.join(base,'crops'); os.makedirs(out,exist_ok=True)
for pid,rel in papers.items():
  p=os.path.join(base,rel)
  if not os.path.exists(p):
    c=glob.glob(os.path.join(base,'*',os.path.basename(rel))); p=c[0] if c else p
  doc=fitz.open(p); marks=[]
  for pn,page in enumerate(doc):
    if pn==0: continue
    for b in page.get_text('words'):
      x0,y0,x1,y1,w=b[:5]
      if re.fullmatch(r'\d{1,2}\.',w) and x0<90:
        marks.append((pn,y0,int(w[:-1])))
  # keep the first occurrence of each number in order 1..40
  seq=[];want=1
  for m in marks:
    if m[2]==want: seq.append(m); want+=1
  os.makedirs(os.path.join(out,pid),exist_ok=True)
  for i,(pn,y,q) in enumerate(seq):
    page=doc[pn]; H=page.rect.height; W=page.rect.width
    if i+1<len(seq) and seq[i+1][0]==pn: y2=seq[i+1][1]-4
    else: y2=H-45
    r=fitz.Rect(30,max(y-6,0),W-30,y2)
    pix=page.get_pixmap(matrix=fitz.Matrix(1.6,1.6),clip=r)
    pix.save(os.path.join(out,pid,f'{q}.png'))
  print(pid,len(seq),'questions cropped')
