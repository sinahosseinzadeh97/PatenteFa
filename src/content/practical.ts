/**
 * src/content/practical.ts
 * The practical exam («آزمونِ عملی», features.md §55): what the examiner says in the car,
 * what the learner may say back, and a short guide to the road from foglio rosa to licence.
 *
 * Commands are common examiner and instructor phrasing, not an official list: no source
 * publishes one, and each examiner words things a little differently. Every command is in
 * the formal «Lei» form. Within a set every Persian meaning is distinct, because the drill
 * (src/lib/practical-drill.ts) uses the set's other meanings as the wrong choices; that is
 * what makes «destra / sinistra» and «seconda / terza» the real test.
 *
 * Persian follows .agent/rules/glossary.md (میدان، تقاطع، خط عبور، آزادراه، نورِ پایین…).
 * Guide facts were read on 2026-12-05 from: Codice della strada artt. 121–122 (text as
 * amended to 25/04/2026), MIT circular prot. 7456 of 29/03/2017 §7.5 (the three phases of
 * the category B test), and DM n. 294 of 17/11/2025 (mandatory autoscuola lessons).
 * Checked by tests/practical.test.ts.
 */

export interface ExaminerCommand {
  it: string;
  fa: string;
  note?: string;
}

/**
 * Recorded audio of a command or phrase, rendered once with ElevenLabs (voice «Carmelo La
 * Rosa», HuK8QKF35exsCh2e7fLT, model eleven_v4) and served from public/. The file name is
 * the Italian text folded to a slug, so editing a command's text needs a new recording;
 * tests/practical.test.ts fails until it exists.
 */
export function audioPath(it: string): string {
  const slug = it.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `/audio/practical/${slug}.mp3`;
}

export interface CommandSet {
  id: string;
  titleFa: string;
  commands: ExaminerCommand[];
}

export const COMMAND_SETS: CommandSet[] = [
  {
    id: "direzione",
    titleFa: "مسیر: راست، چپ، مستقیم",
    commands: [
      { it: "Al prossimo incrocio giri a destra.", fa: "سرِ تقاطعِ بعدی به راست بپیچ.", note: "giri = بپیچ؛ destra = راست." },
      { it: "Al prossimo incrocio giri a sinistra.", fa: "سرِ تقاطعِ بعدی به چپ بپیچ.", note: "sinistra = چپ." },
      { it: "Prosegua dritto.", fa: "مستقیم ادامه بده.", note: "prosegua = ادامه بده؛ dritto = مستقیم." },
      { it: "Prenda la prima a destra.", fa: "اولین خیابان به راست بپیچ.", note: "la prima = اولین (خیابان)." },
      { it: "Alla seconda traversa giri a destra.", fa: "دومین خیابانِ فرعی به راست بپیچ.", note: "traversa = خیابانِ فرعی که از خیابانِ تو جدا می‌شود." },
      { it: "Alla seconda traversa giri a sinistra.", fa: "دومین خیابانِ فرعی به چپ بپیچ." },
      { it: "Al semaforo giri a sinistra.", fa: "سرِ چراغ راهنمایی به چپ بپیچ.", note: "semaforo = چراغ راهنمایی." },
      { it: "In fondo alla strada giri a destra.", fa: "تهِ خیابان به راست بپیچ.", note: "in fondo = ته، انتها." },
    ],
  },
  {
    id: "rotatoria",
    titleFa: "میدان",
    commands: [
      { it: "Alla rotatoria prenda la prima uscita.", fa: "در میدان، از خروجیِ اول بیرون برو.", note: "به میدان rotatoria یا rotonda می‌گویند. uscita = خروجی." },
      { it: "Alla rotatoria prenda la seconda uscita.", fa: "در میدان، از خروجیِ دوم بیرون برو.", note: "seconda = دوم." },
      { it: "Alla rotonda prenda la terza uscita.", fa: "در میدان، از خروجیِ سوم بیرون برو.", note: "terza = سوم." },
      { it: "Alla rotonda torniamo indietro.", fa: "میدان را دور بزن و از همان راهی که آمدی برگرد.", note: "torniamo indietro = برمی‌گردیم. ممتحن گاهی با «ما» حرف می‌زند: andiamo، torniamo." },
      { it: "Alla rotonda vada dritto.", fa: "در میدان، از خروجیِ روبه‌رو بیرون برو.", note: "dritto در میدان یعنی خروجی‌ای که روبه‌رویت است، نه لزوماً خروجیِ دوم." },
    ],
  },
  {
    id: "fermata",
    titleFa: "ایستادن و راه افتادن",
    commands: [
      { it: "Accosti a destra appena può.", fa: "هر وقت توانستی، سمتِ راست کنار بزن و بایست.", note: "accostare = کنار زدن؛ appena può = به‌محضِ اینکه توانستی." },
      { it: "Si fermi qui.", fa: "همین‌جا بایست.", note: "si fermi = بایست؛ qui = اینجا." },
      { it: "Si fermi dietro la macchina bianca.", fa: "پشتِ ماشینِ سفید بایست.", note: "dietro = پشتِ؛ bianca = سفید." },
      { it: "Riparta pure.", fa: "راه بیفت.", note: "ripartire = دوباره راه افتادن؛ pure اینجا یعنی «بفرما»." },
      { it: "Rallenti.", fa: "سرعتت را کم کن.", note: "rallentare = کم کردنِ سرعت." },
      { it: "Spenga il motore.", fa: "موتور را خاموش کن.", note: "spegnere = خاموش کردن." },
    ],
  },
  {
    id: "manovre",
    titleFa: "مانورها",
    commands: [
      { it: "Parcheggi dietro la macchina blu.", fa: "پشتِ ماشینِ آبی، موازیِ جدول پارک کن.", note: "پارکِ موازی (پارکِ دوبل): بینِ دو ماشینِ پارک‌شده یا پشتِ یکی، موازیِ لبه‌ی خیابان." },
      { it: "Parcheggi a pettine in retromarcia.", fa: "با دنده‌عقب، عمود بر جدول پارک کن.", note: "a pettine = عمودی، مثلِ دندانه‌های شانه؛ in retromarcia = با دنده‌عقب." },
      { it: "Parcheggi a spina di pesce.", fa: "مورب پارک کن.", note: "a spina di pesce = اریب، مثلِ تیغِ ماهی." },
      { it: "Faccia inversione di marcia.", fa: "دور بزن.", note: "در آزمون با دنده‌جلو و دنده‌عقب انجامش می‌دهی." },
      { it: "Faccia retromarcia fino all'albero.", fa: "با دنده‌عقب تا کنارِ درخت برو.", note: "fare retromarcia = دنده‌عقب رفتن؛ albero = درخت." },
      { it: "Esca dal parcheggio.", fa: "از جای پارک بیرون بیا.", note: "uscire = بیرون آمدن." },
      { it: "Si fermi sulla linea.", fa: "دقیقاً روی خط بایست.", note: "ایستادن در نقطه‌ی معین: درست همان‌جایی که ممتحن نشان می‌دهد." },
    ],
  },
  {
    id: "strada",
    titleFa: "خط عبور، آزادراه و تابلوها",
    commands: [
      { it: "Cambi corsia a sinistra.", fa: "به خطِ عبورِ سمتِ چپ برو.", note: "corsia = خط عبور." },
      { it: "Si sposti nella corsia di destra.", fa: "به خطِ عبورِ سمتِ راست برو.", note: "si sposti = جابه‌جا شو." },
      { it: "Mantenga la destra.", fa: "سمتِ راستِ سواره‌رو بمان.", note: "mantenere = نگه داشتن." },
      { it: "Prendiamo l'autostrada.", fa: "وارد آزادراه شو.", note: "autostrada = آزادراه." },
      { it: "Alla prossima uscita usciamo.", fa: "از خروجیِ بعدیِ آزادراه بیرون برو.", note: "prossima = بعدی." },
      { it: "Segua le indicazioni per il centro.", fa: "تابلوهای «مرکزِ شهر» را دنبال کن.", note: "indicazioni = تابلوهای مسیر؛ seguire = دنبال کردن." },
      { it: "Superi il camion.", fa: "از کامیون سبقت بگیر.", note: "superare = سبقت گرفتن یا رد شدن از کنارِ مانع." },
    ],
  },
  {
    id: "controlli",
    titleFa: "بررسیِ خودرو، پیش از حرکت",
    commands: [
      { it: "Regoli il sedile.", fa: "صندلی را تنظیم کن.", note: "regolare = تنظیم کردن." },
      { it: "Regoli gli specchietti.", fa: "آینه‌ها را تنظیم کن.", note: "specchietto = آینه." },
      { it: "Accenda gli anabbaglianti.", fa: "نورِ پایین را روشن کن.", note: "accendere = روشن کردن." },
      { it: "Accenda gli abbaglianti.", fa: "نورِ بالا را روشن کن." },
      { it: "Metta la freccia a destra.", fa: "چراغ راهنمای راست را بزن.", note: "در زبانِ روزمره به چراغ راهنما la freccia می‌گویند." },
      { it: "Accenda le quattro frecce.", fa: "چراغِ خطر را روشن کن.", note: "quattro frecce = هر چهار راهنما با هم." },
      { it: "Accenda i tergicristalli.", fa: "برف‌پاک‌کن را روشن کن." },
      { it: "Suoni il clacson.", fa: "بوق بزن." },
      { it: "Tiri il freno a mano.", fa: "ترمزِ دستی را بکش.", note: "tirare = کشیدن." },
      { it: "Apra il cofano.", fa: "کاپوت را باز کن." },
      { it: "Mi mostri dove si controlla l'olio del motore.", fa: "نشانم بده روغنِ موتور را کجا بررسی می‌کنند.", note: "mi mostri = نشانم بده." },
    ],
  },
];

/** What the learner may say in the car. Asking is safer than guessing a turn. */
export const LEARNER_PHRASES: ExaminerCommand[] = [
  { it: "Può ripetere, per favore?", fa: "می‌شود لطفاً تکرار کنید؟" },
  { it: "Scusi, non ho capito.", fa: "ببخشید، متوجه نشدم." },
  { it: "A destra o a sinistra?", fa: "راست یا چپ؟" },
  { it: "Quale uscita?", fa: "کدام خروجی؟" },
  { it: "Posso ripartire?", fa: "می‌توانم راه بیفتم؟" },
];

export interface GuideSource {
  label: string;
  url: string;
}

export interface GuideSection {
  id: string;
  titleFa: string;
  points: string[];
  sources: GuideSource[];
}

const CDS_121: GuideSource = { label: "Codice della strada, art. 121", url: "https://www.brocardi.it/codice-della-strada/titolo-iv/art121.html" };
const CDS_122: GuideSource = { label: "Codice della strada, art. 122", url: "https://www.brocardi.it/codice-della-strada/titolo-iv/art122.html" };
const CIRC_7456: GuideSource = {
  label: "Circolare MIT prot. 7456 del 29/03/2017, §7.5",
  url: "https://mit.gov.it/nfsmitgov/files/media/normativa/2017-11/Circolare_protocollo_7456_29-03-2017.pdf",
};
const DM_294: GuideSource = {
  label: "DM n. 294 del 17/11/2025",
  url: "https://mit.gov.it/nfsmitgov/files/media/normativa/2026-01/Decreto%20ministeriale%20n.%20294%20del%2017.11.2025.pdf",
};

export const PRACTICAL_GUIDE: GuideSection[] = [
  {
    id: "foglio-rosa",
    titleFa: "بعد از قبولی در آزمونِ تئوری",
    points: [
      "بعد از قبولی در تئوری، مجوزِ تمرینِ رانندگی (foglio rosa) می‌گیری. این مجوز ۱۲ ماه اعتبار دارد.",
      "اولین آزمونِ عملی را زودتر از یک ماه بعد از صدورِ مجوز نمی‌شود داد.",
      "در همین ۱۲ ماه حداکثر سه بار آزمونِ عملی می‌دهی: بارِ اول و دو بارِ تکرار. بینِ هر بار رد شدن و آزمونِ بعدی دست‌کم یک ماه فاصله است.",
    ],
    sources: [CDS_121, CDS_122],
  },
  {
    id: "lezioni",
    titleFa: "جلسه‌های اجباری و تمرین با همراه",
    points: [
      "پیش از تمرین با یک همراهِ غیرِمربی، باید جلسه‌های اجباریِ رانندگی را در آموزشگاه گذرانده باشی، از جمله رانندگی در آزادراه یا جاده‌ی برون‌شهری، و گواهیِ آموزشگاه همراهت باشد.",
      "همراهت باید حداکثر ۶۵ سال داشته باشد و دست‌کم ۱۰ سال گواهینامه.",
      "تعدادِ ساعت‌ها در حالِ تغییر است. قاعده‌ی قدیم ۶ ساعت بود. فرمانِ وزارتیِ DM 294/2025 آن را ۸ ساعت در چهار بخش کرده: آشنایی با خودرو ۲ ساعت، شهر ۳ ساعت، آزادراه یا جاده‌ی برون‌شهری ۲ ساعت، شب ۱ ساعت. این قاعده فقط برای مجوزهایی است که بعد از اجرایی شدنش صادر شوند؛ از آموزشگاهت بپرس کدام قاعده مالِ توست.",
    ],
    sources: [CDS_122, DM_294],
  },
  {
    id: "giorno-esame",
    titleFa: "روزِ آزمون: سه مرحله",
    points: [
      "در خودرو ممتحن هست و مربیِ آموزشگاهت. خودروی آزمون برای مربی هم ترمز و کلاچ دارد.",
      "مرحله‌ی ۱، آماده شدن: صندلی، آینه‌ها، کمربندِ ایمنی و پشت‌سری را تنظیم می‌کنی و بسته بودنِ درها را بررسی می‌کنی. ممتحن دست‌کم دو چیز را از میانِ لاستیک، فرمان، ترمز، چراغ‌ها و بوق می‌خواهد که بررسی یا روشن کنی، و سطحِ روغن را هم باید بلد باشی.",
      "مرحله‌ی ۲، مانور: دست‌کم دو مانور که یکی‌شان با دنده‌عقب است. از میانِ این‌ها: دنده‌عقبِ مستقیم یا با پیچ، دور زدن با دنده‌جلو و دنده‌عقب، پارکِ موازی، عمودی یا مورب و بیرون آمدن از آن، یا ایستادن در نقطه‌ی معین.",
      "مرحله‌ی ۳، رانندگی در ترافیک: راه افتادن، تقاطع، پیچیدن و عوض کردنِ خط عبور، ورود و خروجِ آزادراه اگر در مسیر باشد، سبقت، میدان، گذرگاه عابر پیاده، و در آخر پیاده شدنِ ایمن.",
    ],
    sources: [CDS_121, CIRC_7456],
  },
  {
    id: "automatico",
    titleFa: "دنده‌اتوماتیک یا دنده‌دستی",
    points: [
      "اگر آزمون را با خودروی دنده‌اتوماتیک بدهی، روی گواهینامه‌ات کدِ ۷۸ می‌خورد و فقط خودروی دنده‌اتوماتیک می‌توانی برانی. خودرویی که پدالِ کلاچ دارد دنده‌دستی حساب می‌شود.",
    ],
    sources: [CIRC_7456],
  },
];
