import sys,re
t=open(sys.argv[1],encoding='utf-8',errors='ignore').read()
# drop boilerplate lines
drop=re.compile(r'^(AKU-EB|Model Paper 20\d\d|for Teaching and Learning Only|Page \d+ of \d+|PLEASE TURN OVER THE PAGE|.*Model Paper (IX|X)\s*$|END OF PAPER)\s*$',re.I)
lines=[l.strip() for l in t.split('\n')]
lines=[l for l in lines if l and not drop.match(l)]
s=' '.join(lines)
s=re.sub(r'\s+',' ',s)
# cut instructions
i=s.find(' 1. ')
m=re.search(r'Candidate.s Signature',s)
if m: s=s[m.end():]
s=re.sub(r' (\d{1,2})\. (?=\S)',lambda m:'\n'+m.group(1)+'. ',s)
s=re.sub(r' ([A-D])\. ',r' | \1. ',s)
s=s.replace("F0b7","•");open(sys.argv[2],"w",encoding="utf-8").write(s)
