#!/usr/bin/env python3
"""Encyclopedia gate: one group per name, no lost words, no shared ids."""
import json, sys, collections

src = open('app.js', encoding='utf-8').read()
i = src.find('var au=')
if i < 0:
    sys.exit('ENC FAIL\n - the encyclopedia data is not in app.js')
j = src.find('{', i)
depth = 0
k = j
while k < len(src):
    c = src[k]
    if c == '{':
        depth += 1
    elif c == '}':
        depth -= 1
        if depth == 0:
            break
    elif c == '"':
        k += 1
        while src[k] != '"':
            if src[k] == '\\':
                k += 1
            k += 1
    k += 1
data = json.loads(src[j:k + 1])
cats = data['categories']
words = [w for c in cats for w in c['words']]
fail = []

GROUPS, WORDS = 128, 1230
if len(cats) != GROUPS:
    fail.append('group count changed: %d (expected %d)' % (len(cats), GROUPS))
if len(words) != WORDS:
    fail.append('word count changed: %d (expected %d)' % (len(words), WORDS))

# a name may repeat only across levels: the index filters by level, so those two
# groups are never on screen together, and merging them would hide one level's words
for field in ('ar', 'es'):
    seen = collections.Counter((c[field], c.get('level') or 'A1') for c in cats)
    dup = [k for k, v in seen.items() if v > 1]
    if dup:
        fail.append('two groups share a name inside one level (%s): %s' % (field, dup[:5]))

ids = collections.Counter(w['id'] for w in words)
shared = [i for i, v in ids.items() if v > 1]
if shared:
    fail.append('two words share an id: %s' % shared[:5])

for c in cats:
    if not c['words']:
        fail.append('empty group: %s' % c['id'])
for w in words:
    for f in ('id', 'es', 'ar', 'ex', 'exAr'):
        if not w.get(f):
            fail.append('word %s has no %s' % (w.get('id'), f))

# the merge must not move a word to another level
lv = collections.Counter((w.get('level') or c.get('level') or 'A1') for c in cats for w in c['words'])
if dict(lv) != {'A1': 492, 'A2': 738}:
    fail.append('level split changed: %s' % dict(lv))
if fail:
    print('ENC FAIL')
    for f in fail[:12]:
        print(' - ' + f)
    sys.exit(1)
print('enc OK (%d groups, %d words, A1 %d / A2 %d, no shared ids, no duplicate names)'
      % (len(cats), len(words), lv['A1'], lv['A2']))
