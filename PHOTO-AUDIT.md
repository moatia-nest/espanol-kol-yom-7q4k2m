# Photo set audit (build 43)

Scope: all 618 files under `img/` (the 600 words plus category extras), checked three ways:
1. tesseract OCR over every full image (found the text-heavy ones).
2. A face-detection pass (OpenCV) over every image, to find photos where a person,
   not the object, is the subject.
3. A visual pass over every image, 40 to a sheet with the word printed under each.

## Body category, build 48 (image cache ?v=52)
Ten of the twenty-five replaced after he flagged the nose by eye. The automated passes
had cleared all of these.

Replaced: w104 la nariz (pores close-up), w105 la boca (inside of a mouth), w107 el diente
(a portrait, tooth incidental), w102 el pelo (mall background), w112 el dedo (dark, pointing
at a lamp), w115 la espalda (lying face down on a bed), w116 el corazón (doctor with a
stethoscope, no heart), w119 el hueso (cut bone specimens on black), w111 la mano (clasped
hands in the dark), w117 el estómago (clutching the stomach in pain).

Kept: w103 ojo, w106 oreja, w108 cuello, w109 hombro, w110 brazo, w113 pierna, w114 pie,
w118 sangre, w124 rodilla, w123 lengua, w122 labio, w121 cara, w101 cabeza, w125 cuerpo.
w120 la piel kept but flagged: a skin macro is the only honest treatment and every
alternative was a dermatology photo.

## Status after build 44
Replaced: w027 (bathroom), w625 (first aid box), w141 (employee, colour), w255 (school
facade), w726 (graduates). Image cache version bumped 48 to 49. Credits added for each.

Replaced after the corner pass (build 46, image cache ?v=50):
- w331 la oveja: had a CANON camera watermark in the corner. Now a USDA public-domain
  sheep in a green field.
- w077 caro: had a date stamp 2026.01.17 19:13 next to the price tags. Now molten gold
  being poured, no text or numbers.

Seven replaced in total: w027, w625, w141, w255, w726, w331, w077.

Kept on purpose: w460 (the cup is the subject, the face is beside it), w263 (the marquee
is the cinema), w523 (shelf packaging is incidental), w030 (packets are inside the fridge,
the fridge is the subject), w118 (the label is on the bag itself), w210 (a newspaper page
is the idea of "today"), w148 and w385 (no better openly licensed photo found yet).

## Must replace (5)

| id | word | problem |
| --- | --- | --- |
| w027 | el baño | camera burned in "06/29/2010 14:33" plus the camera name, bottom right |
| w385 | el delantal | hand-written recipe board fills the background, legible; the cook dominates the frame |
| w625 | el botiquín | red pouch with "CARE PLUS First Aid Kit Basic" printed on it, English brand packaging |
| w141 | el empleado | black and white |
| w148 | la fábrica | black and white |

## Worth a second look (8)

| id | word | note |
| --- | --- | --- |
| w460 | el trofeo | a man's face fills half the frame, the cup sits beside him |
| w255 | la escuela | "CENTENNIAL HIGH" readable on the building |
| w263 | el cine | "EDWARDS 16 CINEMAS" marquee readable |
| w523 | la ferretería | "Rose Tool" packaging on the shelf |
| w030 | la nevera | branded packets inside, readable at full size |
| w118 | la sangre | printed label on the blood bag |
| w210 | hoy | a newspaper page, most of the frame is body text |
| w726 | la graduación | an older man with glasses; no cap, gown or ceremony visible |

## Checked and fine
The emotion words (la risa, la tristeza, el miedo, la sorpresa, el cansancio, la vergüenza)
are people on purpose. The same for the jobs (la enfermera, el camarero, el profesor, el
conductor, el entrenador) and the family set. Signs that are the object itself are fine:
la farmacia, la oferta, el precio, barato, la fecha, el titular, el recibo, la receta,
la valla publicitaria, el horario, la llegada.

## Method limits
The OCR pass reads the whole frame. A timestamp smaller than roughly 10 px at the
montage scale can slip past it, which is how w027 survived until now. A second pass that
crops the bottom-right corner of every image and upscales it before OCR closes that gap;
it needs about 6 minutes of compute and had to be dropped for time.
