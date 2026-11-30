import fitz, re, os, sys, glob
base=os.path.expanduser('~/ustad_ai/akueb')
papers={
 'MAT9-2027':'MATH/mathematics-science-group-model-paper-ix-paper-i-_-20261027072815.pdf','MAT10-2027':'MATH/mathematics-science-model-paper-x-paper-i.pdf',
 'COM9-2026':'COMP/computer-science-model-paper-ix-paper-i_-20261027062801.pdf','COM10-2027':'COMP/computer-science-model-paper-x-paper-i-20261027063648.pdf',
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
    pix=page.get_pixmap(matrix=fitz.Matrix(2.0,2.0),clip=r)
    pix.save(os.path.join(out,pid,f'{q}.png'))
  print(pid,len(seq),'questions cropped')
