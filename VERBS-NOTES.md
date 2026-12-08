# Verbs category: source notes

Written by the builder run that took over verbs (the last A1 category).
The previous run believed it had left notes in the repo; it had not. This file is the state.

Category: 25 words, ids w276-w300. Image path in app.js: ./img/<id>/<id>.jpg
Cards are square (object-fit: cover), so every photo is cropped 3:2 at 960px wide with the subject centred.

Credits live in the app.js map `il` (id -> {es, ar, cat, title, creator, license, licUrl, page, provider, edited}).
The png/jpg flag set is `V1`; the cache-busting version tag is `B1` (?v=N).

## Status: 22 of 25 sourced (all CC0 or public domain, no CC BY needed so far)

| id | word | status | what the card shows | source |
|---|---|---|---|---|
| w276 | ser | picked | A portrait: a smiling woman's face, i.e. who she is. Label stays the verb. | Smiling Woman / Matt Moloney / CC0 1.0 / https://stocksnap.io/photo/smiling-woman-W6GFOSFAXA |
| w277 | estar | picked | A man sitting on the ground leaning back: a state, not a place. | Guy Man / Wilfred Iven / CC0 1.0 / https://stocksnap.io/photo/guy-man-CETUCG0ID4 |
| w278 | tener | picked | Two hands holding a jar. Having/holding. | Close hands holding mason jar / غير معروف / CC0 1.0 / https://www.rawpixel.com/image/5974962/photo-image-xmas-light-celebration |
| w279 | hacer | picked | Hands kneading dough. Making. | Free person kneading dough photo / غير معروف / CC0 1.0 / https://www.rawpixel.com/image/5904398/photo-image-public-domain-hand-person |
| w280 | ir | picked | A woman walking away down a road. | Free woman walking road image / غير معروف / CC0 1.0 / https://www.rawpixel.com/image/5922244/photo-image-background-public-domain-woman |
| w282 | comer | picked | A man eating. | Man Eating / Oliver%20Sj%F6str%F6m / CC0 1.0 / https://stocksnap.io/photo/man-eating-PTPFNIQGTQ |
| w283 | beber | picked | A man drinking from a mug. | Drinking Coffee / Matt Moloney / CC0 1.0 / https://stocksnap.io/photo/drinking-coffee-S2LOSIFVEH |
| w286 | ver | picked | A person looking through binoculars. | Person Binoculars / Matt Bango / CC0 1.0 / https://stocksnap.io/photo/person-binoculars-XJGWNPOJ3G |
| w287 | querer | picked | A hand reaching out on a sunlit path. Wanting. | Hand Reach / غير معروف / CC0 1.0 / https://www.rawpixel.com/image/5969831/hand-reach |
| w289 | saber | picked | A class with hands raised. CHECK COLOUR: archival scan, may be vintage. | Students Classroom Leakey, Texas, San / U.S. National Archives / CC0 1.0 / https://www.rawpixel.com/image/8766023/photo-image-vintage-table-room |
| w290 | comprar | picked | A hand handing a banknote across a counter. The transaction, not the shop. | Free shopping and payment image / غير معروف / CC0 1.0 / https://www.rawpixel.com/image/5903348/photo-image-public-domain-hand-person |
| w291 | trabajar | picked | A carpenter's hands with a plane. Replaces the open-office photo. | Carpenter Working / Burst / CC0 1.0 / https://stocksnap.io/photo/carpenter-working-ZMQNOXQMZO |
| w292 | vivir | picked | A parent and a baby at home in a living room. | Father Baby / Direct Media / CC0 1.0 / https://stocksnap.io/photo/father-baby-6WRNAIQGJZ |
| w293 | dormir | picked | A woman asleep in bed. | Woman Sleeping / Bruce Mars / CC0 1.0 / https://stocksnap.io/photo/woman-sleeping-H1Z9XKGSBQ |
| w294 | leer | picked | A young woman reading in a meadow. | Free young woman reading book / غير معروف / CC0 1.0 / https://www.rawpixel.com/image/5920972/photo-image-book-public-domain-person |
| w295 | escribir | picked | A hand writing with a pen on paper. | Writing Paper / Helloquence / CC0 1.0 / https://stocksnap.io/photo/writing-paper-KU273L0WTW |
| w296 | abrir | picked | A door standing ajar with light behind it. | A dimly lit hallway with a partially open door, illuminated by blue and purple lighting. The hallway features a staircas / Nilo Velez / CC0 1.0 / https://wordpress.org/photos/photo/811677c56e/ |
| w297 | cerrar | picked | Closed blue shutters. WEAK: shows the result, not the act. Keep hunting a hand closing a door. | Closed Door / غير معروف / CC0 1.0 / https://www.rawpixel.com/image/6073347/closed-door |
| w298 | caminar | picked | A woman walking a dog on a path. | Walking Dog / Mike Moloney / CC0 1.0 / https://stocksnap.io/photo/walking-dog-WMJHBVRTOI |
| w299 | viajar | picked | Travellers with luggage at an airport. CHECK COLOUR: archival scan. | Travelers airport, location unknown, date / غير معروف / CC0 1.0 / https://www.rawpixel.com/image/6111420/photo-image-public-domain-persons-business |
| w300 | aprender | picked | A child doing homework at a table. Deliberately not the raised-hand motif used for saber. | Child Homework / Direct Media / CC0 1.0 / https://stocksnap.io/photo/child-homework-GV5GIEXDBA |

## Still unsourced

| id | word | what it needs |
|---|---|---|
| w281 | venir | someone coming through a doorway toward the camera, or walking up a path toward the viewer. Direction of travel is the word, so the subject must face the camera. |
| w284 | hablar | two people turned toward each other mid-conversation at a table or bench. Not a phone call, not an engraving. |
| w288 | poder | someone lifting or carrying something heavy, or a climber mid-move. Effort shows ability. |

## Rules applied

- No two cards in the category share a motif: saber is the raised hand in class, aprender is the child working alone.
- comprar must not repeat the market category stall motif, so it shows a payment, not a shop.
- cerrar must show the act, not a closed thing. Current pick does not meet that yet.
- Cards for abstractions show the scene that performs the verb; the label stays the verb, never the noun.

## Sourcing tools

Candidate fetching scripts and downloaded candidates live in /downloads/verbs (fetch.py for Wikimedia Commons,
fetch_ov.py for the Openverse API; ov/cands.json holds every candidate with a ready credit dict).
