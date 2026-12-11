# Photo set audit (build 43)

Scope: all 618 files under `img/` (the 600 words plus category extras), checked three ways:
1. tesseract OCR over every full image (found the text-heavy ones).
2. A face-detection pass (OpenCV) over every image, to find photos where a person,
   not the object, is the subject.
3. A visual pass over every image, 40 to a sheet with the word printed under each.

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
