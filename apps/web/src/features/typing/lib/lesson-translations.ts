import type { LanguageCode } from "@typinglab/shared";

/**
 * Typing lessons in the other typing languages: the same five everyday topics in each (a
 * morning walk, learning something new, the ocean, the seasons, a letter to a friend), as
 * [title, text] pairs. Languages written without spaces between words (Chinese, Japanese,
 * Thai) are spaced by word, as their word lists are, so the test can follow them.
 */
export const LESSON_TRANSLATIONS: Record<
  Exclude<LanguageCode, "en">,
  readonly (readonly [string, string])[]
> = {
  ur: [
    [
      "صبح کی سیر",
      "صبح سڑک بالکل خاموش تھی۔ ایک نانبائی نے اپنی دکان کھولی اور تازہ روٹی کی خوشبو ہر طرف پھیل گئی۔ میں پارک سے گزر کر دریا تک گیا اور سورج چھتوں کے اوپر نکل آیا۔",
    ],
    [
      "کچھ نیا سیکھنا",
      "نیا ہنر سیکھنے میں وقت لگتا ہے۔ پہلے دن مشکل ہوتے ہیں، لیکن ہمت نہ ہاریں۔ ہر روز تھوڑی سی مشق کریں، اور ایک صبح آپ دیکھیں گے کہ مشکل کام آسان ہو گیا ہے۔",
    ],
    [
      "سمندر",
      "سمندر ہماری زمین کے زیادہ تر حصے پر پھیلا ہوا ہے۔ لہروں کے نیچے اونچے پہاڑ، گہری وادیاں اور ایسے جانور ہیں جو اپنی روشنی خود بناتے ہیں۔ سائنسدان ہر سال نئی نسلیں دریافت کرتے ہیں۔",
    ],
    [
      "چار موسم",
      "بہار بارش اور ہرے پتے لاتی ہے۔ گرمیوں میں شامیں لمبی اور گرم ہوتی ہیں۔ خزاں میں پتے پیلے اور سرخ ہو جاتے ہیں، اور سردیاں ٹھنڈی صبحوں اور گرم چائے کے ساتھ آتی ہیں۔",
    ],
    [
      "دوست کے نام خط",
      "پیارے دوست، امید ہے تم خیریت سے ہو گے۔ یہاں سب کچھ ویسا ہی ہے: باغ بڑھ رہا ہے اور بلی باورچی خانے کی کرسی پر سوتی ہے۔ جلد خط لکھنا، کیونکہ ہم نے بہت دنوں سے بات نہیں کی۔",
    ],
  ],
  af: [
    [
      "'n Oggendwandeling",
      "Die straat was stil in die oggend. 'n Bakker het sy winkel oopgemaak, en die reuk van vars brood het die lug gevul. Ek het deur die park na die rivier gestap, en die son het oor die dakke opgekom.",
    ],
    [
      "Iets nuuts leer",
      "Om 'n nuwe vaardigheid te leer, neem tyd. Die eerste dae is moeilik, maar moenie opgee nie. Oefen elke dag 'n bietjie, en een oggend sal jy sien dat die moeilike deel maklik geword het.",
    ],
    [
      "Die oseaan",
      "Die oseaan bedek die grootste deel van ons planeet. Diep onder die golwe is daar hoë berge, donker valleie en diere wat hul eie lig maak. Elke jaar vind wetenskaplikes nuwe spesies.",
    ],
    [
      "Die vier seisoene",
      "Die lente bring reën en groen blare. Die somer het lang, warm aande. In die herfs word die blare geel en rooi, en die winter kom met koue oggende en warm tee.",
    ],
    [
      "'n Brief aan 'n vriend",
      "Liewe vriend, ek hoop dit gaan goed met jou. Hier is alles dieselfde: die tuin groei en die kat slaap op die kombuisstoel. Skryf gou terug, want ons het lanklaas gesels.",
    ],
  ],
  sq: [
    [
      "Një shëtitje në mëngjes",
      "Rruga ishte e qetë në mëngjes. Një furrtar hapi dyqanin e tij dhe era e bukës së freskët mbushi ajrin. Eca nëpër park deri te lumi dhe dielli doli mbi çatitë.",
    ],
    [
      "Të mësosh diçka të re",
      "Të mësosh një aftësi të re kërkon kohë. Ditët e para janë të vështira, por mos u dorëzo. Ushtrohu pak çdo ditë dhe një mëngjes do të shohësh se pjesa e vështirë është bërë e lehtë.",
    ],
    [
      "Oqeani",
      "Oqeani mbulon pjesën më të madhe të planetit tonë. Thellë nën valë ka male të larta, lugina të errëta dhe kafshë që krijojnë dritën e tyre. Çdo vit shkencëtarët zbulojnë lloje të reja.",
    ],
    [
      "Katër stinët",
      "Pranvera sjell shi dhe gjethe të gjelbra. Vera ka mbrëmje të gjata dhe të ngrohta. Në vjeshtë gjethet bëhen të verdha dhe të kuqe, dhe dimri vjen me mëngjese të ftohta dhe çaj të nxehtë.",
    ],
    [
      "Një letër për një mik",
      "I dashur mik, shpresoj të jesh mirë. Këtu gjithçka është njësoj: kopshti po rritet dhe macja fle mbi karrigen e kuzhinës. Më shkruaj shpejt, sepse nuk kemi folur prej kohësh.",
    ],
  ],
  ar: [
    [
      "نزهة الصباح",
      "كان الشارع هادئا في الصباح. فتح خباز متجره، وملأت رائحة الخبز الطازج الهواء. مشيت عبر الحديقة حتى النهر، وأشرقت الشمس فوق الأسطح.",
    ],
    [
      "تعلم شيء جديد",
      "تعلم مهارة جديدة يحتاج إلى وقت. الأيام الأولى صعبة، لكن لا تستسلم. تدرب قليلا كل يوم، وفي صباح ما سترى أن الجزء الصعب أصبح سهلا.",
    ],
    [
      "المحيط",
      "يغطي المحيط معظم كوكبنا. وفي أعماق الأمواج توجد جبال عالية ووديان مظلمة وحيوانات تصنع ضوءها بنفسها. وفي كل عام يكتشف العلماء أنواعا جديدة.",
    ],
    [
      "الفصول الأربعة",
      "يأتي الربيع بالمطر والأوراق الخضراء. وفي الصيف تكون الأمسيات طويلة ودافئة. وفي الخريف تتحول الأوراق إلى الأصفر والأحمر، ثم يأتي الشتاء بصباحات باردة وشاي ساخن.",
    ],
    [
      "رسالة إلى صديق",
      "عزيزي الصديق، أتمنى أن تكون بخير. كل شيء هنا كما هو: الحديقة تنمو والقطة تنام على كرسي المطبخ. اكتب لي قريبا، فلم نتحدث منذ وقت طويل.",
    ],
  ],
  hy: [
    [
      "Առավոտյան զբոսանք",
      "Առավոտյան փողոցը հանգիստ էր։ Հացթուխը բացեց իր խանութը, և թարմ հացի բույրը լցրեց օդը։ Ես քայլեցի այգով մինչև գետը, և արևը բարձրացավ տանիքների վրա։",
    ],
    [
      "Նոր բան սովորել",
      "Նոր հմտություն սովորելը ժամանակ է պահանջում։ Առաջին օրերը դժվար են, բայց մի հանձնվիր։ Ամեն օր մի քիչ վարժվիր, և մի առավոտ կտեսնես, որ դժվարը հեշտ է դարձել։",
    ],
    [
      "Օվկիանոսը",
      "Օվկիանոսը ծածկում է մեր մոլորակի մեծ մասը։ Ալիքների տակ խորքում կան բարձր լեռներ, մութ հովիտներ և կենդանիներ, որոնք իրենց լույսն են ստեղծում։ Ամեն տարի գիտնականները նոր տեսակներ են գտնում։",
    ],
    [
      "Չորս եղանակները",
      "Գարունը բերում է անձրև և կանաչ տերևներ։ Ամառն ունի երկար և տաք երեկոներ։ Աշնանը տերևները դառնում են դեղին և կարմիր, իսկ ձմեռը գալիս է ցուրտ առավոտներով և տաք թեյով։",
    ],
    [
      "Նամակ ընկերոջը",
      "Սիրելի ընկեր, հուսով եմ՝ լավ ես։ Այստեղ ամեն ինչ նույնն է. այգին աճում է, իսկ կատուն քնում է խոհանոցի աթոռին։ Շուտով գրիր, որովհետև վաղուց չենք խոսել։",
    ],
  ],
  az: [
    [
      "Səhər gəzintisi",
      "Səhər küçə sakit idi. Bir çörəkçi dükanını açdı və təzə çörəyin ətri havanı doldurdu. Parkın içindən çaya qədər getdim və günəş damların üzərində doğdu.",
    ],
    [
      "Yeni bir şey öyrənmək",
      "Yeni bir bacarıq öyrənmək vaxt tələb edir. İlk günlər çətin olur, amma təslim olma. Hər gün bir az məşq et və bir səhər görəcəksən ki, çətin hissə asanlaşıb.",
    ],
    [
      "Okean",
      "Okean planetimizin böyük hissəsini örtür. Dalğaların altında yüksək dağlar, qaranlıq vadilər və öz işığını yaradan heyvanlar var. Alimlər hər il yeni növlər tapırlar.",
    ],
    [
      "Dörd fəsil",
      "Yaz yağış və yaşıl yarpaqlar gətirir. Yayın uzun və isti axşamları olur. Payızda yarpaqlar sarı və qırmızı olur, qış isə soyuq səhərlər və isti çayla gəlir.",
    ],
    [
      "Dosta məktub",
      "Əziz dostum, ümid edirəm ki, yaxşısan. Burada hər şey eynidir: bağ böyüyür və pişik mətbəx stulunda yatır. Tezliklə yaz, çünki çoxdandır danışmamışıq.",
    ],
  ],
  bn: [
    [
      "সকালের হাঁটা",
      "সকালে রাস্তা শান্ত ছিল। একজন রুটিওয়ালা তার দোকান খুলল, আর টাটকা রুটির গন্ধে বাতাস ভরে গেল। আমি পার্কের ভেতর দিয়ে নদী পর্যন্ত হাঁটলাম, আর ছাদের ওপরে সূর্য উঠল।",
    ],
    [
      "নতুন কিছু শেখা",
      "নতুন দক্ষতা শিখতে সময় লাগে। প্রথম দিনগুলো কঠিন, কিন্তু হাল ছেড়ো না। প্রতিদিন একটু অনুশীলন করো, আর এক সকালে দেখবে কঠিন অংশটা সহজ হয়ে গেছে।",
    ],
    [
      "সমুদ্র",
      "সমুদ্র আমাদের গ্রহের বেশিরভাগ অংশ ঢেকে রেখেছে। ঢেউয়ের নিচে গভীরে আছে উঁচু পাহাড়, অন্ধকার উপত্যকা আর এমন প্রাণী যারা নিজেদের আলো তৈরি করে। প্রতি বছর বিজ্ঞানীরা নতুন প্রজাতি খুঁজে পান।",
    ],
    [
      "চার ঋতু",
      "বসন্ত নিয়ে আসে বৃষ্টি আর সবুজ পাতা। গ্রীষ্মে সন্ধ্যাগুলো লম্বা আর উষ্ণ। শরতে পাতা হলুদ আর লাল হয়ে যায়, আর শীত আসে ঠান্ডা সকাল আর গরম চা নিয়ে।",
    ],
    [
      "বন্ধুকে চিঠি",
      "প্রিয় বন্ধু, আশা করি তুমি ভালো আছ। এখানে সবকিছু আগের মতোই: বাগান বড় হচ্ছে আর বিড়ালটা রান্নাঘরের চেয়ারে ঘুমায়। তাড়াতাড়ি লিখো, কারণ অনেক দিন আমাদের কথা হয়নি।",
    ],
  ],
  bg: [
    [
      "Сутрешна разходка",
      "Сутринта улицата беше тиха. Един хлебар отвори магазина си и миризмата на пресен хляб изпълни въздуха. Минах през парка до реката и слънцето изгря над покривите.",
    ],
    [
      "Да научиш нещо ново",
      "Ученето на ново умение отнема време. Първите дни са трудни, но не се отказвай. Упражнявай се малко всеки ден и една сутрин ще видиш, че трудната част е станала лесна.",
    ],
    [
      "Океанът",
      "Океанът покрива по-голямата част от нашата планета. Дълбоко под вълните има високи планини, тъмни долини и животни, които сами създават своята светлина. Всяка година учените откриват нови видове.",
    ],
    [
      "Четирите сезона",
      "Пролетта носи дъжд и зелени листа. Лятото има дълги и топли вечери. През есента листата стават жълти и червени, а зимата идва със студени сутрини и горещ чай.",
    ],
    [
      "Писмо до приятел",
      "Скъпи приятелю, надявам се, че си добре. Тук всичко е същото: градината расте, а котката спи на кухненския стол. Пиши ми скоро, защото отдавна не сме си говорили.",
    ],
  ],
  ca: [
    [
      "Un passeig al matí",
      "Al matí el carrer estava tranquil. Un forner va obrir la seva botiga i l'olor de pa acabat de fer va omplir l'aire. Vaig caminar pel parc fins al riu i el sol va sortir per sobre dels terrats.",
    ],
    [
      "Aprendre alguna cosa nova",
      "Aprendre una habilitat nova porta temps. Els primers dies són difícils, però no et rendeixis. Practica una mica cada dia i un matí veuràs que la part difícil s'ha tornat fàcil.",
    ],
    [
      "L'oceà",
      "L'oceà cobreix la major part del nostre planeta. Sota les onades hi ha muntanyes altes, valls fosques i animals que fan la seva pròpia llum. Cada any els científics descobreixen espècies noves.",
    ],
    [
      "Les quatre estacions",
      "La primavera porta pluja i fulles verdes. L'estiu té vespres llargs i càlids. A la tardor les fulles es tornen grogues i vermelles, i l'hivern arriba amb matins freds i te calent.",
    ],
    [
      "Una carta a un amic",
      "Estimat amic, espero que estiguis bé. Aquí tot continua igual: el jardí creix i el gat dorm a la cadira de la cuina. Escriu-me aviat, perquè fa molt de temps que no parlem.",
    ],
  ],
  zh: [
    [
      "早晨 散步",
      "早上 街道 很 安静 。 一位 面包师 打开 了 他 的 店门 ， 新鲜 面包 的 香味 飘满 了 空气 。 我 穿过 公园 走到 河边 ， 太阳 从 屋顶 上 升 了 起来 。",
    ],
    [
      "学习 新 东西",
      "学习 一项 新 技能 需要 时间 。 开始 的 几天 很 难 ， 但是 不要 放弃 。 每天 练习 一点 ， 有 一天 早上 你 会 发现 难 的 部分 已经 变 容易 了 。",
    ],
    [
      "海洋",
      "海洋 覆盖 了 我们 星球 的 大部分 。 在 海浪 深处 ， 有 高山 、 黑暗 的 山谷 和 会 自己 发光 的 动物 。 科学家 每年 都 会 发现 新 的 物种 。",
    ],
    [
      "四季",
      "春天 带来 雨水 和 绿叶 。 夏天 的 傍晚 又 长 又 暖 。 秋天 树叶 变成 黄色 和 红色 ， 冬天 带着 寒冷 的 早晨 和 热茶 来到 。",
    ],
    [
      "给 朋友 的 信",
      "亲爱 的 朋友 ， 希望 你 一切 都 好 。 这里 一切 照旧 ： 花园 在 生长 ， 猫 睡 在 厨房 的 椅子 上 。 请 早点 回信 ， 我们 已经 很 久 没有 聊天 了 。",
    ],
  ],
  hr: [
    [
      "Jutarnja šetnja",
      "Ujutro je ulica bila tiha. Pekar je otvorio svoju trgovinu i miris svježeg kruha ispunio je zrak. Prošetao sam kroz park do rijeke, a sunce se podiglo iznad krovova.",
    ],
    [
      "Naučiti nešto novo",
      "Učenje nove vještine traje. Prvi dani su teški, ali nemoj odustati. Vježbaj malo svaki dan i jednog jutra vidjet ćeš da je teški dio postao lagan.",
    ],
    [
      "Ocean",
      "Ocean prekriva veći dio našeg planeta. Duboko ispod valova nalaze se visoke planine, tamne doline i životinje koje same stvaraju svoje svjetlo. Svake godine znanstvenici otkriju nove vrste.",
    ],
    [
      "Četiri godišnja doba",
      "Proljeće donosi kišu i zeleno lišće. Ljeto ima duge i tople večeri. U jesen lišće postaje žuto i crveno, a zima dolazi s hladnim jutrima i vrućim čajem.",
    ],
    [
      "Pismo prijatelju",
      "Dragi prijatelju, nadam se da si dobro. Ovdje je sve isto: vrt raste, a mačka spava na kuhinjskoj stolici. Piši mi uskoro, jer dugo nismo razgovarali.",
    ],
  ],
  cs: [
    [
      "Ranní procházka",
      "Ráno byla ulice tichá. Pekař otevřel svůj obchod a vůně čerstvého chleba naplnila vzduch. Prošel jsem parkem až k řece a slunce vyšlo nad střechy.",
    ],
    [
      "Naučit se něco nového",
      "Naučit se novou dovednost chce čas. První dny jsou těžké, ale nevzdávej to. Cvič každý den trochu a jednoho rána uvidíš, že těžká část se stala snadnou.",
    ],
    [
      "Oceán",
      "Oceán pokrývá většinu naší planety. Hluboko pod vlnami jsou vysoké hory, temná údolí a zvířata, která si sama vyrábějí světlo. Každý rok vědci objeví nové druhy.",
    ],
    [
      "Čtyři roční období",
      "Jaro přináší déšť a zelené listí. Léto má dlouhé a teplé večery. Na podzim listí zežloutne a zčervená a zima přichází s chladnými rány a horkým čajem.",
    ],
    [
      "Dopis příteli",
      "Milý příteli, doufám, že se máš dobře. Tady je všechno při starém: zahrada roste a kočka spí na kuchyňské židli. Napiš mi brzy, protože jsme spolu dlouho nemluvili.",
    ],
  ],
  da: [
    [
      "En morgentur",
      "Om morgenen var gaden stille. En bager åbnede sin butik, og duften af frisk brød fyldte luften. Jeg gik gennem parken ned til floden, og solen stod op over tagene.",
    ],
    [
      "At lære noget nyt",
      "Det tager tid at lære en ny færdighed. De første dage er svære, men giv ikke op. Øv dig lidt hver dag, og en morgen vil du se, at den svære del er blevet nem.",
    ],
    [
      "Havet",
      "Havet dækker det meste af vores planet. Dybt under bølgerne findes høje bjerge, mørke dale og dyr, der laver deres eget lys. Hvert år finder forskere nye arter.",
    ],
    [
      "De fire årstider",
      "Foråret bringer regn og grønne blade. Sommeren har lange, varme aftener. Om efteråret bliver bladene gule og røde, og vinteren kommer med kolde morgener og varm te.",
    ],
    [
      "Et brev til en ven",
      "Kære ven, jeg håber, du har det godt. Her er alt som før: haven vokser, og katten sover på køkkenstolen. Skriv snart, for det er længe siden, vi har talt sammen.",
    ],
  ],
  nl: [
    [
      "Een ochtendwandeling",
      "'s Ochtends was de straat stil. Een bakker opende zijn winkel en de geur van vers brood vulde de lucht. Ik liep door het park naar de rivier en de zon kwam op boven de daken.",
    ],
    [
      "Iets nieuws leren",
      "Een nieuwe vaardigheid leren kost tijd. De eerste dagen zijn moeilijk, maar geef niet op. Oefen elke dag een beetje en op een ochtend zie je dat het moeilijke deel makkelijk is geworden.",
    ],
    [
      "De oceaan",
      "De oceaan bedekt het grootste deel van onze planeet. Diep onder de golven liggen hoge bergen, donkere dalen en dieren die hun eigen licht maken. Elk jaar ontdekken wetenschappers nieuwe soorten.",
    ],
    [
      "De vier seizoenen",
      "De lente brengt regen en groene bladeren. De zomer heeft lange, warme avonden. In de herfst worden de bladeren geel en rood, en de winter komt met koude ochtenden en warme thee.",
    ],
    [
      "Een brief aan een vriend",
      "Beste vriend, ik hoop dat het goed met je gaat. Hier is alles hetzelfde: de tuin groeit en de kat slaapt op de keukenstoel. Schrijf snel terug, want we hebben elkaar lang niet gesproken.",
    ],
  ],
  et: [
    [
      "Hommikune jalutuskäik",
      "Hommikul oli tänav vaikne. Pagar avas oma poe ja värske leiva lõhn täitis õhu. Jalutasin läbi pargi jõe äärde ja päike tõusis katuste kohale.",
    ],
    [
      "Midagi uut õppida",
      "Uue oskuse õppimine võtab aega. Esimesed päevad on rasked, aga ära anna alla. Harjuta iga päev natuke ja ühel hommikul näed, et raske osa on muutunud lihtsaks.",
    ],
    [
      "Ookean",
      "Ookean katab suurema osa meie planeedist. Sügaval lainete all on kõrged mäed, pimedad orud ja loomad, kes loovad ise oma valgust. Igal aastal leiavad teadlased uusi liike.",
    ],
    [
      "Neli aastaaega",
      "Kevad toob vihma ja rohelisi lehti. Suvel on pikad ja soojad õhtud. Sügisel muutuvad lehed kollaseks ja punaseks ning talv tuleb külmade hommikute ja kuuma teega.",
    ],
    [
      "Kiri sõbrale",
      "Kallis sõber, loodan, et sul läheb hästi. Siin on kõik endine: aed kasvab ja kass magab köögitoolil. Kirjuta varsti, sest me pole ammu rääkinud.",
    ],
  ],
  tl: [
    [
      "Paglalakad sa umaga",
      "Tahimik ang kalye noong umaga. Binuksan ng isang panadero ang kanyang tindahan, at napuno ang hangin ng amoy ng sariwang tinapay. Naglakad ako sa parke hanggang sa ilog, at sumikat ang araw sa ibabaw ng mga bubong.",
    ],
    [
      "Pag-aaral ng bago",
      "Matagal matutunan ang isang bagong kasanayan. Mahirap ang mga unang araw, pero huwag kang susuko. Magsanay nang kaunti araw-araw, at isang umaga makikita mong naging madali na ang mahirap na bahagi.",
    ],
    [
      "Ang karagatan",
      "Sakop ng karagatan ang malaking bahagi ng ating planeta. Sa ilalim ng mga alon ay may matataas na bundok, madidilim na lambak at mga hayop na gumagawa ng sarili nilang liwanag. Taon-taon, may natutuklasang bagong uri ang mga siyentipiko.",
    ],
    [
      "Ang apat na panahon",
      "Nagdadala ang tagsibol ng ulan at luntiang dahon. Mahaba at mainit ang mga gabi sa tag-araw. Sa taglagas, nagiging dilaw at pula ang mga dahon, at dumarating ang taglamig na may malamig na umaga at mainit na tsaa.",
    ],
    [
      "Liham sa isang kaibigan",
      "Mahal kong kaibigan, sana ay nasa mabuti kang kalagayan. Dito ay ganoon pa rin ang lahat: lumalaki ang hardin at natutulog ang pusa sa upuan sa kusina. Sumulat ka agad, dahil matagal na tayong hindi nag-uusap.",
    ],
  ],
  fi: [
    [
      "Aamukävely",
      "Aamulla katu oli hiljainen. Leipuri avasi kauppansa, ja tuoreen leivän tuoksu täytti ilman. Kävelin puiston läpi joelle, ja aurinko nousi kattojen ylle.",
    ],
    [
      "Uuden oppiminen",
      "Uuden taidon oppiminen vie aikaa. Ensimmäiset päivät ovat vaikeita, mutta älä luovuta. Harjoittele vähän joka päivä, ja eräänä aamuna huomaat, että vaikea osa on muuttunut helpoksi.",
    ],
    [
      "Valtameri",
      "Valtameri peittää suurimman osan planeetastamme. Syvällä aaltojen alla on korkeita vuoria, pimeitä laaksoja ja eläimiä, jotka tekevät omaa valoaan. Joka vuosi tutkijat löytävät uusia lajeja.",
    ],
    [
      "Neljä vuodenaikaa",
      "Kevät tuo sadetta ja vihreitä lehtiä. Kesällä illat ovat pitkiä ja lämpimiä. Syksyllä lehdet muuttuvat keltaisiksi ja punaisiksi, ja talvi tulee kylmien aamujen ja kuuman teen kanssa.",
    ],
    [
      "Kirje ystävälle",
      "Rakas ystävä, toivottavasti voit hyvin. Täällä kaikki on ennallaan: puutarha kasvaa ja kissa nukkuu keittiön tuolilla. Kirjoita pian, sillä emme ole puhuneet pitkään aikaan.",
    ],
  ],
  fr: [
    [
      "Une promenade le matin",
      "Le matin, la rue était calme. Un boulanger a ouvert sa boutique, et l'odeur du pain frais a rempli l'air. J'ai traversé le parc jusqu'à la rivière, et le soleil s'est levé au-dessus des toits.",
    ],
    [
      "Apprendre quelque chose de nouveau",
      "Apprendre une nouvelle compétence prend du temps. Les premiers jours sont difficiles, mais n'abandonne pas. Entraîne-toi un peu chaque jour, et un matin tu verras que la partie difficile est devenue facile.",
    ],
    [
      "L'océan",
      "L'océan couvre la plus grande partie de notre planète. Sous les vagues se cachent de hautes montagnes, des vallées sombres et des animaux qui fabriquent leur propre lumière. Chaque année, les scientifiques découvrent de nouvelles espèces.",
    ],
    [
      "Les quatre saisons",
      "Le printemps apporte la pluie et les feuilles vertes. L'été a de longues soirées chaudes. En automne, les feuilles deviennent jaunes et rouges, et l'hiver arrive avec ses matins froids et son thé chaud.",
    ],
    [
      "Une lettre à un ami",
      "Cher ami, j'espère que tu vas bien. Ici, rien n'a changé : le jardin pousse et le chat dort sur la chaise de la cuisine. Écris-moi vite, car nous ne nous sommes pas parlé depuis longtemps.",
    ],
  ],
  ka: [
    [
      "დილის გასეირნება",
      "დილით ქუჩა მშვიდი იყო. მცხობელმა თავისი მაღაზია გააღო და ახალი პურის სუნმა ჰაერი აავსო. პარკში გავიარე მდინარემდე და მზე სახურავებს ზემოთ ამოვიდა.",
    ],
    [
      "ახლის სწავლა",
      "ახალი უნარის სწავლას დრო სჭირდება. პირველი დღეები რთულია, მაგრამ ნუ დანებდები. ყოველდღე ცოტა ივარჯიშე და ერთ დილას ნახავ, რომ რთული ნაწილი ადვილი გახდა.",
    ],
    [
      "ოკეანე",
      "ოკეანე ჩვენი პლანეტის უდიდეს ნაწილს ფარავს. ტალღების ქვეშ სიღრმეში არის მაღალი მთები, ბნელი ხეობები და ცხოველები, რომლებიც საკუთარ სინათლეს ქმნიან. ყოველ წელს მეცნიერები ახალ სახეობებს პოულობენ.",
    ],
    [
      "ოთხი სეზონი",
      "გაზაფხულს მოაქვს წვიმა და მწვანე ფოთლები. ზაფხულში საღამოები გრძელი და თბილია. შემოდგომაზე ფოთლები ყვითლდება და წითლდება, ზამთარი კი ცივი დილებით და ცხელი ჩაით მოდის.",
    ],
    [
      "წერილი მეგობარს",
      "ძვირფასო მეგობარო, იმედი მაქვს, კარგად ხარ. აქ ყველაფერი ისევ ისეა: ბაღი იზრდება და კატა სამზარეულოს სკამზე სძინავს. მალე მომწერე, რადგან დიდი ხანია არ გვისაუბრია.",
    ],
  ],
  de: [
    [
      "Ein Morgenspaziergang",
      "Am Morgen war die Straße still. Ein Bäcker öffnete seinen Laden, und der Duft von frischem Brot erfüllte die Luft. Ich ging durch den Park zum Fluss, und die Sonne stieg über die Dächer.",
    ],
    [
      "Etwas Neues lernen",
      "Eine neue Fähigkeit zu lernen braucht Zeit. Die ersten Tage sind schwer, aber gib nicht auf. Übe jeden Tag ein wenig, und eines Morgens wirst du sehen, dass der schwierige Teil leicht geworden ist.",
    ],
    [
      "Der Ozean",
      "Der Ozean bedeckt den größten Teil unseres Planeten. Tief unter den Wellen gibt es hohe Berge, dunkle Täler und Tiere, die ihr eigenes Licht erzeugen. Jedes Jahr entdecken Forscher neue Arten.",
    ],
    [
      "Die vier Jahreszeiten",
      "Der Frühling bringt Regen und grüne Blätter. Der Sommer hat lange, warme Abende. Im Herbst werden die Blätter gelb und rot, und der Winter kommt mit kalten Morgen und heißem Tee.",
    ],
    [
      "Ein Brief an einen Freund",
      "Lieber Freund, ich hoffe, es geht dir gut. Hier ist alles wie immer: Der Garten wächst, und die Katze schläft auf dem Küchenstuhl. Schreib mir bald, denn wir haben lange nicht miteinander gesprochen.",
    ],
  ],
  el: [
    [
      "Ένας πρωινός περίπατος",
      "Το πρωί ο δρόμος ήταν ήσυχος. Ένας φούρναρης άνοιξε το μαγαζί του και η μυρωδιά του φρέσκου ψωμιού γέμισε τον αέρα. Περπάτησα μέσα από το πάρκο ως το ποτάμι και ο ήλιος ανέβηκε πάνω από τις στέγες.",
    ],
    [
      "Μαθαίνοντας κάτι καινούργιο",
      "Για να μάθεις μια νέα δεξιότητα χρειάζεται χρόνος. Οι πρώτες μέρες είναι δύσκολες, αλλά μην τα παρατάς. Εξασκήσου λίγο κάθε μέρα και ένα πρωί θα δεις ότι το δύσκολο κομμάτι έγινε εύκολο.",
    ],
    [
      "Ο ωκεανός",
      "Ο ωκεανός καλύπτει το μεγαλύτερο μέρος του πλανήτη μας. Βαθιά κάτω από τα κύματα υπάρχουν ψηλά βουνά, σκοτεινές κοιλάδες και ζώα που φτιάχνουν το δικό τους φως. Κάθε χρόνο οι επιστήμονες ανακαλύπτουν νέα είδη.",
    ],
    [
      "Οι τέσσερις εποχές",
      "Η άνοιξη φέρνει βροχή και πράσινα φύλλα. Το καλοκαίρι έχει μεγάλα και ζεστά βράδια. Το φθινόπωρο τα φύλλα γίνονται κίτρινα και κόκκινα, και ο χειμώνας έρχεται με κρύα πρωινά και ζεστό τσάι.",
    ],
    [
      "Ένα γράμμα σε έναν φίλο",
      "Αγαπητέ φίλε, ελπίζω να είσαι καλά. Εδώ όλα είναι ίδια: ο κήπος μεγαλώνει και η γάτα κοιμάται στην καρέκλα της κουζίνας. Γράψε μου σύντομα, γιατί έχουμε πολύ καιρό να μιλήσουμε.",
    ],
  ],
  gu: [
    [
      "સવારની સેર",
      "સવારે રસ્તો શાંત હતો. એક બેકરે પોતાની દુકાન ખોલી અને તાજી રોટલીની સુગંધ હવામાં ફેલાઈ ગઈ. હું બગીચામાંથી નદી સુધી ચાલ્યો અને છાપરાં ઉપર સૂરજ ઊગ્યો.",
    ],
    [
      "કંઈક નવું શીખવું",
      "નવી આવડત શીખવામાં સમય લાગે છે. પહેલા દિવસો મુશ્કેલ હોય છે, પણ હાર ન માનો. દરરોજ થોડો અભ્યાસ કરો, અને એક સવારે તમે જોશો કે મુશ્કેલ ભાગ સરળ બની ગયો છે.",
    ],
    [
      "સમુદ્ર",
      "સમુદ્ર આપણા ગ્રહનો મોટો ભાગ ઢાંકે છે. મોજાંની નીચે ઊંડે ઊંચા પર્વતો, અંધારી ખીણો અને પોતાનો પ્રકાશ બનાવતાં પ્રાણીઓ છે. દર વર્ષે વૈજ્ઞાનિકો નવી પ્રજાતિઓ શોધે છે.",
    ],
    [
      "ચાર ઋતુઓ",
      "વસંત વરસાદ અને લીલાં પાંદડાં લાવે છે. ઉનાળામાં સાંજ લાંબી અને ગરમ હોય છે. પાનખરમાં પાંદડાં પીળાં અને લાલ થઈ જાય છે, અને શિયાળો ઠંડી સવાર અને ગરમ ચા સાથે આવે છે.",
    ],
    [
      "મિત્રને પત્ર",
      "પ્રિય મિત્ર, આશા છે કે તું મજામાં હશે. અહીં બધું પહેલાં જેવું જ છે: બગીચો વધી રહ્યો છે અને બિલાડી રસોડાની ખુરશી પર સૂએ છે. જલદી લખજે, કારણ કે આપણે ઘણા સમયથી વાત નથી કરી.",
    ],
  ],
  he: [
    [
      "טיול של בוקר",
      "בבוקר הרחוב היה שקט. אופה פתח את החנות שלו, וריח של לחם טרי מילא את האוויר. הלכתי דרך הפארק עד הנהר, והשמש עלתה מעל הגגות.",
    ],
    [
      "ללמוד משהו חדש",
      "ללמוד מיומנות חדשה לוקח זמן. הימים הראשונים קשים, אבל אל תוותר. תתאמן קצת כל יום, ובוקר אחד תראה שהחלק הקשה נעשה קל.",
    ],
    [
      "האוקיינוס",
      "האוקיינוס מכסה את רוב כדור הארץ. עמוק מתחת לגלים יש הרים גבוהים, עמקים חשוכים ובעלי חיים שמייצרים אור משלהם. בכל שנה מדענים מגלים מינים חדשים.",
    ],
    [
      "ארבע העונות",
      "האביב מביא גשם ועלים ירוקים. בקיץ הערבים ארוכים וחמים. בסתיו העלים נעשים צהובים ואדומים, והחורף מגיע עם בקרים קרים ותה חם.",
    ],
    [
      "מכתב לחבר",
      "חבר יקר, אני מקווה שאתה בטוב. כאן הכול אותו דבר: הגינה גדלה והחתולה ישנה על הכיסא במטבח. כתוב לי בקרוב, כי מזמן לא דיברנו.",
    ],
  ],
  hi: [
    [
      "सुबह की सैर",
      "सुबह सड़क शांत थी। एक नानबाई ने अपनी दुकान खोली और ताज़ी रोटी की खुशबू हवा में फैल गई। मैं पार्क से होकर नदी तक गया और छतों के ऊपर सूरज निकल आया।",
    ],
    [
      "कुछ नया सीखना",
      "नया हुनर सीखने में समय लगता है। पहले दिन मुश्किल होते हैं, लेकिन हार मत मानो। हर दिन थोड़ा अभ्यास करो, और एक सुबह तुम देखोगे कि मुश्किल हिस्सा आसान हो गया है।",
    ],
    [
      "समुद्र",
      "समुद्र हमारी धरती के ज़्यादातर हिस्से को ढकता है। लहरों के नीचे गहराई में ऊँचे पहाड़, अँधेरी घाटियाँ और ऐसे जीव हैं जो अपनी रोशनी खुद बनाते हैं। हर साल वैज्ञानिक नई प्रजातियाँ खोजते हैं।",
    ],
    [
      "चार मौसम",
      "वसंत बारिश और हरे पत्ते लाता है। गर्मियों में शामें लंबी और गर्म होती हैं। पतझड़ में पत्ते पीले और लाल हो जाते हैं, और सर्दी ठंडी सुबहों और गर्म चाय के साथ आती है।",
    ],
    [
      "दोस्त के नाम चिट्ठी",
      "प्यारे दोस्त, आशा है तुम ठीक होगे। यहाँ सब कुछ पहले जैसा है: बगीचा बढ़ रहा है और बिल्ली रसोई की कुर्सी पर सोती है। जल्दी लिखना, क्योंकि हमने बहुत दिनों से बात नहीं की।",
    ],
  ],
  hu: [
    [
      "Reggeli séta",
      "Reggel csendes volt az utca. Egy pék kinyitotta a boltját, és a friss kenyér illata betöltötte a levegőt. Átsétáltam a parkon a folyóig, és a nap felkelt a háztetők fölött.",
    ],
    [
      "Valami újat tanulni",
      "Egy új készség megtanulása időbe telik. Az első napok nehezek, de ne add fel. Gyakorolj minden nap egy kicsit, és egy reggel látni fogod, hogy a nehéz rész könnyűvé vált.",
    ],
    [
      "Az óceán",
      "Az óceán borítja bolygónk nagy részét. Mélyen a hullámok alatt magas hegyek, sötét völgyek és olyan állatok vannak, amelyek saját fényt készítenek. A tudósok minden évben új fajokat fedeznek fel.",
    ],
    [
      "A négy évszak",
      "A tavasz esőt és zöld leveleket hoz. A nyár esti órái hosszúak és melegek. Ősszel a levelek sárgák és pirosak lesznek, a tél pedig hideg reggelekkel és forró teával érkezik.",
    ],
    [
      "Levél egy barátnak",
      "Kedves barátom, remélem, jól vagy. Itt minden a régi: a kert nő, a macska pedig a konyhai széken alszik. Írj hamar, mert régóta nem beszéltünk.",
    ],
  ],
  is: [
    [
      "Morgunganga",
      "Um morguninn var gatan hljóð. Bakari opnaði búðina sína og ilmurinn af nýbökuðu brauði fyllti loftið. Ég gekk í gegnum garðinn niður að ánni og sólin reis yfir þökunum.",
    ],
    [
      "Að læra eitthvað nýtt",
      "Það tekur tíma að læra nýja færni. Fyrstu dagarnir eru erfiðir, en ekki gefast upp. Æfðu þig smá á hverjum degi og einn morguninn sérðu að erfiði hlutinn er orðinn auðveldur.",
    ],
    [
      "Hafið",
      "Hafið þekur stærstan hluta jarðarinnar. Djúpt undir öldunum eru há fjöll, dimmir dalir og dýr sem búa til sitt eigið ljós. Á hverju ári finna vísindamenn nýjar tegundir.",
    ],
    [
      "Árstíðirnar fjórar",
      "Vorið kemur með rigningu og græn lauf. Sumarið hefur löng og hlý kvöld. Á haustin verða laufin gul og rauð og veturinn kemur með köldum morgnum og heitu tei.",
    ],
    [
      "Bréf til vinar",
      "Kæri vinur, ég vona að þú hafir það gott. Hér er allt eins og áður: garðurinn vex og kötturinn sefur á eldhússtólnum. Skrifaðu mér fljótt, því það er langt síðan við töluðum saman.",
    ],
  ],
  id: [
    [
      "Jalan pagi",
      "Pagi itu jalanan sepi. Seorang tukang roti membuka tokonya, dan aroma roti segar memenuhi udara. Aku berjalan melewati taman sampai ke sungai, dan matahari terbit di atas atap-atap rumah.",
    ],
    [
      "Belajar hal baru",
      "Belajar keterampilan baru butuh waktu. Hari-hari pertama terasa sulit, tetapi jangan menyerah. Berlatihlah sedikit setiap hari, dan suatu pagi kamu akan melihat bahwa bagian yang sulit sudah menjadi mudah.",
    ],
    [
      "Samudra",
      "Samudra menutupi sebagian besar planet kita. Jauh di bawah ombak ada gunung yang tinggi, lembah yang gelap, dan hewan yang membuat cahayanya sendiri. Setiap tahun para ilmuwan menemukan spesies baru.",
    ],
    [
      "Empat musim",
      "Musim semi membawa hujan dan daun hijau. Musim panas memiliki malam yang panjang dan hangat. Pada musim gugur daun menjadi kuning dan merah, lalu musim dingin datang dengan pagi yang dingin dan teh hangat.",
    ],
    [
      "Surat untuk sahabat",
      "Sahabatku, semoga kamu baik-baik saja. Di sini semuanya masih sama: kebun terus tumbuh dan kucing tidur di kursi dapur. Segera balas suratku, karena kita sudah lama tidak mengobrol.",
    ],
  ],
  it: [
    [
      "Una passeggiata mattutina",
      "Di mattina la strada era tranquilla. Un fornaio aprì il suo negozio e il profumo del pane fresco riempì l'aria. Camminai attraverso il parco fino al fiume, e il sole sorse sopra i tetti.",
    ],
    [
      "Imparare qualcosa di nuovo",
      "Imparare una nuova abilità richiede tempo. I primi giorni sono difficili, ma non arrenderti. Esercitati un po' ogni giorno, e una mattina vedrai che la parte difficile è diventata facile.",
    ],
    [
      "L'oceano",
      "L'oceano copre gran parte del nostro pianeta. In profondità sotto le onde ci sono montagne alte, valli buie e animali che producono la propria luce. Ogni anno gli scienziati scoprono nuove specie.",
    ],
    [
      "Le quattro stagioni",
      "La primavera porta la pioggia e le foglie verdi. L'estate ha serate lunghe e calde. In autunno le foglie diventano gialle e rosse, e l'inverno arriva con mattine fredde e tè caldo.",
    ],
    [
      "Una lettera a un amico",
      "Caro amico, spero che tu stia bene. Qui tutto è come sempre: il giardino cresce e il gatto dorme sulla sedia della cucina. Scrivimi presto, perché è da tanto che non parliamo.",
    ],
  ],
  ja: [
    [
      "朝の 散歩",
      "朝 、 通り は 静か でした 。 パン屋 が 店 を 開ける と 、 焼きたて の パン の 香り が 広がりました 。 私 は 公園 を 通って 川 まで 歩き 、 屋根 の 上 に 太陽 が 昇りました 。",
    ],
    [
      "新しい ことを 学ぶ",
      "新しい 技術 を 身につける には 時間 が かかります 。 最初 の 数日 は 難しい です が 、 あきらめないで ください 。 毎日 少し ずつ 練習 すれば 、 ある 朝 難しい ところ が 簡単 に なって いる はず です 。",
    ],
    [
      "海",
      "海 は 地球 の 大部分 を 覆って います 。 波 の 深い 下 には 高い 山 、 暗い 谷 、 そして 自分 で 光 を 作る 生き物 が います 。 科学者 は 毎年 新しい 種 を 見つけて います 。",
    ],
    [
      "四季",
      "春 は 雨 と 緑 の 葉 を 運んで きます 。 夏 の 夕方 は 長くて 暖か です 。 秋 には 葉 が 黄色 や 赤 に 変わり 、 冬 は 寒い 朝 と 温かい お茶 と ともに やって きます 。",
    ],
    [
      "友達 への 手紙",
      "親愛なる 友 へ 、 お元気 です か 。 こちら は 相変わらず です 。 庭 は 育ち 、 猫 は 台所 の いす で 寝て います 。 長い 間 話して いない ので 、 早めに 返事 を ください 。",
    ],
  ],
  kn: [
    [
      "ಬೆಳಗಿನ ನಡಿಗೆ",
      "ಬೆಳಿಗ್ಗೆ ರಸ್ತೆ ಶಾಂತವಾಗಿತ್ತು. ಒಬ್ಬ ಬೇಕರಿಯವನು ತನ್ನ ಅಂಗಡಿ ತೆರೆದನು, ಮತ್ತು ತಾಜಾ ಬ್ರೆಡ್‌ನ ಸುವಾಸನೆ ಗಾಳಿಯಲ್ಲಿ ಹರಡಿತು. ನಾನು ಉದ್ಯಾನದ ಮೂಲಕ ನದಿಯವರೆಗೆ ನಡೆದೆ, ಮತ್ತು ಛಾವಣಿಗಳ ಮೇಲೆ ಸೂರ್ಯ ಉದಯಿಸಿದನು.",
    ],
    [
      "ಹೊಸದನ್ನು ಕಲಿಯುವುದು",
      "ಹೊಸ ಕೌಶಲ್ಯ ಕಲಿಯಲು ಸಮಯ ಬೇಕು. ಮೊದಲ ದಿನಗಳು ಕಷ್ಟವಾಗಿರುತ್ತವೆ, ಆದರೆ ಸೋಲೊಪ್ಪಬೇಡಿ. ಪ್ರತಿದಿನ ಸ್ವಲ್ಪ ಅಭ್ಯಾಸ ಮಾಡಿ, ಒಂದು ಬೆಳಿಗ್ಗೆ ಕಷ್ಟದ ಭಾಗ ಸುಲಭವಾಗಿರುವುದನ್ನು ನೀವು ನೋಡುತ್ತೀರಿ.",
    ],
    [
      "ಸಾಗರ",
      "ಸಾಗರವು ನಮ್ಮ ಗ್ರಹದ ಹೆಚ್ಚಿನ ಭಾಗವನ್ನು ಆವರಿಸಿದೆ. ಅಲೆಗಳ ಕೆಳಗೆ ಆಳದಲ್ಲಿ ಎತ್ತರದ ಪರ್ವತಗಳು, ಕತ್ತಲೆಯ ಕಣಿವೆಗಳು ಮತ್ತು ತಮ್ಮದೇ ಬೆಳಕನ್ನು ಮಾಡುವ ಜೀವಿಗಳಿವೆ. ಪ್ರತಿ ವರ್ಷ ವಿಜ್ಞಾನಿಗಳು ಹೊಸ ಪ್ರಭೇದಗಳನ್ನು ಕಂಡುಹಿಡಿಯುತ್ತಾರೆ.",
    ],
    [
      "ನಾಲ್ಕು ಋತುಗಳು",
      "ವಸಂತವು ಮಳೆ ಮತ್ತು ಹಸಿರು ಎಲೆಗಳನ್ನು ತರುತ್ತದೆ. ಬೇಸಿಗೆಯಲ್ಲಿ ಸಂಜೆಗಳು ದೀರ್ಘ ಮತ್ತು ಬೆಚ್ಚಗಿರುತ್ತವೆ. ಶರತ್ಕಾಲದಲ್ಲಿ ಎಲೆಗಳು ಹಳದಿ ಮತ್ತು ಕೆಂಪಾಗುತ್ತವೆ, ಚಳಿಗಾಲವು ತಣ್ಣನೆಯ ಬೆಳಿಗ್ಗೆ ಮತ್ತು ಬಿಸಿ ಚಹಾದೊಂದಿಗೆ ಬರುತ್ತದೆ.",
    ],
    [
      "ಸ್ನೇಹಿತನಿಗೆ ಪತ್ರ",
      "ಪ್ರೀತಿಯ ಸ್ನೇಹಿತ, ನೀನು ಚೆನ್ನಾಗಿದ್ದೀಯ ಎಂದು ಆಶಿಸುತ್ತೇನೆ. ಇಲ್ಲಿ ಎಲ್ಲವೂ ಹಾಗೆಯೇ ಇದೆ: ತೋಟ ಬೆಳೆಯುತ್ತಿದೆ ಮತ್ತು ಬೆಕ್ಕು ಅಡುಗೆಮನೆಯ ಕುರ್ಚಿಯ ಮೇಲೆ ಮಲಗುತ್ತದೆ. ಬೇಗ ಬರೆ, ಏಕೆಂದರೆ ನಾವು ಮಾತನಾಡಿ ಬಹಳ ದಿನಗಳಾಯಿತು.",
    ],
  ],
  kk: [
    [
      "Таңғы серуен",
      "Таңертең көше тыныш еді. Наубайшы дүкенін ашты, ал жаңа піскен нанның иісі ауаны толтырды. Мен саябақ арқылы өзенге дейін жүрдім, күн шатырлардың үстінен көтерілді.",
    ],
    [
      "Жаңа нәрсе үйрену",
      "Жаңа дағдыны үйренуге уақыт керек. Алғашқы күндер қиын, бірақ берілме. Күн сайын аздап жаттық, сонда бір күні таңертең қиын бөлік оңай болып кеткенін көресің.",
    ],
    [
      "Мұхит",
      "Мұхит біздің планетамыздың көп бөлігін алып жатыр. Толқындардың астында биік таулар, қараңғы аңғарлар және өз жарығын жасайтын жануарлар бар. Ғалымдар жыл сайын жаңа түрлерді табады.",
    ],
    [
      "Төрт мезгіл",
      "Көктем жаңбыр мен жасыл жапырақ әкеледі. Жаздың кештері ұзақ әрі жылы. Күзде жапырақтар сары және қызыл болады, ал қыс суық таңдармен және ыстық шаймен келеді.",
    ],
    [
      "Досқа хат",
      "Қымбатты досым, жақсы жүрсің деп үміттенемін. Мұнда бәрі бұрынғыдай: бақ өсіп жатыр, ал мысық ас үйдегі орындықта ұйықтайды. Тезірек жаз, өйткені біз көптен бері сөйлеспедік.",
    ],
  ],
  ko: [
    [
      "아침 산책",
      "아침에 거리는 조용했다. 제빵사가 가게 문을 열자 갓 구운 빵 냄새가 공기를 가득 채웠다. 나는 공원을 지나 강까지 걸었고, 해가 지붕 위로 떠올랐다.",
    ],
    [
      "새로운 것 배우기",
      "새로운 기술을 배우는 데는 시간이 걸린다. 처음 며칠은 어렵지만 포기하지 마라. 매일 조금씩 연습하면 어느 아침 어려운 부분이 쉬워진 것을 보게 될 것이다.",
    ],
    [
      "바다",
      "바다는 우리 행성의 대부분을 덮고 있다. 파도 아래 깊은 곳에는 높은 산과 어두운 골짜기, 그리고 스스로 빛을 내는 동물들이 있다. 과학자들은 해마다 새로운 종을 발견한다.",
    ],
    [
      "사계절",
      "봄은 비와 푸른 잎을 가져온다. 여름에는 저녁이 길고 따뜻하다. 가을에는 잎이 노랗고 빨갛게 물들고, 겨울은 차가운 아침과 따뜻한 차와 함께 찾아온다.",
    ],
    [
      "친구에게 보내는 편지",
      "사랑하는 친구에게, 잘 지내고 있기를 바란다. 여기는 모든 것이 그대로다. 정원은 자라고 고양이는 부엌 의자 위에서 잔다. 우리가 이야기한 지 오래되었으니 곧 답장을 써 줘.",
    ],
  ],
  lv: [
    [
      "Rīta pastaiga",
      "No rīta iela bija klusa. Maiznieks atvēra savu veikalu, un svaigas maizes smarža piepildīja gaisu. Es gāju cauri parkam līdz upei, un saule uzlēca pār jumtiem.",
    ],
    [
      "Iemācīties ko jaunu",
      "Jaunas prasmes apgūšana prasa laiku. Pirmās dienas ir grūtas, bet nepadodies. Vingrinies mazliet katru dienu, un kādu rītu tu redzēsi, ka grūtā daļa ir kļuvusi viegla.",
    ],
    [
      "Okeāns",
      "Okeāns klāj lielāko daļu mūsu planētas. Dziļi zem viļņiem ir augsti kalni, tumšas ielejas un dzīvnieki, kas paši rada savu gaismu. Katru gadu zinātnieki atklāj jaunas sugas.",
    ],
    [
      "Četri gadalaiki",
      "Pavasaris atnes lietu un zaļas lapas. Vasarā vakari ir gari un silti. Rudenī lapas kļūst dzeltenas un sarkanas, un ziema atnāk ar aukstiem rītiem un karstu tēju.",
    ],
    [
      "Vēstule draugam",
      "Dārgais draugs, ceru, ka tev klājas labi. Šeit viss ir pa vecam: dārzs aug, un kaķis guļ uz virtuves krēsla. Raksti drīz, jo mēs jau sen neesam runājuši.",
    ],
  ],
  lt: [
    [
      "Rytinis pasivaikščiojimas",
      "Ryte gatvė buvo tyli. Kepėjas atidarė savo parduotuvę, ir šviežios duonos kvapas pripildė orą. Ėjau per parką iki upės, o saulė pakilo virš stogų.",
    ],
    [
      "Išmokti ką nors naujo",
      "Išmokti naujo įgūdžio reikia laiko. Pirmos dienos būna sunkios, bet nepasiduok. Kiekvieną dieną šiek tiek pasitreniruok, ir vieną rytą pamatysi, kad sunki dalis tapo lengva.",
    ],
    [
      "Vandenynas",
      "Vandenynas dengia didžiąją mūsų planetos dalį. Giliai po bangomis yra aukštų kalnų, tamsių slėnių ir gyvūnų, kurie patys kuria savo šviesą. Kasmet mokslininkai atranda naujų rūšių.",
    ],
    [
      "Keturi metų laikai",
      "Pavasaris atneša lietų ir žalius lapus. Vasarą vakarai ilgi ir šilti. Rudenį lapai pagelsta ir parausta, o žiema ateina su šaltais rytais ir karšta arbata.",
    ],
    [
      "Laiškas draugui",
      "Mielas drauge, tikiuosi, kad tau viskas gerai. Čia viskas po senovei: sodas auga, o katė miega ant virtuvės kėdės. Parašyk greitai, nes jau seniai nesikalbėjome.",
    ],
  ],
  mk: [
    [
      "Утринска прошетка",
      "Наутро улицата беше тивка. Еден пекар ја отвори својата продавница и мирисот на свеж леб го исполни воздухот. Прошетав низ паркот до реката и сонцето изгреа над покривите.",
    ],
    [
      "Да научиш нешто ново",
      "Учењето нова вештина бара време. Првите денови се тешки, но не се откажувај. Вежбај малку секој ден и едно утро ќе видиш дека тешкиот дел станал лесен.",
    ],
    [
      "Океанот",
      "Океанот го покрива поголемиот дел од нашата планета. Длабоко под брановите има високи планини, темни долини и животни што сами создаваат светлина. Секоја година научниците откриваат нови видови.",
    ],
    [
      "Четирите годишни времиња",
      "Пролетта носи дожд и зелени лисја. Летото има долги и топли вечери. Наесен лисјата стануваат жолти и црвени, а зимата доаѓа со студени утра и топол чај.",
    ],
    [
      "Писмо до пријател",
      "Драг пријателе, се надевам дека си добро. Овде сè е исто: градината расте, а мачката спие на кујнскиот стол. Пиши ми наскоро, бидејќи одамна не сме разговарале.",
    ],
  ],
  ms: [
    [
      "Berjalan pada waktu pagi",
      "Pada waktu pagi jalan itu sunyi. Seorang tukang roti membuka kedainya, dan bau roti segar memenuhi udara. Saya berjalan melalui taman hingga ke sungai, dan matahari terbit di atas bumbung rumah.",
    ],
    [
      "Mempelajari sesuatu yang baharu",
      "Mempelajari kemahiran baharu memerlukan masa. Hari-hari pertama memang sukar, tetapi jangan berputus asa. Berlatihlah sedikit setiap hari, dan pada suatu pagi anda akan dapati bahagian yang sukar sudah menjadi mudah.",
    ],
    [
      "Lautan",
      "Lautan meliputi sebahagian besar planet kita. Jauh di bawah ombak terdapat gunung yang tinggi, lembah yang gelap dan haiwan yang menghasilkan cahaya sendiri. Setiap tahun saintis menemui spesies baharu.",
    ],
    [
      "Empat musim",
      "Musim bunga membawa hujan dan daun hijau. Musim panas mempunyai petang yang panjang dan hangat. Pada musim luruh daun menjadi kuning dan merah, dan musim sejuk tiba dengan pagi yang dingin dan teh panas.",
    ],
    [
      "Surat kepada sahabat",
      "Sahabatku, semoga kamu sihat. Di sini semuanya masih sama: taman terus membesar dan kucing tidur di atas kerusi dapur. Balaslah segera, kerana sudah lama kita tidak berbual.",
    ],
  ],
  ml: [
    [
      "പ്രഭാത നടത്തം",
      "രാവിലെ തെരുവ് ശാന്തമായിരുന്നു. ഒരു ബേക്കറിക്കാരൻ തന്റെ കട തുറന്നു, പുതിയ റൊട്ടിയുടെ മണം വായുവിൽ നിറഞ്ഞു. ഞാൻ പാർക്കിലൂടെ പുഴ വരെ നടന്നു, മേൽക്കൂരകൾക്ക് മുകളിൽ സൂര്യൻ ഉദിച്ചു.",
    ],
    [
      "പുതിയത് പഠിക്കുക",
      "ഒരു പുതിയ കഴിവ് പഠിക്കാൻ സമയമെടുക്കും. ആദ്യ ദിവസങ്ങൾ പ്രയാസമായിരിക്കും, പക്ഷേ തോറ്റു കൊടുക്കരുത്. എല്ലാ ദിവസവും കുറച്ച് പരിശീലിക്കുക, ഒരു പ്രഭാതത്തിൽ പ്രയാസമുള്ള ഭാഗം എളുപ്പമായെന്ന് നിങ്ങൾ കാണും.",
    ],
    [
      "സമുദ്രം",
      "സമുദ്രം നമ്മുടെ ഗ്രഹത്തിന്റെ ഭൂരിഭാഗവും മൂടുന്നു. തിരമാലകൾക്ക് താഴെ ആഴത്തിൽ ഉയർന്ന മലകളും ഇരുണ്ട താഴ്വരകളും സ്വന്തം വെളിച്ചം ഉണ്ടാക്കുന്ന ജീവികളുമുണ്ട്. എല്ലാ വർഷവും ശാസ്ത്രജ്ഞർ പുതിയ ജീവിവർഗങ്ങളെ കണ്ടെത്തുന്നു.",
    ],
    [
      "നാല് ഋതുക്കൾ",
      "വസന്തം മഴയും പച്ച ഇലകളും കൊണ്ടുവരുന്നു. വേനലിൽ സന്ധ്യകൾ നീണ്ടതും ചൂടുള്ളതുമാണ്. ശരത്കാലത്ത് ഇലകൾ മഞ്ഞയും ചുവപ്പുമാകുന്നു, ശൈത്യം തണുത്ത പ്രഭാതങ്ങളും ചൂടുള്ള ചായയുമായി വരുന്നു.",
    ],
    [
      "സുഹൃത്തിന് ഒരു കത്ത്",
      "പ്രിയ സുഹൃത്തേ, നീ സുഖമായിരിക്കുന്നു എന്ന് കരുതുന്നു. ഇവിടെ എല്ലാം പഴയതുപോലെ തന്നെ: തോട്ടം വളരുന്നു, പൂച്ച അടുക്കളയിലെ കസേരയിൽ ഉറങ്ങുന്നു. വേഗം എഴുതണം, കാരണം നമ്മൾ സംസാരിച്ചിട്ട് ഏറെ നാളായി.",
    ],
  ],
  mr: [
    [
      "सकाळचा फेरफटका",
      "सकाळी रस्ता शांत होता. एका बेकरीवाल्याने आपले दुकान उघडले आणि ताज्या पावाचा सुगंध हवेत पसरला. मी बागेतून नदीपर्यंत चालत गेलो आणि छपरांवर सूर्य उगवला.",
    ],
    [
      "काहीतरी नवीन शिकणे",
      "नवीन कौशल्य शिकायला वेळ लागतो. पहिले दिवस कठीण असतात, पण हार मानू नका. रोज थोडा सराव करा, आणि एका सकाळी तुम्हाला दिसेल की कठीण भाग सोपा झाला आहे.",
    ],
    [
      "महासागर",
      "महासागराने आपल्या ग्रहाचा बहुतेक भाग व्यापला आहे. लाटांच्या खाली खोलवर उंच पर्वत, अंधाऱ्या दऱ्या आणि स्वतःचा प्रकाश तयार करणारे जीव आहेत. दरवर्षी शास्त्रज्ञ नवीन प्रजाती शोधतात.",
    ],
    [
      "चार ऋतू",
      "वसंत पाऊस आणि हिरवी पाने घेऊन येतो. उन्हाळ्यात संध्याकाळ लांब आणि उबदार असते. शरद ऋतूत पाने पिवळी आणि लाल होतात, आणि हिवाळा थंड सकाळी आणि गरम चहा घेऊन येतो.",
    ],
    [
      "मित्राला पत्र",
      "प्रिय मित्रा, आशा आहे तू मजेत असशील. इथे सगळे पूर्वीसारखेच आहे: बाग वाढत आहे आणि मांजर स्वयंपाकघरातील खुर्चीवर झोपते. लवकर लिही, कारण आपण बऱ्याच दिवसांत बोललो नाही.",
    ],
  ],
  ne: [
    [
      "बिहानको हिँडाइ",
      "बिहान सडक शान्त थियो। एक जना बेकरले आफ्नो पसल खोले र ताजा रोटीको बास्नाले हावा भरियो। म पार्क हुँदै खोलासम्म हिँडेँ र छानाहरूमाथि घाम उदायो।",
    ],
    [
      "केही नयाँ सिक्नु",
      "नयाँ सीप सिक्न समय लाग्छ। सुरुका दिनहरू गाह्रो हुन्छन्, तर हार नमान। हरेक दिन अलिअलि अभ्यास गर, र एक बिहान तिमीले देख्नेछौ कि गाह्रो भाग सजिलो भइसकेको छ।",
    ],
    [
      "समुद्र",
      "समुद्रले हाम्रो ग्रहको धेरैजसो भाग ढाकेको छ। छालहरूमुनि गहिराइमा अग्ला पहाड, अँध्यारा उपत्यका र आफ्नै उज्यालो बनाउने जीवहरू छन्। हरेक वर्ष वैज्ञानिकहरूले नयाँ प्रजाति पत्ता लगाउँछन्।",
    ],
    [
      "चार ऋतु",
      "वसन्तले वर्षा र हरिया पातहरू ल्याउँछ। गर्मीमा साँझहरू लामा र न्याना हुन्छन्। शरदमा पातहरू पहेँला र राता हुन्छन्, र जाडो चिसो बिहान र तातो चियासँगै आउँछ।",
    ],
    [
      "साथीलाई चिठी",
      "प्रिय साथी, आशा छ तिमी सन्चै छौ। यहाँ सबै कुरा पहिलेजस्तै छ: बगैँचा बढ्दैछ र बिरालो भान्साको कुर्सीमा सुत्छ। छिट्टै लेख, किनकि हामीले कुरा नगरेको धेरै भयो।",
    ],
  ],
  no: [
    [
      "En morgentur",
      "Om morgenen var gaten stille. En baker åpnet butikken sin, og duften av ferskt brød fylte luften. Jeg gikk gjennom parken ned til elven, og solen steg over takene.",
    ],
    [
      "Å lære noe nytt",
      "Det tar tid å lære en ny ferdighet. De første dagene er vanskelige, men ikke gi opp. Øv litt hver dag, og en morgen vil du se at den vanskelige delen har blitt lett.",
    ],
    [
      "Havet",
      "Havet dekker det meste av planeten vår. Dypt under bølgene finnes høye fjell, mørke daler og dyr som lager sitt eget lys. Hvert år oppdager forskere nye arter.",
    ],
    [
      "De fire årstidene",
      "Våren bringer regn og grønne blader. Sommeren har lange, varme kvelder. Om høsten blir bladene gule og røde, og vinteren kommer med kalde morgener og varm te.",
    ],
    [
      "Et brev til en venn",
      "Kjære venn, jeg håper du har det bra. Her er alt som før: hagen vokser, og katten sover på kjøkkenstolen. Skriv snart, for det er lenge siden vi har snakket sammen.",
    ],
  ],
  ps: [
    [
      "د سهار چکر",
      "سهار سړک ارام و. یو نانوايي خپل دوکان پرانیست او د تازه ډوډۍ بوی په هوا کې خپور شو. زه د پارک له لارې تر سیند پورې لاړم او لمر د بامونو له پاسه راوخوت.",
    ],
    [
      "یو نوی شی زده کول",
      "د نوي مهارت زده کول وخت غواړي. لومړۍ ورځې سختې وي، خو زړه مه بایله. هره ورځ لږ تمرین وکړه، او یو سهار به وګورې چې سخته برخه اسانه شوې ده.",
    ],
    [
      "سمندر",
      "سمندر زموږ د سیارې ډېره برخه پوښلې ده. د څپو لاندې په ژورو کې لوړ غرونه، تیاره درې او داسې ژوي شته چې خپله رڼا جوړوي. ساینس پوهان هر کال نوي ډولونه پیدا کوي.",
    ],
    [
      "څلور موسمونه",
      "پسرلی باران او شنې پاڼې راوړي. په اوړي کې ماښامونه اوږده او ګرم وي. په مني کې پاڼې ژېړې او سرې کېږي، او ژمی له سړو سهارونو او ګرمې چای سره راځي.",
    ],
    [
      "ملګري ته لیک",
      "ګرانه ملګریه، هیله ده چې روغ رمټ یې. دلته هر څه لکه پخوا دي: باغ وده کوي او پیشو د پخلنځي په څوکۍ ویده کېږي. ژر راته ولیکه، ځکه چې ډېره موده کېږي خبرې مو نه دي کړې.",
    ],
  ],
  fa: [
    [
      "پیاده‌روی صبحگاهی",
      "صبح خیابان آرام بود. نانوایی مغازه‌اش را باز کرد و بوی نان تازه هوا را پر کرد. از میان پارک تا رودخانه قدم زدم و خورشید از بالای بام‌ها بالا آمد.",
    ],
    [
      "یاد گرفتن چیزی تازه",
      "یاد گرفتن یک مهارت تازه زمان می‌برد. روزهای اول سخت است، اما ناامید نشو. هر روز کمی تمرین کن، و یک صبح می‌بینی که بخش سخت آسان شده است.",
    ],
    [
      "اقیانوس",
      "اقیانوس بیشتر سیاره ما را پوشانده است. در اعماق زیر موج‌ها کوه‌های بلند، دره‌های تاریک و جانورانی هستند که نور خودشان را می‌سازند. دانشمندان هر سال گونه‌های تازه‌ای پیدا می‌کنند.",
    ],
    [
      "چهار فصل",
      "بهار باران و برگ‌های سبز می‌آورد. تابستان عصرهای بلند و گرم دارد. در پاییز برگ‌ها زرد و قرمز می‌شوند، و زمستان با صبح‌های سرد و چای داغ از راه می‌رسد.",
    ],
    [
      "نامه‌ای به یک دوست",
      "دوست عزیزم، امیدوارم حالت خوب باشد. اینجا همه چیز مثل قبل است: باغ رشد می‌کند و گربه روی صندلی آشپزخانه می‌خوابد. زود برایم بنویس، چون مدت‌هاست با هم حرف نزده‌ایم.",
    ],
  ],
  pl: [
    [
      "Poranny spacer",
      "Rano ulica była cicha. Piekarz otworzył swój sklep, a zapach świeżego chleba wypełnił powietrze. Przeszedłem przez park aż do rzeki, a słońce wzeszło nad dachami.",
    ],
    [
      "Nauka czegoś nowego",
      "Nauka nowej umiejętności wymaga czasu. Pierwsze dni są trudne, ale się nie poddawaj. Ćwicz trochę każdego dnia, a pewnego ranka zobaczysz, że trudna część stała się łatwa.",
    ],
    [
      "Ocean",
      "Ocean pokrywa większą część naszej planety. Głęboko pod falami są wysokie góry, ciemne doliny i zwierzęta, które same wytwarzają światło. Co roku naukowcy odkrywają nowe gatunki.",
    ],
    [
      "Cztery pory roku",
      "Wiosna przynosi deszcz i zielone liście. Lato ma długie, ciepłe wieczory. Jesienią liście robią się żółte i czerwone, a zima przychodzi z zimnymi porankami i gorącą herbatą.",
    ],
    [
      "List do przyjaciela",
      "Drogi przyjacielu, mam nadzieję, że u ciebie wszystko dobrze. Tutaj bez zmian: ogród rośnie, a kot śpi na kuchennym krześle. Napisz szybko, bo dawno ze sobą nie rozmawialiśmy.",
    ],
  ],
  pt: [
    [
      "Um passeio pela manhã",
      "De manhã a rua estava tranquila. Um padeiro abriu a sua loja e o cheiro de pão fresco encheu o ar. Caminhei pelo parque até o rio, e o sol nasceu por cima dos telhados.",
    ],
    [
      "Aprender algo novo",
      "Aprender uma nova habilidade leva tempo. Os primeiros dias são difíceis, mas não desista. Pratique um pouco todos os dias, e numa manhã você vai ver que a parte difícil ficou fácil.",
    ],
    [
      "O oceano",
      "O oceano cobre a maior parte do nosso planeta. Bem abaixo das ondas há montanhas altas, vales escuros e animais que produzem a sua própria luz. Todos os anos os cientistas descobrem novas espécies.",
    ],
    [
      "As quatro estações",
      "A primavera traz chuva e folhas verdes. O verão tem noites longas e quentes. No outono as folhas ficam amarelas e vermelhas, e o inverno chega com manhãs frias e chá quente.",
    ],
    [
      "Uma carta para um amigo",
      "Querido amigo, espero que você esteja bem. Aqui tudo continua igual: o jardim está crescendo e o gato dorme na cadeira da cozinha. Escreva logo, porque faz muito tempo que não conversamos.",
    ],
  ],
  pa: [
    [
      "ਸਵੇਰ ਦੀ ਸੈਰ",
      "ਸਵੇਰੇ ਗਲੀ ਸ਼ਾਂਤ ਸੀ। ਇੱਕ ਨਾਨਬਾਈ ਨੇ ਆਪਣੀ ਦੁਕਾਨ ਖੋਲ੍ਹੀ ਅਤੇ ਤਾਜ਼ੀ ਰੋਟੀ ਦੀ ਖੁਸ਼ਬੂ ਹਵਾ ਵਿੱਚ ਫੈਲ ਗਈ। ਮੈਂ ਪਾਰਕ ਵਿੱਚੋਂ ਹੁੰਦਾ ਹੋਇਆ ਦਰਿਆ ਤੱਕ ਗਿਆ ਅਤੇ ਛੱਤਾਂ ਉੱਤੇ ਸੂਰਜ ਚੜ੍ਹ ਆਇਆ।",
    ],
    [
      "ਕੁਝ ਨਵਾਂ ਸਿੱਖਣਾ",
      "ਨਵਾਂ ਹੁਨਰ ਸਿੱਖਣ ਵਿੱਚ ਸਮਾਂ ਲੱਗਦਾ ਹੈ। ਪਹਿਲੇ ਦਿਨ ਔਖੇ ਹੁੰਦੇ ਹਨ, ਪਰ ਹਿੰਮਤ ਨਾ ਹਾਰੋ। ਹਰ ਰੋਜ਼ ਥੋੜ੍ਹਾ ਅਭਿਆਸ ਕਰੋ, ਅਤੇ ਇੱਕ ਸਵੇਰ ਤੁਸੀਂ ਦੇਖੋਗੇ ਕਿ ਔਖਾ ਹਿੱਸਾ ਸੌਖਾ ਹੋ ਗਿਆ ਹੈ।",
    ],
    [
      "ਸਮੁੰਦਰ",
      "ਸਮੁੰਦਰ ਸਾਡੀ ਧਰਤੀ ਦੇ ਜ਼ਿਆਦਾਤਰ ਹਿੱਸੇ ਨੂੰ ਢਕਦਾ ਹੈ। ਲਹਿਰਾਂ ਦੇ ਹੇਠਾਂ ਡੂੰਘਾਈ ਵਿੱਚ ਉੱਚੇ ਪਹਾੜ, ਹਨੇਰੀਆਂ ਵਾਦੀਆਂ ਅਤੇ ਅਜਿਹੇ ਜੀਵ ਹਨ ਜੋ ਆਪਣੀ ਰੌਸ਼ਨੀ ਆਪ ਬਣਾਉਂਦੇ ਹਨ। ਹਰ ਸਾਲ ਵਿਗਿਆਨੀ ਨਵੀਆਂ ਕਿਸਮਾਂ ਲੱਭਦੇ ਹਨ।",
    ],
    [
      "ਚਾਰ ਰੁੱਤਾਂ",
      "ਬਸੰਤ ਮੀਂਹ ਅਤੇ ਹਰੇ ਪੱਤੇ ਲਿਆਉਂਦੀ ਹੈ। ਗਰਮੀਆਂ ਵਿੱਚ ਸ਼ਾਮਾਂ ਲੰਮੀਆਂ ਅਤੇ ਨਿੱਘੀਆਂ ਹੁੰਦੀਆਂ ਹਨ। ਪਤਝੜ ਵਿੱਚ ਪੱਤੇ ਪੀਲੇ ਅਤੇ ਲਾਲ ਹੋ ਜਾਂਦੇ ਹਨ, ਅਤੇ ਸਰਦੀ ਠੰਢੀਆਂ ਸਵੇਰਾਂ ਅਤੇ ਗਰਮ ਚਾਹ ਨਾਲ ਆਉਂਦੀ ਹੈ।",
    ],
    [
      "ਦੋਸਤ ਨੂੰ ਚਿੱਠੀ",
      "ਪਿਆਰੇ ਦੋਸਤ, ਆਸ ਹੈ ਤੂੰ ਠੀਕ ਹੋਵੇਂਗਾ। ਇੱਥੇ ਸਭ ਕੁਝ ਪਹਿਲਾਂ ਵਰਗਾ ਹੈ: ਬਾਗ਼ ਵਧ ਰਿਹਾ ਹੈ ਅਤੇ ਬਿੱਲੀ ਰਸੋਈ ਦੀ ਕੁਰਸੀ ਉੱਤੇ ਸੌਂਦੀ ਹੈ। ਜਲਦੀ ਲਿਖੀਂ, ਕਿਉਂਕਿ ਸਾਨੂੰ ਗੱਲ ਕੀਤਿਆਂ ਬਹੁਤ ਸਮਾਂ ਹੋ ਗਿਆ ਹੈ।",
    ],
  ],
  ro: [
    [
      "O plimbare de dimineață",
      "Dimineața strada era liniștită. Un brutar și-a deschis magazinul, iar mirosul de pâine proaspătă a umplut aerul. Am mers prin parc până la râu, iar soarele a răsărit deasupra acoperișurilor.",
    ],
    [
      "Să înveți ceva nou",
      "Să înveți o abilitate nouă durează. Primele zile sunt grele, dar nu renunța. Exersează puțin în fiecare zi, iar într-o dimineață vei vedea că partea grea a devenit ușoară.",
    ],
    [
      "Oceanul",
      "Oceanul acoperă cea mai mare parte a planetei noastre. Adânc sub valuri se află munți înalți, văi întunecate și animale care își fac singure lumina. În fiecare an oamenii de știință descoperă specii noi.",
    ],
    [
      "Cele patru anotimpuri",
      "Primăvara aduce ploaie și frunze verzi. Vara are seri lungi și calde. Toamna frunzele devin galbene și roșii, iar iarna vine cu dimineți reci și ceai fierbinte.",
    ],
    [
      "O scrisoare către un prieten",
      "Dragă prietene, sper că ești bine. Aici totul este la fel: grădina crește, iar pisica doarme pe scaunul din bucătărie. Scrie-mi curând, pentru că nu am mai vorbit de mult timp.",
    ],
  ],
  ru: [
    [
      "Утренняя прогулка",
      "Утром улица была тихой. Пекарь открыл свою лавку, и запах свежего хлеба наполнил воздух. Я прошёл через парк к реке, и солнце поднялось над крышами.",
    ],
    [
      "Учиться новому",
      "Чтобы освоить новый навык, нужно время. Первые дни даются трудно, но не сдавайся. Занимайся понемногу каждый день, и однажды утром ты увидишь, что трудное стало лёгким.",
    ],
    [
      "Океан",
      "Океан покрывает большую часть нашей планеты. Глубоко под волнами есть высокие горы, тёмные долины и животные, которые сами создают свой свет. Каждый год учёные открывают новые виды.",
    ],
    [
      "Четыре времени года",
      "Весна приносит дождь и зелёные листья. Летом вечера долгие и тёплые. Осенью листья становятся жёлтыми и красными, а зима приходит с холодными утрами и горячим чаем.",
    ],
    [
      "Письмо другу",
      "Дорогой друг, надеюсь, у тебя всё хорошо. Здесь всё по-старому: сад растёт, а кошка спит на кухонном стуле. Напиши поскорее, ведь мы так давно не разговаривали.",
    ],
  ],
  sr: [
    [
      "Јутарња шетња",
      "Ујутру је улица била тиха. Пекар је отворио своју радњу и мирис свежег хлеба испунио је ваздух. Прошетао сам кроз парк до реке, а сунце се подигло изнад кровова.",
    ],
    [
      "Научити нешто ново",
      "Учење нове вештине захтева време. Први дани су тешки, али немој одустати. Вежбај мало сваког дана и једног јутра видећеш да је тежак део постао лак.",
    ],
    [
      "Океан",
      "Океан покрива већи део наше планете. Дубоко испод таласа налазе се високе планине, тамне долине и животиње које саме стварају своју светлост. Сваке године научници откривају нове врсте.",
    ],
    [
      "Четири годишња доба",
      "Пролеће доноси кишу и зелено лишће. Лето има дуге и топле вечери. У јесен лишће постаје жуто и црвено, а зима долази са хладним јутрима и топлим чајем.",
    ],
    [
      "Писмо пријатељу",
      "Драги пријатељу, надам се да си добро. Овде је све исто: башта расте, а мачка спава на кухињској столици. Пиши ми ускоро, јер дуго нисмо разговарали.",
    ],
  ],
  sk: [
    [
      "Ranná prechádzka",
      "Ráno bola ulica tichá. Pekár otvoril svoj obchod a vôňa čerstvého chleba naplnila vzduch. Prešiel som parkom až k rieke a slnko vyšlo nad strechy.",
    ],
    [
      "Naučiť sa niečo nové",
      "Naučiť sa novú zručnosť si vyžaduje čas. Prvé dni sú ťažké, ale nevzdávaj sa. Cvič každý deň trochu a jedného rána uvidíš, že ťažká časť sa stala ľahkou.",
    ],
    [
      "Oceán",
      "Oceán pokrýva väčšinu našej planéty. Hlboko pod vlnami sú vysoké hory, temné údolia a zvieratá, ktoré si samy vytvárajú svetlo. Každý rok vedci objavia nové druhy.",
    ],
    [
      "Štyri ročné obdobia",
      "Jar prináša dážď a zelené lístie. Leto má dlhé a teplé večery. Na jeseň lístie zožltne a sčervenie a zima prichádza so studenými ránami a horúcim čajom.",
    ],
    [
      "List priateľovi",
      "Milý priateľ, dúfam, že sa máš dobre. Tu je všetko po starom: záhrada rastie a mačka spí na kuchynskej stoličke. Napíš mi čoskoro, lebo sme sa dlho nerozprávali.",
    ],
  ],
  sl: [
    [
      "Jutranji sprehod",
      "Zjutraj je bila ulica tiha. Pek je odprl svojo trgovino in vonj svežega kruha je napolnil zrak. Sprehodil sem se skozi park do reke in sonce je vzšlo nad strehami.",
    ],
    [
      "Naučiti se nekaj novega",
      "Učenje nove spretnosti zahteva čas. Prvi dnevi so težki, vendar ne obupaj. Vadi malo vsak dan in nekega jutra boš videl, da je težki del postal lahek.",
    ],
    [
      "Ocean",
      "Ocean prekriva večji del našega planeta. Globoko pod valovi so visoke gore, temne doline in živali, ki same ustvarjajo svojo svetlobo. Vsako leto znanstveniki odkrijejo nove vrste.",
    ],
    [
      "Štirje letni časi",
      "Pomlad prinese dež in zeleno listje. Poletje ima dolge in tople večere. Jeseni listje postane rumeno in rdeče, zima pa pride s hladnimi jutri in vročim čajem.",
    ],
    [
      "Pismo prijatelju",
      "Dragi prijatelj, upam, da si dobro. Tukaj je vse po starem: vrt raste, mačka pa spi na kuhinjskem stolu. Piši mi kmalu, ker se že dolgo nisva pogovarjala.",
    ],
  ],
  es: [
    [
      "Un paseo por la mañana",
      "Por la mañana la calle estaba tranquila. Un panadero abrió su tienda y el olor a pan recién hecho llenó el aire. Caminé por el parque hasta el río, y el sol salió por encima de los tejados.",
    ],
    [
      "Aprender algo nuevo",
      "Aprender una habilidad nueva lleva tiempo. Los primeros días son difíciles, pero no te rindas. Practica un poco cada día, y una mañana verás que la parte difícil se ha vuelto fácil.",
    ],
    [
      "El océano",
      "El océano cubre la mayor parte de nuestro planeta. Bajo las olas hay montañas altas, valles oscuros y animales que fabrican su propia luz. Cada año los científicos descubren especies nuevas.",
    ],
    [
      "Las cuatro estaciones",
      "La primavera trae lluvia y hojas verdes. El verano tiene tardes largas y cálidas. En otoño las hojas se vuelven amarillas y rojas, y el invierno llega con mañanas frías y té caliente.",
    ],
    [
      "Una carta a un amigo",
      "Querido amigo, espero que estés bien. Aquí todo sigue igual: el jardín crece y el gato duerme en la silla de la cocina. Escríbeme pronto, porque hace mucho que no hablamos.",
    ],
  ],
  sw: [
    [
      "Matembezi ya asubuhi",
      "Asubuhi barabara ilikuwa kimya. Mwokaji mikate alifungua duka lake, na harufu ya mkate mpya ikajaa hewani. Nilitembea katikati ya bustani hadi mtoni, na jua likachomoza juu ya mapaa.",
    ],
    [
      "Kujifunza jambo jipya",
      "Kujifunza ujuzi mpya huchukua muda. Siku za kwanza ni ngumu, lakini usikate tamaa. Fanya mazoezi kidogo kila siku, na asubuhi moja utaona kwamba sehemu ngumu imekuwa rahisi.",
    ],
    [
      "Bahari",
      "Bahari inafunika sehemu kubwa ya sayari yetu. Chini kabisa ya mawimbi kuna milima mirefu, mabonde yenye giza na wanyama wanaotengeneza mwanga wao wenyewe. Kila mwaka wanasayansi hugundua aina mpya.",
    ],
    [
      "Misimu minne",
      "Masika huleta mvua na majani mabichi. Kiangazi kina jioni ndefu na zenye joto. Wakati wa vuli majani hubadilika kuwa ya njano na mekundu, na baridi huja na asubuhi za baridi na chai ya moto.",
    ],
    [
      "Barua kwa rafiki",
      "Rafiki mpendwa, natumaini u mzima. Huku kila kitu ni kama zamani: bustani inakua na paka analala kwenye kiti cha jikoni. Niandikie hivi karibuni, kwa sababu muda mrefu umepita tangu tuzungumze.",
    ],
  ],
  sv: [
    [
      "En morgonpromenad",
      "På morgonen var gatan stilla. En bagare öppnade sin butik, och doften av nybakat bröd fyllde luften. Jag gick genom parken ner till ån, och solen steg över taken.",
    ],
    [
      "Att lära sig något nytt",
      "Det tar tid att lära sig en ny färdighet. De första dagarna är svåra, men ge inte upp. Öva lite varje dag, och en morgon kommer du att se att den svåra delen har blivit lätt.",
    ],
    [
      "Havet",
      "Havet täcker större delen av vår planet. Djupt under vågorna finns höga berg, mörka dalar och djur som gör sitt eget ljus. Varje år upptäcker forskare nya arter.",
    ],
    [
      "De fyra årstiderna",
      "Våren kommer med regn och gröna löv. Sommaren har långa, varma kvällar. På hösten blir löven gula och röda, och vintern kommer med kalla morgnar och varmt te.",
    ],
    [
      "Ett brev till en vän",
      "Kära vän, jag hoppas att du mår bra. Här är allt som vanligt: trädgården växer och katten sover på köksstolen. Skriv snart, för det var länge sedan vi pratades vid.",
    ],
  ],
  ta: [
    [
      "காலை நடை",
      "காலையில் தெரு அமைதியாக இருந்தது. ஒரு ரொட்டிக்கடைக்காரர் தன் கடையைத் திறந்தார், புதிய ரொட்டியின் மணம் காற்றில் பரவியது. நான் பூங்கா வழியாக ஆறு வரை நடந்தேன், கூரைகளுக்கு மேல் சூரியன் உதித்தது.",
    ],
    [
      "புதியதைக் கற்றல்",
      "ஒரு புதிய திறமையைக் கற்க நேரம் ஆகும். முதல் நாட்கள் கடினமாக இருக்கும், ஆனால் மனம் தளர வேண்டாம். தினமும் கொஞ்சம் பயிற்சி செய்யுங்கள், ஒரு நாள் காலையில் கடினமான பகுதி எளிதாகிவிட்டதைக் காண்பீர்கள்.",
    ],
    [
      "கடல்",
      "கடல் நம் கோளின் பெரும்பகுதியை மூடியுள்ளது. அலைகளுக்கு அடியில் ஆழத்தில் உயர்ந்த மலைகளும், இருண்ட பள்ளத்தாக்குகளும், தங்கள் சொந்த ஒளியை உருவாக்கும் உயிரினங்களும் உள்ளன. ஒவ்வொரு ஆண்டும் விஞ்ஞானிகள் புதிய இனங்களைக் கண்டுபிடிக்கிறார்கள்.",
    ],
    [
      "நான்கு பருவங்கள்",
      "வசந்தம் மழையையும் பச்சை இலைகளையும் கொண்டு வருகிறது. கோடையில் மாலைகள் நீண்டதாகவும் வெதுவெதுப்பாகவும் இருக்கும். இலையுதிர் காலத்தில் இலைகள் மஞ்சளாகவும் சிவப்பாகவும் மாறுகின்றன, குளிர்காலம் குளிர்ந்த காலைகளுடனும் சூடான தேநீருடனும் வருகிறது.",
    ],
    [
      "நண்பனுக்கு ஒரு கடிதம்",
      "அன்புள்ள நண்பா, நீ நலமாக இருப்பாய் என்று நம்புகிறேன். இங்கே எல்லாம் அப்படியே இருக்கிறது: தோட்டம் வளர்கிறது, பூனை சமையலறை நாற்காலியில் தூங்குகிறது. சீக்கிரம் எழுது, ஏனென்றால் நாம் பேசி நீண்ட நாளாகிவிட்டது.",
    ],
  ],
  te: [
    [
      "ఉదయపు నడక",
      "ఉదయం వీధి నిశ్శబ్దంగా ఉంది. ఒక రొట్టెల వ్యాపారి తన దుకాణం తెరిచాడు, తాజా రొట్టె వాసన గాలిలో నిండిపోయింది. నేను పార్కు గుండా నది వరకు నడిచాను, పైకప్పుల మీద సూర్యుడు ఉదయించాడు.",
    ],
    [
      "కొత్తది నేర్చుకోవడం",
      "కొత్త నైపుణ్యం నేర్చుకోవడానికి సమయం పడుతుంది. మొదటి రోజులు కష్టంగా ఉంటాయి, కానీ వదులుకోవద్దు. ప్రతి రోజు కొంచెం సాధన చేయండి, ఒక ఉదయం కష్టమైన భాగం సులభమైందని మీరు చూస్తారు.",
    ],
    [
      "సముద్రం",
      "సముద్రం మన గ్రహంలో ఎక్కువ భాగాన్ని కప్పి ఉంది. అలల కింద లోతుల్లో ఎత్తైన పర్వతాలు, చీకటి లోయలు, తమ సొంత వెలుగును తయారు చేసుకునే జీవులు ఉన్నాయి. ప్రతి సంవత్సరం శాస్త్రవేత్తలు కొత్త జాతులను కనుగొంటారు.",
    ],
    [
      "నాలుగు ఋతువులు",
      "వసంతం వర్షాన్ని, పచ్చని ఆకులను తెస్తుంది. వేసవిలో సాయంత్రాలు పొడవుగా, వెచ్చగా ఉంటాయి. శరదృతువులో ఆకులు పసుపు, ఎరుపు రంగులోకి మారుతాయి, శీతాకాలం చల్లని ఉదయాలతో, వేడి టీతో వస్తుంది.",
    ],
    [
      "స్నేహితుడికి ఉత్తరం",
      "ప్రియమైన స్నేహితుడా, నువ్వు బాగున్నావని ఆశిస్తున్నాను. ఇక్కడ అంతా అలాగే ఉంది: తోట పెరుగుతోంది, పిల్లి వంటగది కుర్చీ మీద నిద్రపోతుంది. త్వరగా రాయి, ఎందుకంటే మనం మాట్లాడుకుని చాలా రోజులైంది.",
    ],
  ],
  th: [
    [
      "เดิน เล่น ตอน เช้า",
      "ตอน เช้า ถนน เงียบ สงบ คน ทำ ขนมปัง เปิด ร้าน ของ เขา และ กลิ่น ขนมปัง สด ก็ ลอย ไป ทั่ว ฉัน เดิน ผ่าน สวน ไป จน ถึง แม่น้ำ และ ดวง อาทิตย์ ก็ ขึ้น เหนือ หลังคา",
    ],
    [
      "เรียน สิ่ง ใหม่",
      "การ เรียน ทักษะ ใหม่ ต้อง ใช้ เวลา วัน แรก ๆ จะ ยาก แต่ อย่า ยอมแพ้ ฝึก ทีละ นิด ทุก วัน แล้ว เช้า วัน หนึ่ง คุณ จะ เห็น ว่า ส่วน ที่ ยาก กลาย เป็น เรื่อง ง่าย",
    ],
    [
      "มหาสมุทร",
      "มหาสมุทร ปกคลุม พื้นที่ ส่วน ใหญ่ ของ โลก ใต้ คลื่น ลึก ลง ไป มี ภูเขา สูง หุบเขา มืด และ สัตว์ ที่ สร้าง แสง ของ ตัวเอง ได้ ทุก ปี นัก วิทยาศาสตร์ ค้นพบ สิ่งมีชีวิต ชนิด ใหม่",
    ],
    [
      "สี่ ฤดู",
      "ฤดู ใบไม้ผลิ นำ ฝน และ ใบไม้ สี เขียว มา ฤดู ร้อน มี ตอน เย็น ที่ ยาว และ อบอุ่น ใน ฤดู ใบไม้ร่วง ใบไม้ เปลี่ยน เป็น สี เหลือง และ แดง แล้ว ฤดู หนาว ก็ มา พร้อม เช้า ที่ เย็น และ ชา ร้อน",
    ],
    [
      "จดหมาย ถึง เพื่อน",
      "เพื่อน รัก หวัง ว่า เธอ สบาย ดี ที่ นี่ ทุก อย่าง ยัง เหมือน เดิม สวน กำลัง โต และ แมว นอน บน เก้าอี้ ใน ครัว เขียน ตอบ มา เร็ว ๆ นะ เพราะ เรา ไม่ ได้ คุย กัน นาน แล้ว",
    ],
  ],
  tr: [
    [
      "Sabah yürüyüşü",
      "Sabah sokak sessizdi. Bir fırıncı dükkânını açtı ve taze ekmeğin kokusu havayı doldurdu. Parkın içinden nehre kadar yürüdüm ve güneş çatıların üzerinde doğdu.",
    ],
    [
      "Yeni bir şey öğrenmek",
      "Yeni bir beceri öğrenmek zaman alır. İlk günler zordur, ama pes etme. Her gün biraz çalış ve bir sabah zor kısmın kolaylaştığını göreceksin.",
    ],
    [
      "Okyanus",
      "Okyanus gezegenimizin büyük bölümünü kaplar. Dalgaların derinlerinde yüksek dağlar, karanlık vadiler ve kendi ışığını üreten hayvanlar vardır. Bilim insanları her yıl yeni türler keşfeder.",
    ],
    [
      "Dört mevsim",
      "İlkbahar yağmur ve yeşil yapraklar getirir. Yazın akşamları uzun ve sıcaktır. Sonbaharda yapraklar sarı ve kırmızı olur, kış ise soğuk sabahlar ve sıcak çayla gelir.",
    ],
    [
      "Bir arkadaşa mektup",
      "Sevgili arkadaşım, umarım iyisindir. Burada her şey aynı: bahçe büyüyor ve kedi mutfak sandalyesinde uyuyor. Bana yakında yaz, çünkü uzun zamandır konuşmadık.",
    ],
  ],
  uk: [
    [
      "Ранкова прогулянка",
      "Уранці вулиця була тихою. Пекар відчинив свою крамницю, і запах свіжого хліба наповнив повітря. Я пройшов через парк до річки, і сонце піднялося над дахами.",
    ],
    [
      "Вчитися нового",
      "Щоб опанувати нову навичку, потрібен час. Перші дні важкі, але не здавайся. Вправляйся потроху щодня, і одного ранку ти побачиш, що складне стало легким.",
    ],
    [
      "Океан",
      "Океан вкриває більшу частину нашої планети. Глибоко під хвилями є високі гори, темні долини й тварини, які самі створюють своє світло. Щороку науковці відкривають нові види.",
    ],
    [
      "Чотири пори року",
      "Весна приносить дощ і зелене листя. Улітку вечори довгі й теплі. Восени листя стає жовтим і червоним, а зима приходить з холодними ранками й гарячим чаєм.",
    ],
    [
      "Лист другові",
      "Дорогий друже, сподіваюся, у тебе все добре. Тут усе по-старому: сад росте, а кішка спить на кухонному стільці. Напиши незабаром, бо ми так давно не розмовляли.",
    ],
  ],
  vi: [
    [
      "Đi dạo buổi sáng",
      "Buổi sáng con phố rất yên tĩnh. Một người thợ làm bánh mở cửa tiệm, và mùi bánh mì mới nướng lan khắp không khí. Tôi đi qua công viên đến bờ sông, và mặt trời lên cao trên những mái nhà.",
    ],
    [
      "Học điều mới",
      "Học một kỹ năng mới cần thời gian. Những ngày đầu rất khó, nhưng đừng bỏ cuộc. Hãy luyện tập một chút mỗi ngày, và một buổi sáng bạn sẽ thấy phần khó đã trở nên dễ dàng.",
    ],
    [
      "Đại dương",
      "Đại dương bao phủ phần lớn hành tinh của chúng ta. Sâu dưới những con sóng có núi cao, thung lũng tối và những loài vật tự tạo ra ánh sáng. Mỗi năm các nhà khoa học lại phát hiện ra loài mới.",
    ],
    [
      "Bốn mùa",
      "Mùa xuân mang đến mưa và lá xanh. Mùa hè có những buổi tối dài và ấm áp. Vào mùa thu lá chuyển sang màu vàng và đỏ, rồi mùa đông đến với những buổi sáng lạnh và tách trà nóng.",
    ],
    [
      "Thư gửi bạn",
      "Bạn thân mến, mong bạn vẫn khỏe. Ở đây mọi thứ vẫn như cũ: khu vườn đang lớn lên và con mèo ngủ trên chiếc ghế trong bếp. Hãy viết thư cho mình sớm nhé, vì lâu lắm rồi chúng ta chưa nói chuyện.",
    ],
  ],
};
