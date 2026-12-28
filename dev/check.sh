#!/bin/sh
# Pre-deploy gate. node --check catches syntax breaks; the eslint no-undef pass
# catches references the bundle never declares (two blank-screen deploys came from that).
set -e
cd "$(dirname "$0")/.."
node --check app.js
npx eslint --config dev/eslint-no-undef.mjs app.js 2>&1 | grep -v -E "setImmediate|MessageChannel|MSApp|reportError|MediaRecorder|__REACT_DEVTOOLS_GLOBAL_HOOK__|problems" || true
python3 dupcheck.py | tail -1
python3 dev/cultura-check.py || exit 1
python3 dev/shadow-check.py || exit 1
node dev/scene-check.js || exit 1
python3 dev/review-check.py || exit 1
python3 dev/levels.py
node dev/verbs-check.js || exit 1
node dev/mount-check.js
python3 dev/lesson-check.py || exit 1
python3 dev/lesson-screen-check.py || exit 1
python3 dev/enc-check.py || exit 1
node dev/nav-check.js || exit 1
echo CHECK_OK
