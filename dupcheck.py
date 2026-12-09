#!/usr/bin/env python3
"""Fail if any Spanish word appears twice in app.js. Run before every deploy."""
import json, re, sys, unicodedata
KEYS='id|ar|es|ex|exAr|q|words|categories|level'
def norm(s):
    s=s.lower().strip()
    s=re.sub(r'^(el|la|los|las|un|una)\s+','',s)
    return unicodedata.normalize('NFC',s)
s=open('app.js',encoding='utf-8').read()
i=s.index('var au=')+7; k=s.index(']};var su=')
t=re.sub(r'([{,])(%s):'%KEYS,r'\1"\2":',s[i:k+2])
t=re.sub(r'\\x([0-9a-fA-F]{2})',r'\\u00\1',t)
cats=json.loads(t)['categories']
import os
known=set(open('dupcheck-known.txt').read().split('\n')) if os.path.exists('dupcheck-known.txt') else set()
seen={}; bad=0; n=0; old=0
for c in cats:
    for w in c['words']:
        n+=1; key=norm(w['es'])
        if key in seen:
            if key in known: old+=1; continue
            print('NEW DUPLICATE %r: %s (%s) and %s (%s)'%(key,w['id'],c['id'],seen[key][0],seen[key][1])); bad+=1
        else: seen[key]=(w['id'],c['id'])
print('%d words, %d categories, %d new duplicates, %d known older ones (dupcheck-known.txt)'%(n,len(cats),bad,old))
sys.exit(1 if bad else 0)
