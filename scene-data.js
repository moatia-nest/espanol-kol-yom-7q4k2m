/* Scenes — real Spanish TV, embedded where it lives.
   Nothing here is uploaded or re-recorded: each scene is a YouTube embed pinned
   to the range that was checked frame by frame, and each line plays from that
   same embed at the second the line is spoken. The Spanish text is what the
   video's own Spanish captions give at that second, not a cleaned-up script:
   where a scene is rough, it says so. */
window.SCENES = [
  {
    id: 'sc-hola',
    title: 'Extra en español · أول لقاء',
    sub: 'سام بيوصل الشقة، وآنا بتصحّح له إسباني',
    level: 'A1',
    rough: false,
    note: 'سام بيتكلم إسباني مكسّر عمداً في المشهد ده، وسطره مكتوب زي ما الترجمة الآلية سمعته.',
    why: 'أول جملة يحتاجها المبتدي: الاسم والجنسية، وبصوت واحد في كل مرة.',
    yt: 'z-dx6kd5f4E',
    watch: 'https://www.youtube.com/watch?v=z-dx6kd5f4E',
    start: 473,
    end: 514,
    lines: [
      { t: 481, e: 489, es: 'Hola. Me llama America. Soy de Sam.', ar: 'أهلاً. اسمي سام. أنا من أمريكا.' },
      { t: 489, e: 497, es: '¿Quieres decir "me llamo Sam"? ¿Te llamas Sam?', ar: 'يعني «اسمي سام»؟ اسمك سام؟' },
      { t: 497, e: 500, es: 'No, me llamo Ana.', ar: 'لأ، اسمي آنا.' },
      { t: 500, e: 508, es: 'No, quiere decir me llamo Sam. Soy americano. Eres americana.', ar: 'لأ، يعني اسمي سام. أنا أمريكي. إنت أمريكية.' },
      { t: 508, e: 514, es: 'Oh, entra.', ar: 'اتفضل، ادخل.' }
    ]
  },
  {
    id: 'sc-restaurante',
    title: 'Aquí no hay quien viva · في المطعم',
    sub: 'إميليو وبيلين بيحجزوا وبيطلبوا',
    level: 'A2',
    rough: false,
    note: 'المشهد كله حجز وطلب أكل وشرب — نفس الكلام اللي هتحتاجه أول يوم في السفر.',
    why: 'حجز وترابيزة ومنيو وطلب شراب، كله في دقيقة ونص.',
    yt: 'vEaGtli3kHg',
    watch: 'https://www.youtube.com/watch?v=vEaGtli3kHg',
    start: 11,
    end: 126,
    lines: [
      { t: 11, e: 19, es: 'Hola, buenas noches. Mire, teníamos una reserva a nombre de Emilio.', ar: 'مساء الخير. كان عندنا حجز باسم إميليو.' },
      { t: 30, e: 34, es: 'Señores, ¿me acompañan a la mesa, por favor?', ar: 'تفضلوا معايا للترابيزة، لو سمحتم.' },
      { t: 49, e: 56, es: 'Aquí tienen la carta.', ar: 'اتفضلوا المنيو.' },
      { t: 90, e: 95, es: '¿Qué desean para beber?', ar: 'تحبوا تشربوا إيه؟' },
      { t: 95, e: 100, es: 'Vino. Un buen vino.', ar: 'نبيت. نبيت كويس.' },
      { t: 117, e: 126, es: 'El menú del día. / No, señor, no tenemos menú del día.', ar: 'منيو اليوم. / لأ يا فندم، مفيش منيو يومي.' }
    ]
  },
  {
    id: 'sc-cena',
    title: 'Cuéntame cómo pasó · على السفرة',
    sub: 'عيلة سنة ١٩٦٨ بتتكلم عن التليفزيون الجديد',
    level: 'A2',
    rough: true,
    note: 'الصوت هنا مش نضيف: كلام متداخل وراديو شغال تحت الكلام. السطور مكتوبة زي ما الترجمة الآلية سمعتها، فممكن يكون فيها غلط.',
    why: 'أعادية جداً: عيلة على السفرة بتتكلم عن حاجة جديدة في البيت.',
    yt: 'qCLz93ObdJU',
    watch: 'https://www.youtube.com/watch?v=qCLz93ObdJU',
    start: 45,
    end: 95,
    lines: [
      { t: 45, e: 51, es: 'Hola. Llegó tarde. / Lo siento.', ar: 'أهلاً. اتأخرت. / آسف.' },
      { t: 51, e: 54, es: '¿Y a esa falda, qué le ha pasado? Se ha vuelto a encoger.', ar: 'والجيبة دي إيه اللي حصلها؟ اتكمشت تاني.' },
      { t: 54, e: 57, es: 'Es la moda, Antonio. Hay modas y modas.', ar: 'دي الموضة يا أنطونيو. فيه موضات وموضات.' },
      { t: 62, e: 70, es: '¿Cuándo te han dicho que van a traer la televisión? / Creo que el viernes.', ar: 'قالولك هيجيبوا التليفزيون امتى؟ / أظن يوم الجمعة.' },
      { t: 70, e: 79, es: 'Pues es muy hermosa. Tiene una pantalla gris muy grande, cuatro botones a la derecha.', ar: 'شكله حلو خالص. شاشته رمادية كبيرة، وأربع زراير على اليمين.' },
      { t: 88, e: 95, es: 'La vamos a pagar a plazos.', ar: 'هنقسّطها.' }
    ]
  }
];
