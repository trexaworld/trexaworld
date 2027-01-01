/**
 * Swearing in many languages, by how freely it may be matched. Only words that
 * mean nothing else go in ANYWHERE. A collision with an ordinary word or a first
 * name (Amina, Randi, Lund, Spanish "bobo") is a reason to leave a word out.
 * Moderation does the rest.
 */
const split = (list: string) => list.trim().split(/\s+/);

/** Also inside longer words. */
export const ANYWHERE = split(`
  fuck fcuk phuck fck fvck fvkc cvnt motherfuck bullshit asshole arsehole bitch biatch cunt pussy
  whore wanker bollock blowjob cumshot dickhead cocksuck jackass dumbass douchebag
  nigger nigga niqqer niqqa nlgger nlgga faggot
  orospu siktir sikerim sikeyim sikecem sikicem sikiyim sikiş yarrak yarrağ yarağ yarak
  amcık amcığ pezevenk götveren kahpe yavşak dalyarak aminakoy amınakoy amınako
  aminako ananısik ananisik taşşak
  mierda pendejo gilipolla hijoputa hijodeputa maricon chingar chingad conchetumadre
  conchatumadre malparid mamaguevo mamahuevo
  caralho buceta boceta arrombad punheta piroca fodase filhodaputa
  connard connasse encule enculé salope filsdepute niquetamere
  arschloch hurensohn wichser fotze schlampe scheiss scheiß missgeburt
  cazzo vaffanculo stronz puttana coglion minchia
  klootzak godverdomme kutwijf hoerenjong
  kurwa kurwy pierdol skurwysyn wypierdala spierdala
  zmrd hovno jebote jebemti kurcina
  bazdmeg baszd faszom
  fututi
  vittu perkele knulla kuksug
  qifsha pidhi
  bangsat kontol memek ngentot jancok bajingan pukimak
  putangina tangina tarantado pakyu punyeta
  madarchod maderchod behenchod bhenchod bahenchod chutiya chutiye bhosdi
  thevidiya thevdiya lanjakodaka
  blyat blyad pizdec pizdets pidaras dolboeb dolbaeb
  kosomak kosomk kusomak sharmout sharmut charmout koskesh
  пизд блять блядь блядс долбоеб долбаеб залуп хуйло пидорас пидарас
  γαμησ γαμημ πουταν καριολ αρχιδ μαλακισ
  كسمك كسامك كسختك شرموط متناك منيوك مادرجنده کسکش کسخل
  זונה שרמוטה כוסאמק כוסעמק תזדיין
  मादरचोद बहनचोद भेनचोद चूतिय भोसड़ी भोसडी गांडू লৌড়া মাদারচোদ খানকি চুতমারান
  傻逼 傻屄 煞笔 操你 草你妈 草泥马 肏 你妈逼 你媽逼 鸡巴 雞巴 婊子 他妈的 他媽的 你妈的 幹你娘 干你娘 屌你 狗娘养
  おまんこ まんこ マンコ ちんこ チンコ ちんぽ チンポ ヤリマン 死ね
  씨발 시발 씨팔 개새끼 병신 좆 지랄 창녀 엠창 니애미 씹새 씹년 썅 ㅅㅂ ㅂㅅ
  ควย เย็ด ไอ้สัตว์ ไอสัส เหี้ย ส้นตีน อีดอก
  მოგიტყან დედამოვტყ მუტელ քունեմ
`);

/** Words that start with one of these. */
export const STARTS = split(`
  sikti siker sikic sikim sikik sikey sikec sikme götün götü gotun gotune gotunu gotver
  gotlek götlek piçl piçi ibne taşak gavat amcik
  cabron chinga fudid
  niquer
  ficken ficker fickt gefickt
  chuj jebac jeban jebie zajebis
  jebem jebi
  futut
  lavde bhadw chodu jhaat
  pidor zalupa naxuy nahuy pohuy poxuy
  хуй хуе хуя хуё еба ебу ебл еби ебё ёб заеб наеб выеб проеб объеб отъеб съеб
  уебан уебок уебищ уебат мудак мудил пидор пидар гандон гондон шлюх жоп говн сучк
  підор підар йоб курв јеб пичк пичет
  πουστ μαλακ γαμω
`);

/** Only as a whole word, a plural "s" and trailing digits aside. */
export const WHOLE = split(`
  shit shits shitty dick dicks cock cocks cum tits twat prick slut wank bastard milf
  amk amq amq aq sik kaltak sürtük puşt oğraş gavat yarram kodumun peyser qehbe
  dalyarrak
  culero culeros foder puta puto putas putos joder zorra verga hdp ctm
  merda porra foda fuder viado cuzao fdp vsf vtnc cacete
  merde putain pute putes salaud ntm fdp
  hure nutte fick
  bastardo figa
  hoer neuken
  huj kutas cipa jebany jebane
  kokot curak kurac pizda kurva
  fasz geci segg picsa buzi szar
  muie pula
  paska huora saatana faen
  bythqir qij
  goblok tolol anjing puki kimak lancau
  gago ulol pokpok kantot
  gaand chut chod lodu gandu randwa harami
  cyka blya xuy mudak gandon yobana
  zebi zamel nikmok 9a7ba kahba
  сука суки бля сучара курва манда педик педики хуи путка курац говно еблан
  μουνι σκατα μαλακα μαλακας πουστη πουτσα
  malaka malakas gamoto poutana mouni pousti
  كس طيز زب زبي عرص خول قحبة قحبه نيك منيك کیر کیری کص جنده کونی کون الشرموطة القحبة
  रंडी चूत लौड़ा लौडा
  ყლე բոզ
`);

/** These need their accents: without them they are ordinary words. */
export const EXACT = split(`
  piç göt oç bok amına amını coño cabrón pulă căcat píča piča pička jävla jävlar fitta
  địt đụ lồn cặc đéo đĩ enculé quzê
`);

/** The same, and with any ending. */
export const EXACT_STARTS = ["piç"] as const;

/** Several words that are only rude together. */
export const PHRASES = [
  "orospu cocugu", "amina koy*", "amina kod*", "amina sok*", "anani sik*", "ananin ami",
  "ananizi sik*", "gotune koy*", "gotune sok*", "veledi zina",
  "hijo de puta", "hijos de puta", "concha de tu madre", "concha tu madre", "puta madre",
  "filho da puta", "filha da puta", "vai se foder", "vai tomar no cu",
  "fils de pute", "nique ta mere", "ta mere la pute", "ferme ta gueule",
  "fick dich", "porco dio", "figlio di puttana", "va fan culo",
  "kurwa mac", "pusi kurac", "jebem ti", "te qifsha", "sugi pula", "futu ti",
  "kos omak", "kos ommak", "kuss ummak", "kos nanat", "kir to",
  "suka blyat", "yob tvoyu mat", "idi nahui", "poshel nahui",
  "كس امك", "كس اختك", "ابن الكلب", "ابن القحبه", "ابن الشرموطه", "کس ننت", "کس کش", "کس خل", "مادر جنده",
  "בן זונה", "כוס אמק", "בת זונה", "твою мать", "иди нахуи",
];

/** Fine to say, but not to be called. */
export const NAME_WORDS = split(`
  siken sikem sex sexy seks anal boob boobs nude nudes rape rapist nazi fag pedo hentai dildo
  penis vagina porn porno horny nmd nmsl cnm wdnmd
`);
export const NAME_ANYWHERE = split(`
  pornhub porno porn hentai xnxx xvideos dildo penis vagina hitler
  艹 脑残 腦殘 尼玛 尼瑪 白左 ақымақ puxxy pussi
`);

/** Ordinary words and places that contain, or start like, one of the above. */
export const FINE = split(`
  scunthorpe snigger sniggers sniggering niggardly sikkim penistone penistan
  peniston pornic dicken medick jebediah chingachgook パチンコ ロマンコメディ 시발점 시발역 jebidiah
  götürü götür götürdü götürüyor götürmek götürür götüren
`);

/**
 * Ordinary words that only look rude once their accents are gone: Turkish
 * "boring", "pass" and "tightened", Hungarian "managed to", Romanian "foot",
 * Vietnamese "a little", Bhutan in Greek, and Persian "someone", which is a
 * swear word with the Arabic k. Compared as they are written.
 */
export const FINE_AS_WRITTEN =
  /^(?:sık(?:$|ı$|ıc|ıl|ın|ış|ıs|tı(?!r)|ma|ça)|geçi[cglmnrştyz]|siker(?:ü|es|tel)|picio(?:r|are)|tádzsik|μπουτ|μπούτ|chút$|کسی?$)/u;

/**
 * Hate and threats: a message with one of these is refused, not starred out.
 * Whole words and phrases only. Left out on purpose: French "retard" (a delay),
 * Spanish "pedo" (a fart) and German "heil" (unharmed) on their own.
 */
export const HATE_WORDS = split(`
  nigger nigga faggot fag kike spic chink gook wetback tranny retarded raghead towelhead
  coon dyke paki kys rape rapist nazi hitler pedophile paedophile pedofil pedophil
  jeets kanake kanaken neger untermensch judensau
  sudaca bougnoule bougnoul youpin negre
  жид жиды жидов ниггер чурка чурки хохлы москали убейся
`);
/** Scripts without spaces, so anywhere in the text. */
export const HATE_ANYWHERE = split(`
  pajeet poojeet cryjeet currymuncher streetshitter chingchong sandmonkey mudslime turkroach
  racemix whitepower whitepride whitegenocide siegheil heilhitler gasthejew killalljew
  支那 黑鬼 去自杀 去自殺 自杀吧 自殺吧
  自殺しろ 死ね チョン公 シナ人
  자살해 짱깨 쪽바리 깜둥이
`);
/** A star at the end leaves the last word open. */
export const HATE_PHRASES = [
  "kill yourself", "kill urself", "kill ur self", "hang yourself", "gas the", "race mixing", "white power", "white pride", "white genocide", "kill all jew*", "heil hitler",
  "sieg heil", "you retard", "ur a retard", "are a retard", "such a retard", "fucking retard",
  "bring dich um", "hang dich auf", "erhang dich", "juden vergas*",
  "hunde fick*", "hundefick*", "ziegenfick*", "ziegen fick*", "scheiss turken", "scheiss auslander", "scheiss juden", "drecks turken",
  "suicidate", "matate", "pegate un tiro", "negro de mierda", "puto negro", "puto judio",
  "se mate logo", "vai se matar", "seu macaco", "preto imundo",
  "suicide toi", "tue toi", "pends toi", "sale arabe", "sale juif", "sale noir",
  "убей себя", "убей себе", "повесься",
  "kendini oldur*", "kendini as", "intihar et",
  // Wishing people dead. "Destroy them" and "nuke them" are only the game.
  "geberin", "gebersin*", "geberesice*", "kokunuz kurusun", "soykirim yapilmali",
  "verreckt", "verrecke", "sollen sterben", "sollen alle sterben",
  "ojala se mueran", "ojala te mueras", "muerte a los", "tomara que morram", "espero que morram", "morte aos",
  "mort aux", "crevez tous", "qu ils crevent",
  "сдохни", "сдохните", "чтоб вы сдохли", "чтоб ты сдох", "смерть хохлам", "смерть москалям",
];
