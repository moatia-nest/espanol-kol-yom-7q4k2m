# Lesson shape check: the lesson screen maps over notes, tables, examples and quiz,
# so each must be a list. A string where a list belongs throws at render time and the
# screen comes up empty while every data check still passes.
import json, re, sys

s = open('app.js', encoding='utf-8').read()
i = s.index('var ou=') + len('var ou=')
ou, _ = json.JSONDecoder().raw_decode(s[i:])
bad = []
for L in ou['sections']:
    lid = L.get('id', '?')
    for key in ('notes', 'tables', 'examples', 'quiz'):
        if key in L and not isinstance(L[key], list):
            bad.append(f'{lid}: {key} is {type(L[key]).__name__}, must be a list')
    for t in L.get('tables') or []:
        if not isinstance(t.get('head'), list) or not isinstance(t.get('rows'), list):
            bad.append(f'{lid}: table head/rows must be lists')
        for r in t.get('rows') or []:
            if not isinstance(r, list) or len(r) != len(t['head']):
                bad.append(f'{lid}: table row width {len(r) if isinstance(r, list) else "?"} != head width {len(t["head"])}')
    for e in L.get('examples') or []:
        if not isinstance(e, dict) or 'es' not in e or 'ar' not in e:
            bad.append(f'{lid}: example needs es and ar')
    for q in L.get('quiz') or []:
        if not isinstance(q.get('options'), list) or len(q['options']) != 3:
            bad.append(f'{lid}: quiz needs three options')
        if not isinstance(q.get('optionsAr'), list) or len(q['optionsAr']) != 3:
            bad.append(f'{lid}: quiz needs three Arabic options')
        if not isinstance(q.get('answer'), int) or not 0 <= q['answer'] < 3:
            bad.append(f'{lid}: quiz answer must be 0, 1 or 2')
    for key in ('ar', 'es', 'intro'):
        if not isinstance(L.get(key), str) or not L.get(key):
            bad.append(f'{lid}: {key} missing')
if bad:
    print('LESSON SHAPE FAIL')
    for b in bad:
        print(' -', b)
    sys.exit(1)
print('lesson shape OK (%d lessons)' % len(ou['sections']))
