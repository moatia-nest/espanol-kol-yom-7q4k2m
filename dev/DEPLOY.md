# Deploy routine

Every change goes through this, in order. Nothing is "shipped" until step 6 has
been seen on a phone-width screen.

1. Edit `app.js`. Never hand-edit JSON in the middle of the bundle: parse the
   block, change the object, re-serialise it.
2. `node --check app.js`
3. `sh dev/check.sh` — syntax, the eslint no-undef pass, `dupcheck.py`, and
   `dev/levels.py`.
4. Bump the cache: `app.js?v=<sha8>` in `index.html` for any `app.js` change,
   and `var B1="?v=N"` for any image change.
5. Commit and push. Poll the live `index.html` until it serves the new sha8
   (about 50 seconds, sometimes two polls).
6. Open the live site in the cloud browser at 390x844 and look at the screens
   you changed. Screenshot them.

## Level sweep (do this on every deploy)

`dev/levels.py` prints how many categories and words sit on each level, and
fails if a category is parked on a level that has no open chip. That catches
the data side only. The app side has to be clicked:

1. Open الموسوعة.
2. For each level that has content (A1 and A2 today), tap its chip and read the
   subtitle. It must match `dev/levels.py` exactly, e.g. A1 `٣٦٧ كلمة في ١٧
   مجموعة`, A2 `٣١٤ كلمة في ١٣ مجموعة`.
3. Confirm a category that belongs to that level is actually in the list (A2:
   المهن). If a level shows a count but not its categories, the level switch is
   broken again.

Why this exists: on 2026-12-14 the level chip could not switch the encyclopedia
at all. The chip's `onPick` returned early when the picked level matched the
saved place, and the chip's selected state came from that same saved place, so
A2 was both "already selected" and unreachable. Twelve A2 categories (300
words) were invisible behind it. The fix: the chip's value is the level the
screen is actually rendering, and `onPick` always writes the screen state.
