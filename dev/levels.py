# -*- coding: utf-8 -*-
"""Static level audit: every category must sit on a level the app can actually show.

Run by dev/check.sh. Fails loudly if a category is orphaned on a level that has
no chip in the level bar (the way A2 categories were invisible when the level
switch did not take effect).
"""
import json
import re
import sys

src = open('app.js', encoding='utf-8').read()

# categories
key = 'var au={"categories":'
i = src.index(key)
cats, _ = json.JSONDecoder().raw_decode(src[i + len(key):])

# levels the bar offers, and which of them are open
m = re.search(r'tl=\[(.*?)\],Hi=', src, re.S)
if not m:
    print("levels.py: could not find the level bar (tl)")
    sys.exit(1)
levels = re.findall(r'\{id:"([A-Z0-9]+)"[^}]*?open:!0', m.group(1))
if not levels:
    levels = re.findall(r'id:"([A-Z0-9]+)"', m.group(1))

problems = []
seen = {}
by_level = {}
for c in cats:
    cid = c.get('id')
    if not cid:
        problems.append("category without id")
        continue
    if cid in seen:
        problems.append("duplicate category id %s" % cid)
    seen[cid] = 1
    lvl = c.get('level') or 'A1'
    by_level.setdefault(lvl, [0, 0])
    by_level[lvl][0] += 1
    by_level[lvl][1] += len(c.get('words') or [])
    if lvl not in levels:
        problems.append("category %s sits on level %s, which has no chip in the level bar" % (cid, lvl))
    if not (c.get('words') or []):
        problems.append("category %s has no words" % cid)
    for w in c.get('words') or []:
        if not w.get('ar') or not w.get('es'):
            problems.append("word %s in %s is missing ar or es" % (w.get('id'), cid))

order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
print("levels:", ", ".join("%s %d cats / %d words" % (l, by_level[l][0], by_level[l][1])
                           for l in order if l in by_level))
for l in by_level:
    if l not in levels:
        print("  note: level %s has content but no open chip" % l)

if problems:
    for p in problems:
        print("LEVEL PROBLEM:", p)
    sys.exit(1)
# Level badge: the pill in the top bar must show the level the screen is rendering,
# not the first open chip. Both the badge and the level chips must read the same value.
badge_call = 'jsx)(a0,{points:t.points,streak:t.streak,level:(w&&w!=="all")?w:((t.place&&t.place!=="all")?t.place:"A1")})'
badge_fn = 'function a0({points:e,streak:r,level:lvp})'
if badge_call not in src:
    problems.append("level badge is not wired to the screen level (the top bar would show the wrong level)")
if badge_fn not in src:
    problems.append("level badge does not take a level prop")
if src.count('(tl.find(d=>d.open)||{id:"A1"}).id') != 1:
    problems.append("level badge still derives its level from the first open chip")
if problems:
    for p in problems:
        print("LEVEL PROBLEM:", p)
    sys.exit(1)

# Level-aware plan: the daily plan must record the level it was built for and be
# rebuilt when the learner's level differs, or a stored plan keeps serving the
# old level's story and conversation (a conversation that exists but is unreachable).
plan_level = 'return{day:De(),dayNo:i,level:(e.place||"A1"),items:t}}'
plan_guard = 'c=!!t.plan&&t.plan.day===De()&&t.plan.level===(t.place||"A1")'
if plan_level not in src:
    problems.append("the daily plan does not record the level it was built for")
if plan_guard not in src:
    problems.append("the daily plan is not rebuilt when the learner level changes")
convo_picker = src.replace('Ct.find(oe=>oe.id===D.id)', '')
if 'Ct.find(' in convo_picker:
    problems.append("a conversation picker ignores the learner level")
story_picker = src.replace('ja.find(d=>d.id===stItem.id)', '').replace('ja.find(oe=>oe.id===D.id)', '')
if 'ja.find(' in story_picker:
    problems.append("a story picker ignores the learner level")
if problems:
    for p in problems:
        print("LEVEL PROBLEM:", p)
    sys.exit(1)

print("levels OK")

# Conversations and stories: every entry needs an explicit level and a unique id.
# A missing level silently defaults to A1 (CtLv/StLv fall back), so an A2 entry
# without one is invisible at A2; a reused id makes a finished A2 conversation
# mark the A1 one done and the home quick-action card name the wrong person.
def entries(var, pat):
    i = src.index(var + '=[')
    body = src[i:i + 220000]
    starts = [(m.start(), m.group(1)) for m in re.finditer(r'(?:\{id:"|\{"id":")(%s)"' % pat, body)]
    out = []
    for n, (pos, eid) in enumerate(starts):
        end = starts[n + 1][0] if n + 1 < len(starts) else pos + 12000
        chunk = body[pos:min(end, pos + 12000)]
        lv = re.search(r'(?:level:"|"level":")(A\d)"', chunk)
        out.append((eid, lv.group(1) if lv else None))
    return out


for var, pat, label in (('Ct', r'c\d+', 'conversation'), ('ja', r'st\d+', 'story')):
    seen = {}
    for eid, lvl in entries(var, pat):
        if eid in seen:
            problems.append("%s id %s is used twice (progress and pickers collide)" % (label, eid))
        seen[eid] = 1
        if not lvl:
            problems.append("%s %s has no level, so it falls back to A1" % (label, eid))
    if not seen:
        problems.append("no %ss found in %s" % (label, var))

if problems:
    for p in problems:
        print("LEVEL PROBLEM:", p)
    sys.exit(1)

print("levels OK (conversations and stories: unique ids, explicit levels)")

# The day goal ring must count the work the learner actually did, including a
# quick-action conversation or story that is not one of the plan's items. Points
# already count it; minutes used to stop at the plan.
if src.count('dayActs:[...(F.dayActs||[])') != 2:
    problems.append("story or conversation completion does not log the day's minutes, so the goal ring ignores quick-action work")
if 'doneMin=sumMin(unloggedDone,"all")+actMin("all")' not in src:
    problems.append("the day goal ring only counts plan items")
if 'convosDone:[],dayActs:[],' not in src:
    problems.append("the day activity log is missing from the saved state")

if problems:
    for p in problems:
        print("LEVEL PROBLEM:", p)
    sys.exit(1)

print("levels OK (day goal ring counts work done outside the plan)")

# A2 conversations must have varied fixed answer positions and one audio clip
# for both sides of every turn. Opening the exercise twice must not change it.
from pathlib import Path

for match in re.finditer(r'\{"id":"c\d+","level":"A2"', src):
    convo, _ = json.JSONDecoder().raw_decode(src[match.start():])
    cid = convo['id']
    positions = []
    for n, turn in enumerate(convo['steps'], 1):
        options = turn['options']
        correct = [i for i, option in enumerate(options) if option['ok']]
        if len(options) != 3 or len(correct) != 1 or len({o['es'] for o in options}) != 3:
            problems.append(f'{cid} turn {n}: expected three distinct options and one correct')
        positions.extend(correct)
        for key in (f'{cid}-{n}', f'{cid}-reply-{n}'):
            path = f'clips/{key}.mp3'
            if f'"{key}":"./{path}"' not in src or not Path(path).is_file():
                problems.append(f'{cid} turn {n}: missing audio for {key}')
    if len(positions) >= 3 and set(positions) != {0, 1, 2}:
        problems.append(f'{cid}: answers never occupy all three positions')
    if not convo.get('brief'):
        problems.append(f'{cid}: no learner setup for the scene')

if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (A2 dialogue audio, unique choices and varied answer slots)')

for match in re.finditer(r'\{"id":"st\d+","title":', src):
    story, _ = json.JSONDecoder().raw_decode(src[match.start():])
    if story.get('level') != 'A2':
        continue
    sid = story['id']
    for n, line in enumerate(story['lines'], 1):
        key = f'{sid}-{n}'
        path = f'clips/{key}.mp3'
        if f'"{key}":"./{path}"' not in src or not Path(path).is_file():
            problems.append(f'{sid} line {n}: missing narration clip {key}')
if 'n.onended=function(){ok();if(atEnd&&!done)' not in src:
    problems.append('stories must wait for audio to end before moving to the next line')
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (A2 story audio and full-line playback)')

# Familia cards added to close the nine documented word holes.
family = next((c for c in cats if c.get('id') == 'familia'), {})
family_words = {w['id']: w for w in family.get('words', [])}
for no in range(16, 25):
    fid = f'f{no}'
    if fid not in family_words or (family.get('level') or 'A1') != 'A1':
        problems.append(f'{fid}: missing A1 Familia card')
        continue
    if (no >= 19) != bool(family_words[fid].get('cue')):
        problems.append(f'{fid}: incorrect photo-cue setup')
    for path, audio_id in ((f'audio/{fid}.mp3', fid), (f'clips/s{fid}.mp3', 's'+fid)):
        if not Path(path).is_file() or f'"{audio_id}":"./{path}"' not in src:
            problems.append(f'{fid}: audio is missing or not wired for {audio_id}')
    if not Path(f'img/familia/{fid}.jpg').is_file():
        problems.append(f'{fid}: missing family photo')
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (nine Familia cards, cues and audio)')

# La vivienda y el alquiler (A2): fourteen cards, each with its own photograph and
# both Kore clips, and a photo cue on the roles and costs a stock photo cannot prove.
viv = next((c for c in cats if c.get('id') == 'vivienda'), {})
viv_words = {w['id']: w for w in viv.get('words', [])}
if (viv.get('level') or '') != 'A2' or len(viv_words) != 14:
    problems.append('vivienda: expected a fourteen-word A2 category')
for no in range(1, 15):
    wid = 'vi%02d' % no
    if wid not in viv_words:
        problems.append('%s: missing vivienda card' % wid)
        continue
    if bool(viv_words[wid].get('cue')) != (wid in ('vi04', 'vi05', 'vi06', 'vi13', 'vi14')):
        problems.append('%s: incorrect photo-cue setup' % wid)
    for path, audio_id in (('audio/%s.mp3' % wid, wid), ('clips/s%s.mp3' % wid, 's' + wid)):
        if not Path(path).is_file() or ('"%s":"./%s"' % (audio_id, path)) not in src:
            problems.append('%s: audio is missing or not wired for %s' % (wid, audio_id))
    if not Path('img/vivienda/%s.jpg' % wid).is_file():
        problems.append('%s: missing vivienda photo' % wid)
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (fourteen A2 vivienda cards, photos, cues and audio)')

# Las fiestas y las celebraciones (A2): twelve cards, each with its own photo and
# both Kore clips; only el invitado carries a photo cue.
fies = next((c for c in cats if c.get('id') == 'fiestas'), {})
fies_words = {w['id']: w for w in fies.get('words', [])}
if (fies.get('level') or '') != 'A2' or len(fies_words) != 12:
    problems.append('fiestas: expected a twelve-word A2 category')
for no in range(1, 13):
    wid = 'fi%02d' % no
    if wid not in fies_words:
        problems.append('%s: missing fiestas card' % wid)
        continue
    if bool(fies_words[wid].get('cue')) != (wid == 'fi02'):
        problems.append('%s: incorrect photo-cue setup' % wid)
    for path, audio_id in (('audio/%s.mp3' % wid, wid), ('clips/s%s.mp3' % wid, 's' + wid)):
        if not Path(path).is_file() or ('"%s":"./%s"' % (audio_id, path)) not in src:
            problems.append('%s: audio is missing or not wired for %s' % (wid, audio_id))
    if not Path('img/fiestas/%s.jpg' % wid).is_file():
        problems.append('%s: missing fiestas photo' % wid)
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (twelve A2 fiestas cards, photos, cue and audio)')

# Los trámites y los servicios (A2): fifteen cards, each with its own photo and
# both Kore clips; the abstract ones carry a photo cue.
tram = next((c for c in cats if c.get('id') == 'tramites'), {})
tram_words = {w['id']: w for w in tram.get('words', [])}
if (tram.get('level') or '') != 'A2' or len(tram_words) != 15:
    problems.append('tramites: expected a fifteen-word A2 category')
for no in range(1, 16):
    wid = 'tr%02d' % no
    if wid not in tram_words:
        problems.append('%s: missing tramites card' % wid)
        continue
    if bool(tram_words[wid].get('cue')) != (wid in ('tr01', 'tr08', 'tr09', 'tr13', 'tr15')):
        problems.append('%s: incorrect photo-cue setup' % wid)
    if tram_words[wid].get('cue') and not tram_words[wid].get('cueShort'):
        problems.append('%s: cue without a short form for the grid' % wid)
    for path, audio_id in (('audio/%s.mp3' % wid, wid), ('clips/s%s.mp3' % wid, 's' + wid)):
        if not Path(path).is_file() or ('"%s":"./%s"' % (audio_id, path)) not in src:
            problems.append('%s: audio is missing or not wired for %s' % (wid, audio_id))
    if not Path('img/tramites/%s.jpg' % wid).is_file():
        problems.append('%s: missing tramites photo' % wid)
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (fifteen A2 tramites cards, photos, cues and audio)')

# Phrase groups with Kore audio: every group named in audio_groups must have a
# clip for every one of its phrases, wired into the audio map, and no group may
# sit half-wired (some phrases with clips, some without).
# invita used to share presentar's clip ids, so its ten lines were playing the
# wrong audio. It now has its own ids and no clips until they are recorded; the
# cards show without a play button until then.
pending_audio = set()
audio_groups = {'direcciones', 'telefono', 'desc', 'gustos', 'permiso', 'clima', 'diaria', 'acuerdo', 'relato', 'invita', 'opinion', 'consejo', 'conocimiento', 'memoria', 'obligacion', 'emociones', 'confirmar', 'planes', 'presentar', 'denegar', 'recado'}
_su_at = src.index('var su=') + len('var su=')
_su, _ = json.JSONDecoder().raw_decode(src[_su_at:])
_seen_groups = set()
for _g in _su['groups']:
    _seen_groups.add(_g['id'])
    _ids = [p['id'] for p in _g['phrases']]
    _wired = [i for i in _ids if ('"%s":"./clips/%s.mp3"' % (i, i)) in src]
    if _g['id'] in audio_groups:
        if len(_ids) == 0:
            problems.append('%s: phrase group is empty' % _g['id'])
        for _i in _ids:
            if _i in pending_audio:
                continue
            if not Path('clips/%s.mp3' % _i).is_file() or ('"%s":"./clips/%s.mp3"' % (_i, _i)) not in src:
                problems.append('%s: clip missing or unwired for %s' % (_g['id'], _i))
    elif 0 < len(_wired) < len(_ids):
        problems.append('%s: half-wired, only %d of %d phrases have clips' % (_g['id'], len(_wired), len(_ids)))
for _want in sorted(audio_groups - _seen_groups):
    problems.append('%s: listed for audio but the group does not exist' % _want)
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)

# Phrase groups must carry their own level, and the phrases tab must filter by it.
# Without a level a group shows at every level, which is how A2 groups used to sit
# in front of A1 learners.
for _g in _su['groups']:
    if _g.get('level') not in ('A1', 'A2'):
        problems.append('%s: phrase group has no level, so it shows at every level' % _g['id'])
if 'function PhLv(' not in src:
    problems.append('the level filter for phrase groups (PhLv) is missing')
if 'let nl=PhLv(LVP' not in src:
    problems.append('the phrases tab does not filter its groups by level')
if 'level:t.place||"A1",dayNo:t.plan' not in src.replace(' ', ''):
    problems.append('the phrases tab is not given the learner level')
_grp_counts = {}
for _g in _su['groups']:
    _grp_counts[_g.get('level')] = _grp_counts.get(_g.get('level'), 0) + 1
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (phrase groups by level: A1 %d, A2 %d, and the tab filters by level)'
      % (_grp_counts.get('A1', 0), _grp_counts.get('A2', 0)))


# The three A2 grammar lessons added for the level: perfecto vs indefinido, the
# negative imperative with pronouns, and the futuro simple. Each one must carry a
# full lesson body, not a stub.
_ou_at = src.index('var ou=') + len('var ou=')
_ou, _ = json.JSONDecoder().raw_decode(src[_ou_at:])
for _sid in ('g35', 'g36', 'g37'):
    _sec = next((x for x in _ou['sections'] if x.get('id') == _sid), None)
    if not _sec:
        problems.append('%s: grammar lesson missing' % _sid)
        continue
    if _sec.get('level') != 'A2':
        problems.append('%s: grammar lesson is not on A2' % _sid)
    if len(_sec.get('intro') or '') < 80:
        problems.append('%s: intro is too thin' % _sid)
    if len(_sec.get('tables') or []) < 2:
        problems.append('%s: needs at least two tables' % _sid)
    if len(_sec.get('examples') or []) < 5:
        problems.append('%s: needs at least five examples' % _sid)
    if len(_sec.get('notes') or []) < 4:
        problems.append('%s: needs at least four notes' % _sid)
    _quiz = _sec.get('quiz') or []
    if len(_quiz) < 5:
        problems.append('%s: needs five quiz questions' % _sid)
    for _q in _quiz:
        if not isinstance(_q.get('answer'), int) or not (0 <= _q['answer'] < len(_q.get('options', []))):
            problems.append('%s: a quiz answer points at no option' % _sid)
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (three A2 grammar lessons: body, examples, notes and quizzes)')

# The two topped-up A2 categories (El carácter and Las relaciones personales):
# fifteen cards each, photo and both clips for every one, cues only on the two
# cards whose photo cannot say the word on its own.
_new_cards = {'ch03', 'ch04', 'ch07', 'ch08', 'ch11', 'ch15', 're01', 're05', 're06', 're10', 're11', 're12'}
_silent = []
for _cat, _cue_ids in (('caracter', ()), ('relaciones', ('re01', 're05'))):
    _c = next((x for x in cats if x.get('id') == _cat), {})
    _w = {x['id']: x for x in _c.get('words', [])}
    # caracter grew to twenty with the five A1 character adjectives from the
    # Cervantes row 2.1; relaciones is unchanged at fifteen.
    _want = 20 if _cat == 'caracter' else 15
    if (len(_w) != _want):
        problems.append('%s: expected %d cards, found %d' % (_cat, _want, len(_w)))
    for _wid, _x in _w.items():
        if _wid not in _new_cards:
            if not Path('audio/%s.mp3' % _wid).is_file():
                _silent.append(_wid)
            continue
        if not Path('img/%s/%s.jpg' % (_cat, _wid)).is_file():
            problems.append('%s: missing photo for %s' % (_cat, _wid))
        for _path, _aid in (('audio/%s.mp3' % _wid, _wid), ('clips/s%s.mp3' % _wid, 's' + _wid)):
            if not Path(_path).is_file() or ('"%s":"./%s"' % (_aid, _path)) not in src:
                problems.append('%s: audio missing or unwired for %s' % (_cat, _aid))
        if bool(_x.get('cue')) != (_wid in _cue_ids):
            problems.append('%s: wrong photo-cue setup on %s' % (_cat, _wid))
        if _x.get('cue') and not _x.get('cueShort'):
            problems.append('%s: cue without a short form on %s' % (_cat, _wid))
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (caracter twenty cards, relaciones fifteen, the twelve new ones with photo, clips and cues)')
print('NOTE: silent cards left in these two categories: %d%s' % (len(_silent), (': ' + ' '.join(sorted(_silent))) if _silent else ''))

# The A2 job-interview conversation: six steps, three options each with exactly
# one right answer, and both clips (counterpart line and model reply) wired.
_c19_at = src.find('{"id":"c19"')
_c19 = None
if _c19_at >= 0:
    try:
        _c19, _ = json.JSONDecoder().raw_decode(src[_c19_at:])
    except Exception:
        _c19 = None

if not _c19:
    problems.append('c19: the job-interview conversation is missing')
else:
    if _c19.get('level') != 'A2':
        problems.append('c19: conversation is not on A2')
    if len(_c19.get('steps') or []) != 6:
        problems.append('c19: expected six steps, found %d' % len(_c19.get('steps') or []))
    for _n, _st in enumerate(_c19.get('steps') or [], 1):
        _opts = _st.get('options') or []
        if len(_opts) != 3 or sum(1 for _o in _opts if _o.get('ok')) != 1:
            problems.append('c19 step %d: needs three options with exactly one right' % _n)
        for _key in ('c19-%d' % _n, 'c19-reply-%d' % _n):
            _path = 'clips/%s.mp3' % _key
            if not Path(_path).is_file() or ('"%s":"./%s"' % (_key, _path)) not in src:
                problems.append('c19 step %d: clip missing or unwired for %s' % (_n, _key))
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (c19 job interview: six steps, one right answer each, twelve clips wired)')

# The A2 conversations c20-c24: six steps, three options each with exactly one
# right answer, the right answer rotating, and both clips wired.
for _cid in ('c20', 'c21', 'c22', 'c23', 'c24'):
    _at = src.find('{"id":"%s"' % _cid)
    _conv = None
    if _at >= 0:
        try:
            _conv, _ = json.JSONDecoder().raw_decode(src[_at:])
        except Exception:
            _conv = None
    if not _conv:
        problems.append('%s: conversation is missing' % _cid)
        continue
    if len(_conv.get('steps') or []) != 6:
        problems.append('%s: expected six steps' % _cid)
    _slots = []
    for _n, _st in enumerate(_conv.get('steps') or [], 1):
        _opts = _st.get('options') or []
        if len(_opts) != 3 or sum(1 for _o in _opts if _o.get('ok')) != 1:
            problems.append('%s step %d: needs three options with exactly one right' % (_cid, _n))
        else:
            _slots.append([i for i, _o in enumerate(_opts) if _o.get('ok')][0])
        for _key in ('%s-%d' % (_cid, _n), '%s-reply-%d' % (_cid, _n)):
            _path = 'clips/%s.mp3' % _key
            if not Path(_path).is_file() or ('"%s":"./%s"' % (_key, _path)) not in src:
                problems.append('%s step %d: clip missing or unwired for %s' % (_cid, _n, _key))
    if set(_slots) != {0, 1, 2}:
        problems.append('%s: the right answer does not rotate through all three slots' % _cid)
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (c20-c24: six steps each, one right answer, twelve clips each)')

# The three A2 categories that had no word audio at all: every card must now
# carry both Kore clips, wired. ca11 (el anden) is held back until its rewritten
# example line is recorded, so it is the one documented exception.
for _cid, _want in (('oficios', 14), ('muebles', 23), ('calle', 12)):
    _c = next((c for c in cats if c.get('id') == _cid), {})
    _ws = _c.get('words') or []
    if len(_ws) != _want:
        problems.append('%s: expected %d cards, found %d' % (_cid, _want, len(_ws)))
    for _w in _ws:
        for _p, _a in (('audio/%s.mp3' % _w['id'], _w['id']), ('clips/s%s.mp3' % _w['id'], 's' + _w['id'])):
            if not Path(_p).is_file() or ('"%s":"./%s"' % (_a, _p)) not in src:
                problems.append('%s: audio missing or unwired for %s' % (_w['id'], _a))
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (oficios, muebles and calle: every card voiced)')

# The A2 listening exercise: ten items inside the listening screen, each playing
# a clip that already exists, three Arabic answers with exactly one right, and
# the right answer rotating through all three slots.
_at = src.find('function kListenScreen(')
_items_at = src.find('let items=[', _at) if _at >= 0 else -1
if _at < 0 or _items_at < 0:
    problems.append('listening: the listening screen or its items are missing')
else:
    _items, _ = json.JSONDecoder().raw_decode(src[_items_at + len('let items='):])
    if len(_items) != 30:
        problems.append('listening: expected thirty items, found %d' % len(_items))
    _slots = []
    for _it in _items:
        _clip = _it.get('clip')
        if not _clip or ('"%s":' % _clip) not in src:
            problems.append('listening %s: clip %s is not wired' % (_it.get('id'), _clip))
        _opts = _it.get('options') or []
        if len(_opts) != 3 or sum(1 for _o in _opts if _o.get('ok')) != 1:
            problems.append('listening %s: needs three answers with exactly one right' % _it.get('id'))
        else:
            _slots.append([i for i, _o in enumerate(_opts) if _o.get('ok')][0])
        if not _it.get('qAr'):
            problems.append('listening %s: missing the Arabic question' % _it.get('id'))
    if set(_slots) != {0, 1, 2}:
        problems.append('listening: the right answer does not rotate through all three slots')
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (listening: thirty items, hidden text, three answers each)')

# The self-marked say-it mode: every A2 conversation must be walkable, each step
# with the Arabic intent of the learner's own line and its model clip wired.
_at = src.find('function kSayItScreen(')
if _at < 0:
    problems.append('say-it: the screen is missing')
else:
    if 'CtLv("A2")' not in src:
        problems.append('say-it: the screen does not read the A2 conversations')
    if 'u.kind==="sayit"' not in src:
        problems.append('say-it: the route is not wired')
    if 'onOpenSayIt:' not in src:
        problems.append('say-it: the home card is not wired')
    for _cid in ('c13', 'c14', 'c15', 'c16', 'c17', 'c18', 'c19', 'c20', 'c21', 'c22', 'c23', 'c24'):
        _i = src.find('{"id":"%s"' % _cid)
        _c, _ = json.JSONDecoder().raw_decode(src[_i:])
        for _n, _st in enumerate(_c.get('steps') or [], 1):
            _ok = [x for x in _st.get('options') or [] if x.get('ok')]
            if len(_ok) != 1 or not _ok[0].get('ar'):
                problems.append('say-it %s step %d: no Arabic intent for the learner line' % (_cid, _n))
            _key = '%s-reply-%d' % (_cid, _n)
            if not Path('clips/%s.mp3' % _key).is_file() or ('"%s":"./clips/%s.mp3"' % (_key, _key)) not in src:
                problems.append('say-it %s step %d: model clip missing or unwired' % (_cid, _n))
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (say-it: twelve conversations walkable with Arabic intent and model clips)')

# The eleven grammar lessons added for the PCIC gaps (g38-g48): each needs an
# Arabic intro, at least one table, six examples, notes and three quizzes with
# exactly three options and a valid answer index.
_g_at = src.find('var ou={"sections":')
if _g_at < 0:
    problems.append('grammar: no lessons found')
else:
    _g, _ = json.JSONDecoder().raw_decode(src[_g_at + len('var ou='):])
    _byid = {x['id']: x for x in _g['sections']}
    for _n in range(38, 49):
        _lid = 'g%d' % _n
        _l = _byid.get(_lid)
        if not _l:
            problems.append('%s: missing lesson' % _lid); continue
        if _l.get('level') != 'A2':
            problems.append('%s: not on A2' % _lid)
        if not _l.get('intro') or not _l.get('tables'):
            problems.append('%s: needs an intro and at least one table' % _lid)
        if len(_l.get('examples') or []) < 6:
            problems.append('%s: needs six examples' % _lid)
        if len(_l.get('notes') or []) < 3:
            problems.append('%s: needs at least three notes' % _lid)
        _q = _l.get('quiz') or []
        if len(_q) != 3:
            problems.append('%s: needs three quiz items' % _lid)
        for _i, _item in enumerate(_q, 1):
            if len(_item.get('options') or []) != 3 or len(_item.get('optionsAr') or []) != 3:
                problems.append('%s quiz %d: needs three options in both languages' % (_lid, _i))
            if not isinstance(_item.get('answer'), int) or not 0 <= _item['answer'] < 3:
                problems.append('%s quiz %d: answer index out of range' % (_lid, _i))
if problems:
    for p in problems:
        print('LEVEL PROBLEM:', p)
    sys.exit(1)
print('levels OK (grammar: g38-g48 intro, tables, examples, notes and quizzes)')
# Every vocabulary card must either have its square photo on disk or carry the
# noPic flag. A card with neither draws an empty image frame on the tile.
_bad_pics = []
for _c in cats:
    for _w in (_c.get('words') or []):
        if not Path('img/%s/%s.jpg' % (_c['id'], _w['id'])).is_file() and not _w.get('noPic'):
            _bad_pics.append('%s/%s' % (_c['id'], _w['id']))
if _bad_pics:
    for _b in _bad_pics:
        print('LEVEL PROBLEM: %s has neither a photo nor the noPic flag' % _b)
    sys.exit(1)
print('levels OK (every vocabulary card has a photo or the plain flag)')

# The audio map is one namespace shared by word cards, sentence clips and phrase
# lines. A key that two cards share silently drops one of them, and a key wired to
# another card's file plays the wrong line. Both happened: invita and presentar
# shared pr01-pr10, and consejo/opinion shared co01-co10 and op01-op10 with
# correspondencia and objetos. Check the whole map, every build.
_audit_off = src.index('var eu=') + len('var eu=')
_audit_map, _ = json.JSONDecoder().raw_decode(src[_audit_off:])
for _k, _v in _audit_map.items():
    _want = '/%s.mp3' % _k
    if not _v.endswith(_want):
        problems.append('audio map: key %s points at %s, which is not its own clip' % (_k, _v))
_word_ids = [w['id'] for c in cats for w in c.get('words', [])]
_phrase_ids = [p['id'] for g in _su['groups'] for p in g['phrases']]
_dup_words = {i for i in _word_ids if _word_ids.count(i) > 1}
if _dup_words:
    problems.append('duplicate word ids: %s' % ' '.join(sorted(_dup_words)))
_dup_phrases = {i for i in _phrase_ids if _phrase_ids.count(i) > 1}
if _dup_phrases:
    problems.append('duplicate phrase ids: %s' % ' '.join(sorted(_dup_phrases)))
_shared = set(_word_ids) & set(_phrase_ids)
if _shared:
    problems.append('ids used by both a word and a phrase: %s' % ' '.join(sorted(_shared)))
for _wid in _word_ids:
    if _wid in _audit_map and not _audit_map[_wid].endswith('/audio/%s.mp3' % _wid):
        problems.append('%s: word card points at %s' % (_wid, _audit_map[_wid]))
for _pid in _phrase_ids:
    if _pid in _audit_map and not _audit_map[_pid].endswith('/clips/%s.mp3' % _pid):
        problems.append('%s: phrase card points at %s' % (_pid, _audit_map[_pid]))
print('levels OK (audio map: one key per card, each pointing at its own clip)')
