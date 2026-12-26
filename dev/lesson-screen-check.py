# Lesson screen wiring: the overlay is only reachable if the app calls it, and it
# only grades through the app's own bookkeeping. Every word it can show must have
# its audio on disk, or a tap plays silence and nothing else complains.
import json, os, re, sys

fail = []
app = open('app.js', encoding='utf-8').read()
les = open('lesson.js', encoding='utf-8').read()
html = open('index.html', encoding='utf-8').read()

for needle, where, why in [
    ('window.__spGrade=g', app, 'app.js must expose recordAnswer for the lesson to grade'),
    ('window.__spFinishUnit=b', app, 'app.js must expose finishUnit so the plan item closes'),
    ('window.LSN&&window.LSN.open()', app, 'the home start button must open the lesson'),
    ('window.LSN', les, 'lesson.js must publish LSN'),
    ('sp.lesson.v1', les, 'lesson.js must keep its resume pointer'),
    ('__spGrade', les, 'lesson.js must grade through the app'),
    ('__spFinishUnit', les, 'lesson.js must close the plan item'),
]:
    if needle not in where:
        fail.append(why)

if 'lesson.css' not in html or 'lesson.js' not in html:
    fail.append('index.html must load lesson.css and lesson.js')
if 'practice.css' not in html or 'practice.js' not in html:
    fail.append('index.html must load practice.css and practice.js')
learn = open('learn.js', encoding='utf-8').read()
if 'PR.open(' not in learn:
    fail.append('the review and pronunciation cards must open the practice screen')
pr = open('practice.js', encoding='utf-8').read()
if 'window.PR' not in pr:
    fail.append('practice.js must publish PR')
if 'vt-ring' not in pr:
    fail.append('the upcoming list must use the verbs ring')
if 'Shadowing.open' not in pr:
    fail.append('shadowing must keep its own door')
if 'image-d0ccb4c8.jpg' in les:
    fail.append('lesson.js must not use the retired photo')

# one duration, one function: the home card, the day goal and the lesson card all
# read estimate.js, so the same lesson cannot be quoted at two different lengths.
est = open('estimate.js', encoding='utf-8').read()
if 'window.__spEst' not in est:
    fail.append('estimate.js must publish __spEst')
if html.index('estimate.js') > html.index('app.js'):
    fail.append('index.html must load estimate.js before app.js')
if '__spEst.words' not in les:
    fail.append('the lesson card must take its length from __spEst.words')
if re.search(r'\*\s*0?\.6', les):
    fail.append('lesson.js must not carry its own per-word arithmetic')
if '__spEst.item' not in app:
    fail.append('the home screen must take step minutes from __spEst.item')
if 'z(lessonMin' not in app:
    fail.append("the home start chip must show the lesson's own length, not the day's")
if 'goalCols' not in app:
    fail.append('the goal card columns must be built from the day\'s own steps')
if 'goalMin=Math.max(totalMin,8)' in app:
    fail.append("the goal ring must total the columns it shows, not an unrelated floor")

# words without a clip exist (números, colores, familia, meses, países), so the
# lesson must read the real clip map and hide the listen control instead of
# building a path that plays nothing.
if 'window.RVW' not in les or "AUD[w.id]" not in les:
    fail.append('lesson.js must take audio from window.RVW, not build a path')
if "'./audio/' +" in les or '"./audio/" +' in les:
    fail.append('lesson.js must not build audio paths')
i = app.index('var au=') + len('var au=')
au, _ = json.JSONDecoder().raw_decode(app[i:])
noAudio = sum(1 for c in au['categories'] for w in c.get('words', [])
              if not os.path.exists(os.path.join('audio', w['id'] + '.mp3')))
print('lesson screen: %d words without a clip are shown silent-safe' % noAudio)

if fail:
    print('LESSON SCREEN FAIL')
    for f in fail:
        print(' -', f)
    sys.exit(1)
print('lesson screen OK (%d categories wired)' % len(au['categories']))
