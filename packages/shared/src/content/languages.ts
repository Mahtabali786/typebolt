import type { LanguageCode } from "../constants/typing.js";

/**
 * Common-word lists for the typing languages beyond English and Urdu: frequent function
 * words plus everyday nouns, verbs and adjectives, in each language's standard spelling.
 * Words are space-separated here and de-duplicated once.
 */
const list = (words: string): readonly string[] => [...new Set(words.trim().split(/\s+/))];

export const MORE_WORD_LISTS: Record<Exclude<LanguageCode, "en" | "ur">, readonly string[]> = {
  af: list(`die en in van is het dat nie te om op vir ek jy hy sy ons julle hulle my jou wat
    wie waar wanneer hoekom hoe nou hier daar altyd nooit baie goed groot klein nuut oud eerste
    laaste tyd jaar dag lewe wêreld huis kind vrou man hand werk stad land pad water geld skool
    vraag einde mense ding deel plek maak wees kan wil weet sê gaan sien gee neem moet staan dink
    ken leef mooi jonk alles iets weer al nog maar of as ook met was word sal`),
  sq: list(`dhe në të një që për me nga është nuk do si por janë kjo ky ai ajo ne ju ata unë ti
    im yt tij saj ynë kur ku pse tani këtu atje gjithmonë kurrë shumë mirë madh vogël ri vjetër
    kohë vit ditë jetë botë shtëpi fëmijë grua burrë dorë punë qytet vend rrugë ujë para shkollë
    pyetje fund njerëz gjë pjesë bëj kam mund dua di them shkoj shoh jap marr duhet qëndroj
    mendoj njoh jetoj gjithë diçka akoma tashmë pastaj bukur pak edhe ishte kemi kishte`),
  ar: list(`في من على إلى أن هذا هذه التي الذي عن مع كان ما لا هو هي نحن أنتم هم أنا أنت كل
    بعد قبل بين عند حتى إذا لم لن قد ثم أو بل كيف أين متى لماذا الآن هنا هناك دائما أبدا جدا
    جيد كبير صغير جديد قديم أول آخر وقت سنة يوم حياة عالم بيت طفل امرأة رجل يد عمل مدينة بلد
    طريق ماء مال مدرسة سؤال نهاية الناس شيء جزء مكان فعل قال ذهب رأى أعطى أخذ يجب عرف عاش
    جميل شاب أيضا فقط كثير قليل كتاب صديق باب`),
  hy: list(`և է որ այդ այս մի են էր չի նա մենք դուք նրանք ես դու իմ քո նրա մեր ինչ ով որտեղ
    երբ ինչու ինչպես հիմա այստեղ այնտեղ միշտ երբեք շատ լավ մեծ փոքր նոր հին առաջին վերջին
    ժամանակ տարի օր կյանք աշխարհ տուն երեխա կին տղամարդ ձեռք աշխատանք քաղաք երկիր ճանապարհ
    ջուր փող դպրոց հարց վերջ մարդիկ բան մաս տեղ անել ունենալ կարող ուզել գիտենալ ասել գնալ
    տեսնել տալ վերցնել պետք կանգնել մտածել ճանաչել ապրել գեղեցիկ երիտասարդ բոլոր
    գիրք ընկեր դուռ սեր հայր մայր եղբայր քույր ուտել խմել կարդալ գրել լսել խոսել քնել գիշեր արև ճաշ`),
  az: list(`və bir bu da də üçün ilə nə çox o amma kimi daha var olaraq ən sonra qədər hər şey
    mən sən biz siz onlar mənim sənin onun bizim vaxt il gün həyat dünya ev uşaq qadın kişi əl
    iş şəhər ölkə yol su pul məktəb sual son insan yer hissə etmək olmaq gəlmək getmək görmək
    vermək almaq bilmək demək istəmək baxmaq düşünmək yaşamaq tapmaq yaxşı böyük kiçik yeni
    köhnə ilk gözəl gənc həmişə heç indi burada orada niyə necə harada deyil bəli xeyr`),
  bn: list(`এবং এই যে না একটি তার করে হয় এ থেকে জন্য সঙ্গে আমি তুমি আপনি সে আমরা তারা আমার
    তোমার আমাদের কী কে কোথায় কখন কেন কীভাবে এখন এখানে সেখানে সবসময় কখনো খুব ভালো বড় ছোট
    নতুন পুরানো প্রথম শেষ সময় বছর দিন জীবন পৃথিবী বাড়ি শিশু মহিলা পুরুষ হাত কাজ শহর দেশ
    রাস্তা পানি টাকা স্কুল প্রশ্ন মানুষ জিনিস অংশ জায়গা করা হওয়া পারা চাওয়া জানা বলা যাওয়া
    দেখা দেওয়া নেওয়া উচিত ভাবা থাকা সুন্দর তরুণ সব কিছু আবার ছিল আছে`),
  bg: list(`и на да се в не с за е от че това той тя ние вие те аз ти по как но като са ще го ли
    тази този които което когато къде защо много също още сега тук там винаги никога добре
    добър голям малък нов стар първи последен време година ден живот свят къща дете жена мъж
    ръка работа град страна път вода пари училище въпрос край хора нещо част място правя имам
    мога искам знам казвам отивам виждам давам вземам трябва стоя мисля познавам живея беше`),
  ca: list(`de la que el i a en no és per un una amb els les del al es se com més però també hi
    ha ser fer dir anar veure saber poder voler venir donar estar parlar pensar trobar sentir
    temps any dia vida món casa home dona nen mà cosa vegada país ciutat treball aigua nit part
    manera lloc molt bé tot tots encara sempre mai ja ara aquí allà quan on qui quin gran petit
    nou vell primer últim bo bonic jove altre mateix jo tu ell ella nosaltres ells meu teu seu`),
  zh: list(`我们 你们 他们 时间 今天 明天 昨天 朋友 学生 老师 中国 工作 学习 喜欢 知道 现在
    什么 怎么 为什么 可以 没有 已经 因为 所以 但是 如果 东西 地方 问题 事情 世界 生活 孩子
    女人 男人 水 钱 学校 城市 国家 路 手 天气 吃饭 喝水 看书 写字 说话 走路 开始 结束 认识
    觉得 希望 一起 非常 很 好 大 小 新 老 第一 最后 年 月 日 上午 下午 晚上 电话 电脑 手机
    汽车 飞机 医生 医院 商店 银行 早上 先生 名字 颜色 音乐 电影 运动 身体 时候 一样 真的 重要
    简单 漂亮 高兴 快乐 我 你 他 她 是 的 不 在 有 人 这 那 来 去 说 看 想 做`),
  hr: list(`i je u da se na za su od s ne a o što to kao iz ali bi sam samo ili koji koja koje
    kad gdje kako zašto vrlo još već sada ovdje tamo uvijek nikad dobro dobar velik mali nov
    star prvi zadnji vrijeme godina dan život svijet kuća dijete žena muž ruka posao grad zemlja
    put voda novac škola pitanje kraj ljudi stvar dio mjesto raditi imati moći htjeti znati reći
    ići vidjeti dati uzeti morati stajati misliti živjeti biti bio bila bilo ja ti on ona mi vi
    oni moj tvoj njegov naš`),
  cs: list(`a se v na je že to s z do o i jsem jako ale za by k po jak tak co jeho její jejich
    už jen pro který která které když kde proč velmi také ještě teď tady tam vždy nikdy dobře
    dobrý velký malý nový starý první poslední čas rok den život svět dům dítě žena muž ruka
    práce město země cesta voda peníze škola otázka konec lidé věc část místo dělat mít moci
    chtít vědět říkat jít vidět dát vzít muset stát myslet znát žít být byl byla bylo jsou bude
    ten ta tento tato toto`),
  da: list(`og i at det er en til på som de med for af han ikke den var jeg sig om et men vi så
    kan når år hun siger også efter eller nu sin der ved mod skal skulle kommer ud får findes
    være blive bare meget havde to vil alle andre end dag tid liv verden hus barn kvinde mand
    hånd arbejde by land vej vand penge skole spørgsmål slut mennesker ting del plads gøre have
    kunne ville vide sige gå se give tage må stå tænke kende leve god stor lille ny gammel
    første sidste altid aldrig her`),
  nl: list(`de en van het een in is dat op te zijn met voor niet die aan er om ook als bij of
    uit dan maar door naar heeft over nog worden kan wel tot was geen meer al hij zij wij jij ik
    je we ze hem haar ons mijn jouw hun wat wie waar wanneer hoe waarom hier daar nu altijd
    nooit vaak veel weinig goed groot klein nieuw oud lang kort jong eerste laatste tijd jaar
    dag leven wereld huis kind vrouw man hand werk stad land weg water geld school vraag einde
    maken gaan komen zeggen zien geven weten staan vinden blijven liggen denken nemen doen
    moeten kunnen willen mogen`),
  et: list(`ja on ei et see oli ta aga kui nii ka või kas ainult nagu nad me te mina sina too
    mis kes kus millal miks kuidas nüüd siin seal alati kunagi palju vähe hea suur väike uus
    vana esimene viimane aeg aasta päev elu maailm maja laps naine mees käsi töö linn maa tee
    vesi raha kool küsimus lõpp inimesed asi osa koht tegema olema saama tahtma teadma ütlema
    minema nägema andma võtma pidama seisma mõtlema tundma elama ilus noor kõik midagi veel
    juba siis`),
  tl: list(`ang ng sa na at mga ay ko mo siya kami tayo kayo sila ako ikaw ito iyan iyon hindi
    oo may wala para kung pero dahil lang din rin ba po naman ano sino saan kailan bakit paano
    ngayon dito doon palagi kailanman napaka mabuti malaki maliit bago luma una huli oras taon
    araw buhay mundo bahay anak babae lalaki kamay trabaho lungsod bansa daan tubig pera
    paaralan tanong wakas tao bagay bahagi lugar gumawa maging kaya gusto alam sabi pumunta
    nakita bigay kuha dapat tumayo isip kilala tira maganda bata lahat muli`),
  fi: list(`ja on ei se että oli hän mutta kun niin myös tai jos vain kuin ne he me te minä
    sinä tämä tuo mitä kuka missä milloin miksi miten nyt täällä siellä aina koskaan paljon
    vähän hyvä suuri pieni uusi vanha ensimmäinen viimeinen aika vuosi päivä elämä maailma talo
    lapsi nainen mies käsi työ kaupunki maa tie vesi raha koulu kysymys loppu ihmiset asia osa
    paikka tehdä olla voida haluta tietää sanoa mennä nähdä antaa ottaa täytyy seistä ajatella
    tuntea elää kaunis nuori kaikki jotain mitään vielä jo sitten`),
  fr: list(`de la le et les des en un du une que est pour qui dans par pas plus sur ne au se ce
    il sont avec son elle nous vous ils mais comme ou tout cette être avoir faire dire aller
    voir savoir pouvoir vouloir venir prendre donner temps année jour monde vie homme femme
    enfant main chose fois pays ville maison travail eau nuit tête père mère moment place partie
    fin rien bien très peu aussi encore toujours jamais déjà alors après avant depuis entre
    sans sous chez leur même autre grand petit nouveau premier dernier bon beau jeune vieux seul
    tous toute ces mon ton sa ses notre votre quand comment pourquoi où ici oui non merci`),
  ka: list(`და არ რომ ეს ის მე შენ ჩვენ თქვენ ისინი ჩემი შენი მისი რა ვინ სად როდის რატომ
    როგორ ახლა აქ იქ ყოველთვის არასდროს ძალიან კარგი დიდი პატარა ახალი ძველი პირველი ბოლო დრო
    წელი დღე ცხოვრება სამყარო სახლი ბავშვი ქალი კაცი ხელი სამუშაო ქალაქი ქვეყანა გზა წყალი
    ფული სკოლა კითხვა ხალხი რამე ნაწილი ადგილი კეთება ყოფნა სურვილი ცოდნა თქმა წასვლა ნახვა
    აღება უნდა ფიქრი ლამაზი ახალგაზრდა ყველა კიდევ უკვე მერე არის იყო იქნება
    წიგნი მეგობარი კარი სიყვარული მამა დედა ძმა და ჭამა სმა წერა მოსმენა საუბარი ძილი ღამე მზე საჭმელი ბედნიერი`),
  de: list(`der die und in den von zu das mit sich des auf für ist im dem nicht ein eine als auch
    es an werden aus er hat dass sie nach wird bei einer um am sind noch wie einem über einen
    so zum war haben nur oder aber vor zur bis mehr durch man sein wurde sei kann schon wenn ich
    du wir ihr mein dein unser gut neu groß klein alt lang hoch viel immer wieder hier dort heute
    jetzt dann sehr ganz Zeit Jahr Tag Mensch Leben Welt Haus Kind Frau Mann Hand Arbeit Stadt
    Land Weg Wasser Geld Schule Frage Ende machen gehen kommen sagen sehen geben wissen stehen
    finden bleiben liegen heißen denken nehmen tun dürfen sollen müssen können wollen`),
  el: list(`και το να η της ο σε που τα του με την για δεν από ένα είναι οι τον μια στο θα
    στην αλλά τι ως αυτό εγώ εσύ αυτός αυτή εμείς εσείς αυτοί μου σου μας πολύ καλά πάντα ποτέ
    τώρα εδώ εκεί πότε πού γιατί πώς χρόνος μέρα ζωή κόσμος σπίτι παιδί γυναίκα άντρας χέρι
    δουλειά πόλη χώρα δρόμος νερό χρήματα σχολείο ερώτηση τέλος άνθρωποι πράγμα μέρος θέση
    κάνω έχω μπορώ θέλω ξέρω λέω πάω βλέπω δίνω παίρνω πρέπει σκέφτομαι ζω μεγάλος μικρός νέος
    παλιός πρώτος τελευταίος ωραίος`),
  gu: list(`અને છે આ તે કે એક નથી હતો હતી હતા માં થી ને પર માટે હું તું તમે તેઓ અમે મારું તારું
    તેનું અમારું શું કોણ ક્યાં ક્યારે કેમ હવે અહીં ત્યાં હંમેશા ક્યારેય ખૂબ સારું મોટું નાનું નવું
    જૂનું પહેલું છેલ્લું સમય વર્ષ દિવસ જીવન દુનિયા ઘર બાળક સ્ત્રી માણસ હાથ કામ શહેર દેશ રસ્તો
    પાણી પૈસા શાળા પ્રશ્ન અંત લોકો વસ્તુ ભાગ જગ્યા કરવું હોવું શકવું જોઈએ જાણવું કહેવું જવું
    જોવું આપવું લેવું વિચારવું રહેવું સુંદર યુવાન બધું કંઈક ફરી`),
  he: list(`של את על לא זה הוא היא אני אתה אנחנו אתם הם עם כי מה גם כל או אם יש אין היה
    הייתה יהיה רק עוד כבר אבל כמו מי איפה מתי למה איך עכשיו כאן שם תמיד מאוד טוב גדול קטן
    חדש ישן ראשון אחרון זמן שנה יום חיים עולם בית ילד אישה איש יד עבודה עיר ארץ דרך מים
    כסף ספר שאלה סוף אנשים דבר חלק מקום לעשות להיות לרצות לדעת לומר ללכת לראות לתת לקחת
    צריך לחשוב לחיות יפה צעיר הרבה מעט אחרי לפני`),
  hi: list(`और के का की है में से को पर यह था थी थे हैं एक नहीं तो भी लिए कि जो कर हो गया
    गई मैं तुम आप वह हम वे मेरा तुम्हारा उसका हमारा क्या कौन कहाँ कब क्यों कैसे अब यहाँ वहाँ
    हमेशा कभी बहुत अच्छा बड़ा छोटा नया पुराना पहला आखिरी समय साल दिन जीवन दुनिया घर बच्चा
    औरत आदमी हाथ काम शहर देश रास्ता पानी पैसा स्कूल सवाल अंत लोग चीज़ हिस्सा जगह करना होना
    सकना चाहना जानना कहना जाना देखना देना लेना चाहिए सोचना रहना सुंदर जवान सब कुछ फिर`),
  hu: list(`a az és hogy nem is egy de meg van ez el már csak volt ki mint még kell vagy mi én
    te ő ti ők ezt azt itt ott most mindig soha nagyon jó nagy kicsi új régi első utolsó idő év
    nap élet világ ház gyerek nő férfi kéz munka város ország út víz pénz iskola kérdés vége
    ember dolog rész hely csinál lesz tud akar mond megy lát ad vesz áll gondol ismer él szép
    fiatal öreg sok kevés miért hol mikor hogyan amikor ami aki minden semmi`),
  is: list(`og að í á sem er það til ekki með um af var en hann hún ég við þú þeir þær þetta
    þessi hvað hver hvar hvenær nú hér þar alltaf aldrei mjög vel góður stór lítill nýr gamall
    fyrsti síðasti tími ár dagur líf heimur hús barn kona maður hönd vinna borg land vegur vatn
    peningar skóli spurning endir fólk hlutur hluti staður gera hafa geta vilja vita segja fara
    sjá gefa taka verða standa hugsa þekkja lifa fallegur ungur allir eitthvað enn þegar svo
    líka`),
  id: list(`yang dan di ini itu dengan untuk tidak dari dalam akan pada juga ke karena ada saya
    kamu anda dia kami kita mereka apa siapa mana kapan mengapa bagaimana sekarang sini sana
    selalu pernah sangat baik besar kecil baru lama pertama terakhir waktu tahun hari hidup
    dunia rumah anak perempuan laki tangan kerja kota negara jalan air uang sekolah pertanyaan
    akhir orang hal bagian tempat membuat menjadi bisa mau tahu berkata pergi melihat memberi
    mengambil harus berdiri berpikir kenal tinggal cantik muda semua sesuatu lagi sudah belum
    masih tetapi atau jika`),
  it: list(`di e il la che a per un in è non una sono le con si da del della i mi ma lo come ci
    al più se anche gli questo io tu lui lei noi voi loro mio tuo suo nostro bene molto tutto
    tutti ancora sempre già poi ora qui dove quando perché cosa chi quale tempo anno giorno vita
    mondo casa uomo donna bambino mano volta paese città lavoro acqua notte parte modo fare
    essere avere dire andare vedere sapere potere volere venire dare stare parlare pensare
    trovare sentire lasciare prendere guardare grande piccolo nuovo vecchio primo ultimo buono
    bello giovane altro stesso proprio solo`),
  ja: list(`私 あなた 彼 彼女 これ それ あれ ここ そこ どこ 何 誰 いつ なぜ どう 今 今日 明日
    昨日 時間 年 日 人 子供 女 男 手 仕事 町 国 道 水 お金 学校 質問 終わり 物 場所 家 世界
    生活 友達 先生 学生 日本 言葉 名前 電話 車 本 映画 音楽 食べる 飲む 見る 行く 来る する
    ある いる 言う 思う 知る 書く 読む 聞く 話す 待つ 持つ 始める 大きい 小さい 新しい 古い
    良い 悪い 高い 安い 美しい 若い とても 少し もっと いつも また まだ もう そして しかし
    でも から まで ありがとう はい いいえ 毎日 一緒`),
  kn: list(`ಮತ್ತು ಒಂದು ಈ ಆ ಎಂದು ಇಲ್ಲ ಇದೆ ಇತ್ತು ನಾನು ನೀನು ನೀವು ಅವನು ಅವಳು ಅವರು ನಾವು ನನ್ನ
    ನಿನ್ನ ಅವನ ನಮ್ಮ ಏನು ಯಾರು ಎಲ್ಲಿ ಯಾವಾಗ ಏಕೆ ಹೇಗೆ ಈಗ ಇಲ್ಲಿ ಅಲ್ಲಿ ಯಾವಾಗಲೂ ತುಂಬಾ ಒಳ್ಳೆಯ
    ದೊಡ್ಡ ಚಿಕ್ಕ ಹೊಸ ಹಳೆಯ ಮೊದಲ ಕೊನೆಯ ಸಮಯ ವರ್ಷ ದಿನ ಜೀವನ ಪ್ರಪಂಚ ಮನೆ ಮಗು ಕೈ ಕೆಲಸ ನಗರ ದೇಶ
    ದಾರಿ ನೀರು ಹಣ ಶಾಲೆ ಪ್ರಶ್ನೆ ಕೊನೆ ಜನರು ವಿಷಯ ಭಾಗ ಸ್ಥಳ ಮಾಡು ಇರು ಬೇಕು ಗೊತ್ತು ಹೇಳು ಹೋಗು
    ನೋಡು ಕೊಡು ಯೋಚಿಸು ಸುಂದರ ಎಲ್ಲಾ ಮತ್ತೆ
    ಪುಸ್ತಕ ಸ್ನೇಹಿತ ಬಾಗಿಲು ಪ್ರೀತಿ ತಂದೆ ತಾಯಿ ಅಣ್ಣ ತಂಗಿ ತಿನ್ನು ಕುಡಿ ಓದು ಬರೆ ಕೇಳು ಮಾತು ನಿದ್ರೆ ರಾತ್ರಿ ಸೂರ್ಯ ಊಟ`),
  kk: list(`және бір бұл да де үшін мен не өте ол бірақ сияқты тағы бар болып ең кейін дейін әр
    нәрсе сен біз сіз олар менің сенің оның біздің уақыт жыл күн өмір әлем үй бала әйел адам қол
    жұмыс қала ел жол су ақша мектеп сұрақ соңы орын бөлік жасау болу келу бару көру беру алу
    білу айту қарау ойлау табу жақсы үлкен кіші жаңа ескі бірінші әдемі жас әрқашан ешқашан
    қазір мұнда онда неге қалай қайда емес иә жоқ`),
  ko: list(`그 이 저 것 수 나 너 우리 그들 당신 사람 시간 년 일 날 생활 세계 집 아이 여자 남자
    손 도시 나라 길 물 돈 학교 질문 끝 사람들 물건 부분 장소 하다 되다 있다 없다 가다 오다
    보다 주다 받다 알다 모르다 말하다 생각하다 살다 먹다 마시다 읽다 쓰다 듣다 좋다 나쁘다
    크다 작다 새로운 첫 마지막 아름다운 젊은 모든 무엇 누구 어디 언제 왜 어떻게 지금 여기
    거기 항상 매우 아주 조금 많이 다시 이미 아직 그리고 하지만 그래서 또는 만약 친구 선생님
    학생 한국 말 이름 전화 자동차 책 영화 음악 오늘 내일 어제`),
  lv: list(`un ir ar ka uz no par kas bet to tas tā vai arī ja nav kā viņš viņa mēs jūs viņi
    es tu mans tavs savs šis šī kur kad kāpēc tagad šeit tur vienmēr nekad ļoti labi labs liels
    mazs jauns vecs pirmais pēdējais laiks gads diena dzīve pasaule māja bērns sieviete vīrietis
    roka darbs pilsēta valsts ceļš ūdens nauda skola jautājums beigas cilvēki lieta daļa vieta
    darīt būt varēt gribēt zināt teikt iet redzēt dot ņemt vajadzēt stāvēt domāt pazīt dzīvot
    skaists visi kaut vēl jau tad`),
  lt: list(`ir yra kad į su ne iš o tai bet kaip jo jos jų jau tik per gali būti buvo bus tas
    ta tie kuris kuri kai kur kodėl labai taip pat dar dabar čia ten visada niekada gerai geras
    didelis mažas naujas senas pirmas paskutinis laikas metai diena gyvenimas pasaulis namas
    vaikas moteris vyras ranka darbas miestas šalis kelias vanduo pinigai mokykla klausimas
    pabaiga žmonės dalykas dalis vieta daryti turėti galėti norėti žinoti sakyti eiti matyti
    duoti imti reikėti stovėti galvoti pažinti gyventi aš tu jis ji mes jūs jie mano`),
  mk: list(`и на да се во не со за е од дека тоа тој таа ние вие тие јас ти по како но ќе го
    ли оваа овој кои кога каде зошто многу исто уште сега тука таму секогаш никогаш добро добар
    голем мал нов стар прв последен време година ден живот свет куќа дете жена маж рака работа
    град земја пат вода пари училиште прашање крај луѓе нешто дел место прави има може сака
    знае каже оди гледа дава зема треба стои мисли живее беше бил била`),
  ms: list(`yang dan di ini itu dengan untuk tidak dari dalam akan pada juga ke kerana ada saya
    awak anda dia kami kita mereka apa siapa mana bila mengapa bagaimana sekarang sini sana
    sentiasa pernah sangat baik besar kecil baru lama pertama terakhir masa tahun hari hidup
    dunia rumah anak perempuan lelaki tangan kerja bandar negara jalan air wang sekolah soalan
    akhir orang perkara bahagian tempat membuat menjadi boleh mahu tahu berkata pergi melihat
    memberi mengambil mesti berdiri berfikir kenal tinggal cantik muda semua sesuatu lagi sudah
    belum masih tetapi atau jika`),
  ml: list(`ഒരു ഈ ആ എന്ന് ഇല്ല ഉണ്ട് ആയിരുന്നു ഞാൻ നീ നിങ്ങൾ അവൻ അവൾ അവർ ഞങ്ങൾ നമ്മൾ എന്റെ
    നിന്റെ അവന്റെ നമ്മുടെ എന്ത് ആര് എവിടെ എപ്പോൾ എന്തുകൊണ്ട് എങ്ങനെ ഇപ്പോൾ ഇവിടെ അവിടെ
    എപ്പോഴും വളരെ നല്ല വലിയ ചെറിയ പുതിയ പഴയ ആദ്യ അവസാന സമയം വർഷം ദിവസം ജീവിതം ലോകം വീട്
    കുട്ടി സ്ത്രീ പുരുഷൻ കൈ ജോലി നഗരം രാജ്യം വഴി വെള്ളം പണം സ്കൂൾ ചോദ്യം അവസാനം ആളുകൾ
    കാര്യം ഭാഗം സ്ഥലം ചെയ്യുക ആകുക കഴിയും വേണം അറിയാം പറയുക പോകുക കാണുക കൊടുക്കുക
    എടുക്കുക ചിന്തിക്കുക എല്ലാം വീണ്ടും പിന്നെ
    പുസ്തകം സുഹൃത്ത് വാതിൽ സ്നേഹം അച്ഛൻ അമ്മ ചേട്ടൻ അനിയത്തി കഴിക്കുക കുടിക്കുക വായിക്കുക എഴുതുക കേൾക്കുക സംസാരിക്കുക ഉറക്കം രാത്രി സൂര്യൻ ഭക്ഷണം`),
  mr: list(`आणि आहे हे ते की या व एक नाही होते त्या मी तू तुम्ही तो ती आम्ही माझा तुझा त्याचा
    आमचा काय कोण कुठे केव्हा का कसे आता इथे तिथे नेहमी कधी खूप चांगला मोठा लहान नवीन जुना
    पहिला शेवटचा वेळ वर्ष दिवस जीवन जग घर मूल स्त्री माणूस हात काम शहर देश रस्ता पाणी पैसा
    शाळा प्रश्न शेवट लोक गोष्ट भाग जागा करणे असणे शकणे पाहिजे जाणणे म्हणणे जाणे पाहणे देणे
    घेणे विचार राहणे सुंदर तरुण सर्व काही पुन्हा होता होती`),
  ne: list(`र छ यो त्यो कि एक छैन थियो थिए मा बाट लाई को का की म तिमी तपाईं ऊ उनी हामी उनीहरू
    मेरो तिम्रो उसको हाम्रो के कहाँ कहिले किन कसरी अहिले यहाँ त्यहाँ सधैं कहिल्यै धेरै राम्रो
    ठूलो सानो नयाँ पुरानो पहिलो अन्तिम समय वर्ष दिन जीवन संसार घर बच्चा महिला मान्छे हात
    काम शहर देश बाटो पानी पैसा विद्यालय प्रश्न अन्त मानिस कुरा भाग ठाउँ गर्नु हुनु सक्नु
    चाहनु जान्नु भन्नु जानु हेर्नु दिनु लिनु पर्छ सोच्नु बस्नु सुन्दर युवा सबै केही फेरि`),
  no: list(`og i det på som er en til å av for med han at har ikke den de om var jeg seg fra men
    vi så kan et når år hun sier også etter eller nå sin der ved mot skal skulle kommer ut får
    finnes være bli bare mye hadde to vil alle andre enn dag tid liv verden hus barn kvinne
    mann hånd arbeid by land vei vann penger skole spørsmål slutt mennesker ting del plass gjøre
    ha kunne ville vite si gå se gi ta må stå tenke kjenne leve god stor liten ny gammel første
    siste alltid aldri her`),
  ps: list(`او په د چې دا هغه یو له سره ته کې نه هم دي دی وو شو زه موږ تاسو دوی زما ستا
    زموږ څه څوک چیرته کله ولې څنګه اوس دلته هلته تل هیڅکله ډېر ښه لوی کوچنی نوی زوړ لومړی
    وروستی وخت کال ورځ ژوند نړۍ کور ماشوم ښځه سړی لاس کار ښار هېواد لار اوبه پیسې ښوونځی
    پوښتنه پای خلک شی برخه ځای کول غواړي پوهېږي وايي ځي ګوري ورکوي اخلي باید فکر ښکلی ځوان
    ټول لا وروسته`),
  fa: list(`و در به از که این را با است برای آن یک خود تا کرد بر هم نیز شده شد می من تو او ما
    شما آنها چه کی کجا چرا چطور حالا اینجا آنجا همیشه هرگز خیلی خوب بزرگ کوچک نو کهنه اول
    آخر زمان سال روز زندگی جهان خانه بچه زن مرد دست کار شهر کشور راه آب پول مدرسه سوال پایان
    مردم چیز بخش جا کردن بودن توانستن خواستن دانستن گفتن رفتن دیدن دادن گرفتن باید فکر زیبا
    جوان همه هنوز دیگر`),
  pl: list(`i w nie na się z do to że jest a o jak ale po co tak za od jego jej ich go już
    tylko przez może być był była było są będzie ten ta te tego tej tym który która które kiedy
    gdzie dlaczego bardzo więc też jeszcze teraz tu tam zawsze nigdy dobrze dobry duży mały
    nowy stary pierwszy ostatni czas rok dzień życie świat dom dziecko kobieta mężczyzna ręka
    praca miasto kraj droga woda pieniądze szkoła pytanie koniec ludzie rzecz sprawa część
    miejsce robić mieć móc chcieć wiedzieć mówić iść widzieć dać wziąć musieć stać myśleć znać
    żyć`),
  pt: list(`de a o que e do da em um para é com não uma os no se na por mais as dos como mas foi
    ao ele das tem à seu sua ou ser quando muito há nos já está eu também só pelo pela até isso
    ela entre era depois sem mesmo aos ter seus quem nas me esse eles estão você tinha foram
    essa nem suas meu minha numa elas havia seja qual será nós tenho lhe deles este tempo ano
    dia vida casa mundo homem mulher coisa vez país cidade trabalho água parte forma lugar fazer
    dizer poder ir ver dar saber querer ficar passar dever`),
  pa: list(`ਅਤੇ ਦੇ ਦਾ ਦੀ ਹੈ ਵਿੱਚ ਤੋਂ ਨੂੰ ਤੇ ਇਹ ਸੀ ਸਨ ਹਨ ਇੱਕ ਨਹੀਂ ਤਾਂ ਵੀ ਲਈ ਕਿ ਜੋ ਕਰ ਹੋ ਗਿਆ
    ਮੈਂ ਤੁਸੀਂ ਉਹ ਅਸੀਂ ਮੇਰਾ ਤੁਹਾਡਾ ਉਸਦਾ ਸਾਡਾ ਕੀ ਕੌਣ ਕਿੱਥੇ ਕਦੋਂ ਕਿਉਂ ਕਿਵੇਂ ਹੁਣ ਇੱਥੇ ਉੱਥੇ ਹਮੇਸ਼ਾ ਕਦੇ
    ਬਹੁਤ ਚੰਗਾ ਵੱਡਾ ਛੋਟਾ ਨਵਾਂ ਪੁਰਾਣਾ ਪਹਿਲਾ ਆਖਰੀ ਸਮਾਂ ਸਾਲ ਦਿਨ ਜੀਵਨ ਦੁਨੀਆ ਘਰ ਬੱਚਾ ਔਰਤ ਆਦਮੀ
    ਹੱਥ ਕੰਮ ਸ਼ਹਿਰ ਦੇਸ਼ ਰਸਤਾ ਪਾਣੀ ਪੈਸਾ ਸਕੂਲ ਸਵਾਲ ਲੋਕ ਚੀਜ਼ ਹਿੱਸਾ ਕਰਨਾ ਹੋਣਾ ਜਾਣਨਾ ਕਹਿਣਾ ਜਾਣਾ
    ਦੇਖਣਾ ਦੇਣਾ ਲੈਣਾ ਸੋਚਣਾ ਰਹਿਣਾ ਸੋਹਣਾ ਸਭ ਕੁਝ ਫਿਰ`),
  ro: list(`și în de la a cu pe nu că se un o este din ce mai care să au fost pentru sunt ca dar
    sau el ea noi voi ei ele eu tu meu tău său nostru acest această acum aici acolo când unde
    cum foarte bine tot toate toți încă deja mereu niciodată timp an zi viață lume casă copil
    femeie bărbat mână muncă oraș țară drum apă bani școală întrebare sfârșit om lucru parte loc
    face avea putea vrea ști spune merge vedea da lua trebui sta gândi cunoaște trăi mare mic
    nou vechi primul ultimul bun frumos tânăr`),
  ru: list(`и в не на я что он с это как а то все она так его но да ты к у же вы за бы по только
    ее мне было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть
    был него до вас опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней
    для мы тебя их чем была сам без будто чего раз тоже себе под будет время год день жизнь мир
    дом человек рука работа город страна дорога вода деньги школа вопрос конец дело слово место
    сделать говорить знать хотеть видеть идти думать`),
  sr: list(`и је у да се на за су од с не а о што то као из али би сам само или који која које
    кад где како зашто врло још већ сада овде тамо увек никад добро добар велики мали нов стар
    први последњи време година дан живот свет кућа дете жена муж рука посао град земља пут вода
    новац школа питање крај људи ствар део место радити имати моћи хтети знати рећи ићи видети
    дати узети морати стајати мислити живети бити био била било ја ти он она ми ви они мој`),
  sk: list(`a je v sa na to že s z do o ako ale za by k po čo tak jeho jej ich už len pre ktorý
    ktorá ktoré keď kde prečo veľmi tiež ešte teraz tu tam vždy nikdy dobre dobrý veľký malý
    nový starý prvý posledný čas rok deň život svet dom dieťa žena muž ruka práca mesto krajina
    cesta voda peniaze škola otázka koniec ľudia vec časť miesto robiť mať môcť chcieť vedieť
    hovoriť ísť vidieť dať vziať musieť stáť myslieť poznať žiť byť bol bola bolo sú bude ten tá
    tie`),
  sl: list(`in je v na da se za z ne so pa s to bi ki ali po kot tudi še že kaj kako kje kdaj
    zakaj zelo samo lahko bil bila bilo bo biti imeti iti priti reči videti dati vzeti morati
    vedeti hoteti delati živeti misliti jaz ti on ona mi vi oni moj tvoj njegov njen naš vaš čas
    leto dan življenje svet hiša otrok žena mož roka delo mesto država pot voda denar šola
    vprašanje konec ljudje stvar del dober velik majhen nov star prvi zadnji vedno nikoli zdaj
    tukaj tam`),
  es: list(`de la que el en y a los se del las un por con no una su para es al lo como más pero
    sus le ya o este sí porque esta entre cuando muy sin sobre también me hasta hay donde quien
    desde todo nos durante todos uno les ni contra otros ese eso ante ellos esto antes algunos
    qué unos yo otro otras otra él tanto esa estos mucho quienes nada muchos cual poco ella
    estar estas algo nosotros mi mis tú te tu tiempo año día vez casa vida mundo trabajo parte
    gente cosa forma país hombre mujer agua ciudad lugar momento hacer tener decir poder ir ver
    dar saber querer llegar pasar deber poner parecer quedar creer hablar llevar dejar seguir
    encontrar llamar venir pensar salir volver tomar conocer vivir sentir`),
  sw: list(`na ya wa kwa ni la katika za kuwa hii hiyo huo yeye mimi wewe sisi ninyi wao wangu
    wako wake wetu nini nani wapi lini vipi sasa hapa pale kila wakati sana nzuri kubwa ndogo
    mpya zamani kwanza mwisho mwaka siku maisha dunia nyumba mtoto mwanamke mwanaume mkono kazi
    mji nchi njia maji pesa shule swali watu kitu sehemu mahali fanya weza taka jua sema enda
    ona pa chukua lazima simama fikiri ishi zuri kijana wote tena bado lakini au kama pia tu`),
  sv: list(`och i att det som en på är av för med till den har de inte om ett han men var jag
    sig från vi så kan man när år säger hon under också efter eller nu sin där vid mot ska
    skulle kommer ut får finns vara bli bara mycket hade två vill alla andra än dag tid liv
    värld hus barn kvinna hand arbete stad land väg vatten pengar skola fråga slut människor sak
    del plats göra ha kunna vilja veta säga gå se ge ta måste stå tänka känna leva bra stor
    liten ny gammal första sista alltid aldrig här`),
  ta: list(`மற்றும் ஒரு இந்த அந்த என்று இல்லை இருந்தது உள்ளது நான் நீ நீங்கள் அவன் அவள் அவர்
    நாம் நாங்கள் அவர்கள் என் உன் நம் என்ன யார் எங்கே எப்போது ஏன் எப்படி இப்போது இங்கே அங்கே
    எப்போதும் மிகவும் நல்ல பெரிய சிறிய புதிய பழைய முதல் கடைசி நேரம் ஆண்டு நாள் வாழ்க்கை உலகம்
    வீடு குழந்தை பெண் ஆண் கை வேலை நகரம் நாடு வழி தண்ணீர் பணம் பள்ளி கேள்வி முடிவு மக்கள்
    பொருள் பகுதி இடம் செய் இரு முடியும் வேண்டும் தெரியும் சொல் போ பார் கொடு எடு நினை வாழ்
    அழகான இளம் எல்லாம் ஏதோ மீண்டும்
    புத்தகம் நண்பன் கதவு அன்பு அப்பா அம்மா அண்ணன் தங்கை சாப்பிடு குடி படி எழுது கேள் பேசு தூக்கம் இரவு சூரியன் உணவு`),
  te: list(`మరియు ఒక ఈ ఆ అని లేదు ఉంది ఉన్నాయి నేను నువ్వు మీరు అతను ఆమె మేము మనం వారు నా నీ
    అతని మా ఏమి ఎవరు ఎక్కడ ఎప్పుడు ఎందుకు ఎలా ఇప్పుడు ఇక్కడ అక్కడ ఎల్లప్పుడూ చాలా మంచి పెద్ద
    చిన్న కొత్త పాత మొదటి చివరి సమయం సంవత్సరం రోజు జీవితం ప్రపంచం ఇల్లు పిల్ల స్త్రీ మనిషి చేయి
    పని నగరం దేశం దారి నీరు డబ్బు బడి ప్రశ్న ముగింపు ప్రజలు విషయం భాగం స్థలం చేయు ఉండు కావాలి
    తెలుసు చెప్పు వెళ్ళు చూడు ఇవ్వు తీసుకో ఆలోచించు అందమైన యువ అన్నీ ఏదో మళ్ళీ
    పుస్తకం స్నేహితుడు తలుపు ప్రేమ నాన్న అమ్మ అన్న చెల్లి తిను తాగు చదువు రాయి విను మాట్లాడు నిద్ర రాత్రి సూర్యుడు భోజనం`),
  th: list(`และ ที่ ของ ใน เป็น มี ไม่ ได้ ให้ ว่า จะ การ กับ นี้ ไป มา คน ผม ฉัน คุณ เขา เรา
    พวกเขา อะไร ใคร ที่ไหน เมื่อไร ทำไม อย่างไร ตอนนี้ ที่นี่ ที่นั่น เสมอ มาก ดี ใหญ่ เล็ก ใหม่
    เก่า แรก สุดท้าย เวลา ปี วัน ชีวิต โลก บ้าน เด็ก ผู้หญิง ผู้ชาย มือ งาน เมือง ประเทศ ถนน
    น้ำ เงิน โรงเรียน คำถาม สิ่ง ส่วน ทำ อยู่ สามารถ อยาก รู้ พูด เห็น เอา ต้อง ยืน คิด รู้จัก
    สวย ทั้งหมด อีก แล้ว แต่ หรือ ถ้า`),
  tr: list(`bir ve bu da de için ile ne çok o ama gibi daha var olarak en sonra kadar her şey
    ben sen biz siz onlar benim senin onun bizim zaman yıl gün hayat dünya ev çocuk kadın adam
    el iş şehir ülke yol su para okul soru son insan yer parça yapmak olmak gelmek gitmek görmek
    vermek almak bilmek demek istemek bakmak düşünmek yaşamak bulmak iyi büyük küçük yeni eski
    ilk güzel genç hep hiç şimdi burada orada neden nasıl nerede değil evet hayır bile ise mi
    kendi diğer başka`),
  uk: list(`і в не на що я він з це як а то все вона так його але ти до у вже ви за б по тільки
    її мені було ось від мене ще ні о із йому тепер коли навіть якщо або бути був вас там потім
    себе нічого їй може вони тут де є треба для ми тебе їх ніж була сам без час рік день життя
    світ дім людина рука робота місто країна дорога вода гроші школа питання кінець справа
    слово місце зробити говорити знати хотіти бачити йти думати добре великий малий новий
    старий`),
  vi: list(`và của là có không một những được trong cho người với này các đã để khi tôi bạn anh
    chị em nó chúng ta họ gì ai đâu bao giờ tại sao thế nào bây đây đó luôn rất tốt lớn nhỏ mới
    cũ đầu tiên cuối cùng thời gian năm ngày cuộc sống giới nhà con phụ nữ đàn ông tay công
    việc thành phố đất nước đường tiền trường câu hỏi kết thúc phần nơi làm thể muốn biết nói đi
    thấy lấy phải đứng nghĩ đẹp trẻ tất cả lại sẽ đang nhưng hoặc nếu`),
};
