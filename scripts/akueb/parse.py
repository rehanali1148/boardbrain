import re,json,sys
def parse(path):
    s=open(path,encoding='utf-8').read()
    s=re.sub(r'for Teaching (&|and) Learning only','',s,flags=re.I)
    out={}
    for line in s.split('\n'):
        m=re.match(r'^(\d{1,2})\. (.*)$',line.strip())
        if not m: continue
        q=int(m.group(1)); body=m.group(2)
        if q in out: continue
        parts=[p.strip() for p in body.split(' | ')]
        stem=parts[0]; opts={}
        for p in parts[1:]:
            mm=re.match(r'^([A-D])\. (.*)$',p)
            if mm: opts[mm.group(1)]=mm.group(2).strip()
        out[q]={'text':stem,'options':[opts.get(k,'') for k in 'ABCD'] if len(opts)==4 else None}
    return out
if __name__=='__main__':
    d=parse(sys.argv[1])
    for q,v in sorted(d.items()):
        o=v['options']
        flag=''
        if not o: flag='NOOPTS'
        else:
            L=[len(x) for x in o]
            if max(L)>2.2*sorted(L)[1]+15: flag='LONGOPT'
        if flag: print(q,flag,'|',v['text'][:70],'|',o and o[[len(x) for x in o].index(max(len(x) for x in o))][-60:])
