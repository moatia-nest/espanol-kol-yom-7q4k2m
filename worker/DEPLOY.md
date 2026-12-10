# Deploying the AI worker

The Worker in this folder is a proxy in front of the Gemini API. It needs no build step and no database.

## Route A (recommended): Workers Builds from GitHub

Nothing is pasted anywhere, and every push to `main` redeploys it.

Dashboard settings when importing the repository:

| Setting | Value |
| --- | --- |
| Repository | `moatia-nest/espanol-kol-yom-7q4k2m` |
| Branch | `main` |
| Root directory | `worker` |
| Build command | leave empty |
| Deploy command | `npx wrangler deploy` (the default) |
| Build watch paths (optional) | Exclude `img/*, audio/*, clips/*` so app-only pushes skip the build |

Runtime configuration comes from `wrangler.toml` in this folder: `name = "espanol-ai"`,
`main = "worker.js"`, `compatibility_date`. Workers Builds reads the name, entry point and
compatibility date from that file, and the root directory, commands and watch paths from the
dashboard. No `package.json` is needed: `npx wrangler deploy` fetches Wrangler itself.

Secret: Worker > Settings > Variables and Secrets > Add > type **Secret** > name
`GEMINI_API_KEY` > paste the key > Deploy. The value can never be read back, by anyone.

Check it without revealing anything: open `https://espanol-ai.<subdomain>.workers.dev/`
in a browser. `"key":false` means the secret is missing, `"key":true` means it is set.

## Route B (fallback): paste into the dashboard editor

Workers & Pages > Create application > Start with Hello World! > name `espanol-ai` > Deploy >
Edit code > select all > paste the whole of `worker.js` > Deploy. Needs a desktop browser;
the code editor does not work on a phone.

## What the worker answers

- `GET /` or `GET /health` -> `{ok, service, key, model}` (never the key itself)
- `POST /chat` -> `{ok, reply, correction}`; the correction is short Egyptian Arabic
- `POST /correct` -> `{ok, corrected, explanation}`
- Requests are only accepted with `Origin: https://moatia-nest.github.io`.

## Abuse limits (in worker.js)

| Limit | Value | Cache key | Answer when hit |
| --- | --- | --- | --- |
| Gap between two calls, same IP | 3 s | `rl.internal/cool/<ip>` | 429 `cooldown` - "استنى شوية بين كل رسالة والتانية." |
| Calls per IP per UTC day | 120 | `rl.internal/ipday/<ip>/<date>` | 429 `ip_cap` - "وصلت لحد الاستخدام النهاردة. جرّب تاني بكرة." |
| Calls per IP per minute | 12 | `rl.internal/ip/<ip>/<minute>` | 429 `rate_limited` |
| Calls per UTC day, everyone | 600 | `rl.internal/day/<date>` | 429 `rate_limited` |

All counters live in the per-colo cache (`caches.default`) with an s-maxage, so
they need no storage product and expire on their own. They are per colo and
approximate, not a global ledger.
