import { useState, useEffect, useRef, useCallback } from "react";
import osakaImg from "@/assets/osaka.png";

const publicAsset = (path: string) =>
  `${import.meta.env.BASE_URL}${path.replace(/^\/+/, "")}`;

// ── Constants ──────────────────────────────────────────────────
const GRAVITY = 0.45, BOUNCE = 0.48, FRICTION = 0.88, AIR_DRAG = 0.995;
const PET_SIZE = 100, PET_HALF = PET_SIZE / 2;
const HOLD_FREE_MS = 5000, CHARGE_MS = 3000;
const DIZZY_COUNT = 3, DIZZY_MS = 8000;
const DEATH_MS = 15000, MAX_STAT = 100;
const HUNGER_DRAIN = 0.5, THIRST_DRAIN = 0.75, EMOTION_DRAIN = 0.4;
const PET_CLICKS_NEEDED = 5;
const GAME_START_MINUTE = 480; // 8:00 AM
const LUNCH_START = 720, LUNCH_END = 750; // 12:00–12:30

type Location = "home" | "hallway" | "classroom" | "cafeteria" | "street";
const getLocation = (min: number): Location => {
  if (min >= 445 && min < 450)  return "hallway";
  if (min >= 450 && min < 720)  return "classroom";
  if (min >= 720 && min < 750)  return "cafeteria";
  if (min >= 750 && min < 900)  return "classroom";
  if (min >= 900 && min < 910)  return "hallway";
  if (min >= 910 && min < 1020) return "street";
  return "home";
};
const LOCATION_LABEL: Record<Location, string> = { home: "Home", hallway: "Hallway", classroom: "Classroom", cafeteria: "Cafeteria", street: "Outside" };
const LOCATION_EMOJI: Record<Location, string> = { home: "🏠", hallway: "🚪", classroom: "🏫", cafeteria: "🍽️", street: "🌆" };

// ── Gameshow ──────────────────────────────────────────────────
const TOUHOU_BLANKS = [
  { prompt: "Embodiment of Scarlet ____", answer: "devil" },
  { prompt: "Perfect Cherry ____",        answer: "blossom" },
  { prompt: "Imperishable ____",          answer: "night" },
  { prompt: "Phantasmagoria of Flower ____", answer: "view" },
  { prompt: "Mountain of ____",           answer: "faith" },
];
type GameshowQuestion = { kind: "pi" | "name" | "touhou"; prompt: string; answer: string; hint: string };
const buildGameshowQuestion = (): GameshowQuestion => {
  const r = Math.floor(Math.random() * 3);
  if (r === 0) return { kind: "pi",   prompt: "Name 10 digits of pi:",  answer: "3141592653", hint: "(digits only)" };
  if (r === 1) return { kind: "name", prompt: "My name is ____",         answer: "anderdingus", hint: "(one word)" };
  const t = TOUHOU_BLANKS[Math.floor(Math.random() * TOUHOU_BLANKS.length)];
  return { kind: "touhou", prompt: `Touhou ${t.prompt}`, answer: t.answer, hint: "(one word, fill in the blank)" };
};
const GAMESHOW_TIME_MS = 3000;
const DEATH_SONG_MS = 285000; // 4:45
const BEER_MS = 30000;
const STUDY_REWARD = 3;
const FLOATER_CHANCE = 1 / 200, FLOATER_MS = 12000;
const SLEEP_CHANCE = 1 / 300;
const MIN_FLING_POWER_TO_WAKE = 0.7;
const BALL_R = 18;

// ── Store ──────────────────────────────────────────────────────
const STORE = [
  { id: "riceball", name: "Rice Ball",  emoji: "🍙", type: "food"  as const, effect: 35, price: 25 },
  { id: "onigiri",  name: "Onigiri",    emoji: "🍱", type: "food"  as const, effect: 28, price: 22 },
  { id: "takoyaki", name: "Takoyaki",   emoji: "🐙", type: "food"  as const, effect: 50, price: 40 },
  { id: "water",    name: "Water",      emoji: "💧", type: "drink" as const, effect: 35, price: 20 },
  { id: "juice",    name: "Juice Box",  emoji: "🧃", type: "drink" as const, effect: 28, price: 18 },
  { id: "tea",        name: "Green Tea",  emoji: "🍵", type: "drink" as const, effect: 40, price: 24 },
  { id: "beer",       name: "Beer",       emoji: "🍺", type: "drink" as const, effect: 20, price: 15, special: "beer" as const },
  { id: "toyball",    name: "Toy Ball",   emoji: "🎾", type: "toy"   as const, effect: 0,  price: 60 },
  { id: "trampoline", name: "Trampoline", emoji: "🏐", type: "toy"   as const, effect: 0,  price: 80 },
  { id: "arbys",      name: "Arby's Sandwich", emoji: "🥩", type: "food" as const, effect: 0, price: 100, special: "arbys" as const },
];

// ── Learning ───────────────────────────────────────────────────
const MATH_QA = [
  { q: "What is 2 + 2?",                         a: "...7? No wait. 11. It's definitely 11.",                   correct: "4." },
  { q: "What is 5 × 3?",                         a: "Uhhh... a lot. I'd say... 14. Yeah, 14.",                  correct: "15." },
  { q: "What is 100 ÷ 4?",                       a: "Uhmmm... Tuesday?",                                        correct: "25." },
  { q: "What is the square root of 16?",         a: "...a circle?",                                             correct: "4. ...wait, really?" },
  { q: "If you have 7 apples and eat 3, how many are left?", a: "Depends on how big the apples are.",           correct: "4. I think." },
  { q: "What is 9 × 9?",                         a: "A very big number. 47?",                                   correct: "81. ...huh." },
  { q: "What is 12 + 19?",                       a: "Can you repeat the question.",                             correct: "31. I dunno how I got that." },
  { q: "What is 6 × 7?",                         a: "...something in the forties. 43. That sounds right.",      correct: "42. It did NOT sound right." },
  { q: "What is 50% of 80?",                     a: "...half of 80 is... 80? No wait. Uhh. 30?",               correct: "40. Half. It's just half." },
  { q: "What is 3³?",                            a: "Three threes... is nine. Three nines... is... Tuesday.",   correct: "27. Not Tuesday." },
  { q: "How many sides does a hexagon have?",    a: "...five? No wait, that's a pentagon. Seven?",              correct: "Six. It's in the name." },
  { q: "What is 144 ÷ 12?",                      a: "...144 is a lot. Divided by 12 is... 13. Probably.",       correct: "12. Exactly. I think she almost had it." },
  { q: "What is -3 + 10?",                       a: "Negative things hurt my brain. The answer is no.",         correct: "7. The negative just shrinks it." },
  { q: "What is 1000 - 337?",                    a: "...a lot of subtraction. I'll say... 600. Feels right.",   correct: "663. It did not feel right." },
  { q: "What is 2 to the power of 8?",          a: "Two to the eight... is a very big two. 64? Maybe.",        correct: "256. Very big two indeed." },
];
const ENGLISH_QA = [
  { q: "Spell 'cat'.",                            a: "K... A... T? KHAT. It's KHAT.",                            correct: "C-A-T. ...oh." },
  { q: "What's the opposite of 'hot'?",          a: "...spicy?",                                                correct: "Cold. That one came to me." },
  { q: "Use 'beautiful' in a sentence.",         a: "The beautiful... exists in... the world place.",            correct: "The sky is beautiful today. I surprised myself." },
  { q: "What does 'dictionary' mean?",           a: "That's the book with the words for saying things.",         correct: "A book with words and their definitions. I knew that one, I think." },
  { q: "What is a noun?",                        a: "It's the sound a word makes when it's thinking.",           correct: "A person, place, or thing. ...yeah." },
  { q: "What does 'because' mean?",              a: "It means... the reason why the thing happened happened.",   correct: "It gives a reason for something. I think." },
  { q: "What rhymes with 'orange'?",             a: "...orange... morange? I'll figure it out.",                 correct: "Door hinge, kind of. I heard that somewhere." },
  { q: "What is an adjective?",                  a: "It's... a word that's VERY something. I think.",            correct: "A word that describes a noun. Like 'big' or 'blue'." },
  { q: "Spell 'necessary'.",                     a: "N... E... C... E... S... S... I dunno. N-E-C-Y?",           correct: "N-E-C-E-S-S-A-R-Y. That's way too many letters." },
  { q: "What does 'enormous' mean?",             a: "It means... big but in a fancy way. Very big? Or smelly?",  correct: "Very large. Not smelly. ...though it could be." },
  { q: "What is a synonym for 'happy'?",         a: "...joyful? Smiley? Oh! Content. Wait no. Funky.",           correct: "Joyful, glad, content — several work. Not funky." },
  { q: "What does 'transparent' mean?",          a: "It means... you can see through it? Like a window?",        correct: "Yes! You can see through it. She got that one." },
  { q: "What is an adverb?",                     a: "Ad... verb. It's like a verb but more... advertised.",       correct: "A word that modifies a verb, like 'quickly' or 'quietly'." },
  { q: "Spell 'rhythm'.",                        a: "R... H... Y... thm? RITHUM? It doesn't have vowels!",       correct: "R-H-Y-T-H-M. It really doesn't have vowels. She's right." },
  { q: "What does 'melancholy' mean?",           a: "...it sounds like a melon. A sad melon.",                   correct: "A deep, thoughtful sadness. She's not wrong about the melon." },
];

// ── Dialogues ─────────────────────────────────────────────────
const DIALOGUES = {
  idle: [
    "...hey, did y'all ever wonder why we have eyebrows?",
    "I wonder what clouds taste like...",
    "Sometimes I think about stuff and then forget what I was thinkin' about.",
    "...........hm.",
    "Do fish get thirsty?",
    "I saw a bug today. It walked real slow. I respect that.",
    "What if the sky is just really far away ground?",
    "I'm not sleepin', I'm just restin' my thinker.",
    "Somethin' smells like takoyaki... or maybe that's just the wind.",
    "Hey... do you ever just... exist?",
    "...walls are just floors that went sideways, if you think about it.",
  ],
  idleJump: [
    "Hup!",
    "Wee~",
    "...I jumped. Not sure why.",
    "I felt like jumpin'. So I did.",
    "Gravity is just a suggestion.",
  ],
  idleRoll: [
    "Rollin', rollin', rollin'...",
    "Wheeeee~",
    "I am a log now.",
    "Sometimes you just gotta roll.",
    "...okay that was more than I intended.",
  ],
  idleDash: [
    "I'm comin' over there!!",
    "Zoom~",
    "I saw somethin'. I'm checkin' it out.",
    "HI.",
    "...I just felt like bein' over there.",
  ],
  happy:   ["Waaaah... this is real nice.", "I feel like a warm piece of toast right now.", "Yaaaay...~"],
  hungry:  ["My stomach's makin' a real interestin' sound.", "I'm soooo hungryyy...", "Could sure go for some takoyaki..."],
  thirsty: ["My mouth's real dry...", "Water would be real good right now...", "I'm so thirsty I can feel it in my knees."],
  sad:     ["...I'm kinda sad, but I dunno exactly why.", "Everything's a little gray today...", "I'm like a balloon that's mostly deflated."],
  angry:   ["I'm mad but I can't remember why and that makes me more mad!", "Grrrr... just... grrr.", "I am displeased in a calm but noticeable way."],
  sick:    ["Ugh... everything's spinning a little...", "I don't feel so good.", "My insides are havin' a disagreement with each other."],
  fling:   ["WAAAAAAHHHH!!", "OH NOOOOO—", "I'M FLYING LIKE A BIRD EXCEPT NOT ON PURPOSE—", "AAAAAAAA!"],
  dizzy:   ["Woooooah... the room's doing a spin...", "There's two of everything... or maybe zero...", "Please stop... the spinning..."],
  petted:  ["Oh... that's real nice...", "You're real good at that.", "This is top tier petting. I give it five stars.", "Ehehe... ehehehe..."],
  fed:     ["Mmmm! That's real good!", "Yum yum yum~", "Oh wow, my stomach said thank you."],
  drank:   ["Ahhhh... that hits the spot...", "Water is truly a gift.", "Soooo refreshin'..."],
  beer:    ["Ehehe... everything's real fuzzy... in a good way?", "I feel real warm... like a soup.", "Woooo... I am a little... spinny...", "You know what... I love everyone. Even math.", "Blurghh..."],
  arbysRefuse: ["...i don't wanna eat that.", "That doesn't look right.", "I'm not eatin' that.", "...no. Just no.", "I'm gonna need you to take that away from me."],
  arbysChoke:  ["...wait. Wait. WAIT—", "something's stuck—", "I. Can't. Breathe—", "...oh no."],
  gameshowBeg: [
    "PLEASE GET THIS RIGHT OR I EXPLODE",
    "I REALLY DON'T WANNA EXPLODE!!",
    "ANSWER FAST ANSWER FAST",
    "OH GOD OH GOD OH GOD",
    "PLEASE I'M BEGGING YOU",
  ],
  gameshowSafe: ["Ohhh thank GOODNESS.", "I lived. I LIVED!", "...okay. Okay. I'm okay. ...am I okay?", "WAAAAA I thought I was a goner!"],
  floaters: [
    "...wait. There's these little wiggly clear things in my eyes.",
    "Huh? There's a floaty thing... I'm gonna follow it...",
    "...the eye blobs are back.",
    "I can see little transparent blobs movin' around. Kinda interestin', actually.",
    "...there's a wiggly thing. I need to look at it.",
  ],
  floaterBlocked: [
    "...huh? Oh, you had somethin' for me? Sorry, the floaty thing distracted me.",
    "There was a floaty blob and I— wait what were we doin'?",
    "I didn't see that. I was watchin' a floater. My bad.",
  ],
  wakeUp: [
    "WH— WHERE AM I. WHY AM I FLYING.",
    "I WAS ASLEEP! I WAS SLEEPING!!",
    "...oh. Oh no. I'm in the air.",
    "I was havin' a nice dream... and then the dream became FLYING.",
  ],
  ballFetch: ["I got it!! Now watch this.", "Okay, I have the ball.", "Got it. I am prepared to throw."],
  ballThrow: ["HIYAH!", "Here it goes!", "Watch this one.", "And... throw.", "Take that, ball."],
  ballSelfHit: ["OW!! THE BALL HIT ME.", "I THREW IT AT MY OWN FACE.", "...I didn't mean for that to happen.", "WHY DID I DO THAT."],
  ballLost: ["...it's gone.", "I threw it real far. Like, real real far.", "...where did it go.", "I launched it into the void, I think."],
  trampoline: ["BOING!!", "WHEEEEE—", "I'm bouncin'!! Look at me!!", "The ground keeps sendin' me back up and I respect that.", "I could do this all day. I WILL do this all day.", "BOING BOING BOING~", "My brain went weightless for a second. It was great."],
  trampolineBreak: ["OH NO—", "THE TRAMPOLINE!!!", "...that sounded expensive.", "...ow.", "That did NOT feel good.", "I knew that would happen. I did not stop."],
  lunch:   ["Oh! It's lunch! Finally.", "Lunch time!!! I was about to pass out.", "...I almost forgot it was lunch time."],
  noFood:  ["It's not lunch time... I can't just eat whenever.", "Teacher said no food outside of lunch.", "...I'm hungry but rules are rules, I think."],
  gameover: ["...I think I forgot to exist for a while there."],
};

function pick(cat: keyof typeof DIALOGUES) {
  const a = DIALOGUES[cat];
  return a[Math.floor(Math.random() * a.length)];
}

// ── Achievements ───────────────────────────────────────────────
const ACHIEVEMENTS = [
  { id: "waited5min",   title: "I waited 5 minutes for THIS!?",    desc: "Watch the entire death screen, then restart.",              img: publicAsset("achievements/riposaka.png") },
  { id: "badapple",     title: "Bad Apple !!",                      desc: "Trigger the 1/100,000 Bad Apple event.",                    img: publicAsset("achievements/fat_apple.png") },
  { id: "i_need_it",    title: "I NEED IT!!!!!!",                   desc: "Let Osaka's thirst drop below 20.",                        img: publicAsset("achievements/idontneedit.png") },
  { id: "and_live",     title: "And if i'm not, let me be struck by a giant 1/10,000 chance to die. AND LIVE, AND LIVE!!!", desc: "Trigger the 1/10,000 random death event.", img: publicAsset("achievements/andlive.png") },
  { id: "germany",      title: "What is this, Germany?",             desc: "Buy Osaka a beer.",                                         img: publicAsset("achievements/beer.png") },
  { id: "pandemonium",  title: "Ishowspeed",                        desc: "Ishowspeed LEAVE ME THE FUCK ALONE!!",                      img: publicAsset("achievements/ishowspeed.jpeg") },
  { id: "kocmoc",       title: "who tf superbuffed my pet game bruh", desc: "KOCMOC Unleashed buff. 1/5,000 chance to trigger every second.", img: publicAsset("achievements/kocmoc.jpeg") },
  { id: "arbys_forcefed", title: "A fate worse than death",           desc: "Force-fed Osaka an Arby's sandwich.",                          img: publicAsset("achievements/arbys.jpeg") },
  { id: "gameshow",       title: "what will OSAKA do THIS episode??", desc: "A. NOTHING, B. SOMETHING, OR C, EXPLODE!!!!!!!!!!",            img: publicAsset("achievements/gameshow.png") },
] as const;
type AchievementId = typeof ACHIEVEMENTS[number]["id"];

type Phase = "playing" | "dying" | "gameover";
type HoldPhase = "idle" | "holding" | "charging";

interface PhysicsState { x: number; y: number; vx: number; vy: number; angle: number; angularV: number; onGround: boolean; }

export default function Game() {
  // ── Physics ────────────────────────────────────────────────
  const petRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const physRef = useRef<PhysicsState>({ x: 0, y: 0, vx: 0, vy: 0, angle: 0, angularV: 0, onGround: false });

  // ── Interaction ────────────────────────────────────────────
  const holdPhaseRef = useRef<HoldPhase>("idle");
  const pointerDownRef = useRef(false);
  const pointerStartRef = useRef({ x: 0, y: 0, t: 0 });
  const pointerCurRef = useRef({ x: 0, y: 0 });
  const pointerOffRef = useRef({ x: 0, y: 0 });
  const velHistRef = useRef<{ x: number; y: number; t: number }[]>([]);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chargeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chargeValRef = useRef(0);
  const chargeDirRef = useRef(1);
  const chargeAutoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clickCountRef = useRef(0);

  // ── Core state ─────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>("playing");
  const phaseRef = useRef<Phase>("playing");
  const [darkMode, setDarkMode] = useState(false);
  const [classicBg, setClassicBg] = useState(false);
  const [hunger, setHunger] = useState(75);
  const [thirst, setThirst] = useState(75);
  const [emotion, setEmotion] = useState(80);
  const statsRef = useRef({ hunger: 75, thirst: 75, emotion: 80 });
  const flingCountRef = useRef(0);
  const [isDizzy, setIsDizzy] = useState(false);
  const isDizzyRef = useRef(false);
  const [dizzyLeft, setDizzyLeft] = useState(0);
  const dizzyIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const allDeadRef = useRef(0);
  const [allDeadMs, setAllDeadMs] = useState(0);

  // ── New systems ────────────────────────────────────────────
  const [gameMinute, setGameMinute] = useState(GAME_START_MINUTE);
  const gameMinuteRef = useRef(GAME_START_MINUTE);
  const [coins, setCoins] = useState(0);
  const coinsRef = useRef(0);
  const [beerActive, setBeerActive] = useState(false);
  const beerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [deathGrayscale, setDeathGrayscale] = useState(0);
  const deathGrayscaleRef = useRef(0);
  const deathIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deathFullyCompletedRef = useRef(false);
  const [showStore, setShowStore] = useState(false);
  const [storeMsg, setStoreMsg] = useState("");
  const [surchargedItems, setSurchargedItems] = useState<Set<string>>(new Set());
  const [nineNineNineItemId, setNineNineNineItemId] = useState<string | null>(null);
  const purchaseCountsRef = useRef<Record<string, number>>({});
  const [showLearning, setShowLearning] = useState(false);
  const [lesson, setLesson] = useState<{ q: string; a: string; correct: string; subject: string } | null>(null);
  const [lessonPhase, setLessonPhase] = useState<"question" | "answer">("question");
  const [lessonCorrect, setLessonCorrect] = useState(false);
  const [badApple, setBadApple] = useState(false);

  // ── Eye floaters ───────────────────────────────────────────
  const [isFloaters, setIsFloaters] = useState(false);
  const isFloatersRef = useRef(false);
  const [floatersLeft, setFloatersLeft] = useState(0);
  const floatersTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Sleep ──────────────────────────────────────────────────
  const [isSleeping, setIsSleeping] = useState(false);
  const isSleepingRef = useRef(false);
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Achievements ───────────────────────────────────────────
  const [unlockedAchievements, setUnlockedAchievements] = useState<Set<AchievementId>>(() => {
    try { const s = localStorage.getItem("osaka-achievements"); return s ? new Set(JSON.parse(s) as AchievementId[]) : new Set(); }
    catch { return new Set<AchievementId>(); }
  });
  const [showAchievements, setShowAchievements] = useState(false);
  const [achievementToast, setAchievementToast] = useState<AchievementId | null>(null);
  const [toastExiting, setToastExiting] = useState(false);
  const achievementQueueRef = useRef<AchievementId[]>([]);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNextToast = useCallback(() => {
    const next = achievementQueueRef.current.shift();
    if (!next) { setAchievementToast(null); return; }
    setToastExiting(false);
    setAchievementToast(next);
    toastTimerRef.current = setTimeout(() => {
      setToastExiting(true);
      setTimeout(() => showNextToast(), 600);
    }, 4000);
  }, []);

  const unlockAchievement = useCallback((id: AchievementId) => {
    setUnlockedAchievements(prev => {
      if (prev.has(id)) return prev;
      const next = new Set(prev); next.add(id);
      try { localStorage.setItem("osaka-achievements", JSON.stringify([...next])); } catch {}
      achievementQueueRef.current.push(id);
      return next;
    });
  }, []);

  useEffect(() => {
    if (achievementToast === null && achievementQueueRef.current.length > 0) {
      showNextToast();
    }
  }, [unlockedAchievements, achievementToast, showNextToast]);

  const clearAchievements = useCallback(() => {
    setUnlockedAchievements(new Set());
    try { localStorage.removeItem("osaka-achievements"); } catch {}
  }, []);

  // ── Pandemonium ────────────────────────────────────────────
  type PandemoniumPhase = "none" | "entering" | "minigame";
  const [pandemoniumPhase, setPandemoniumPhase] = useState<PandemoniumPhase>("none");
  const pandemoniumPhaseRef = useRef<PandemoniumPhase>("none");
  const [pandemoniumPos, setPandemoniumPos] = useState({ x: 0, y: 0 });
  const [pandemoniumSize, setPandemoniumSize] = useState(80);
  const pandemoniumRafRef = useRef<number>(0);
  const [miniGameProgress, setMiniGameProgress] = useState(0);
  const miniGameProgressRef = useRef(0);
  const miniGameIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pandemoniumKnockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [miniGameShaking, setMiniGameShaking] = useState(false);
  const pandemoniumKnocksRef = useRef(0);
  const [pandemoniumKnocks, setPandemoniumKnocks] = useState(0);
  const [mobileTokenPos, setMobileTokenPos] = useState({ x: 0, y: 0 });
  const mobileTokenRef = useRef({ x: 0, y: 0 });
  const mobileTokenElRef = useRef<HTMLDivElement>(null);

  // ── Admin panel ─────────────────────────────────────────────
  const [showAdmin, setShowAdmin] = useState(false);
  const [adminPage, setAdminPage] = useState<0 | 1>(0);
  const [adminHunger, setAdminHunger] = useState("75");
  const [adminThirst, setAdminThirst] = useState("75");
  const [adminEmotion, setAdminEmotion] = useState("80");
  const [adminCoins, setAdminCoins] = useState("0");

  // ── Arby's ──────────────────────────────────────────────────
  const [arbysVisible, setArbysVisible] = useState(false);
  const [arbysHeld, setArbysHeld] = useState(false);

  // ── Gameshow ────────────────────────────────────────────────
  const [gameshowQ, setGameshowQ] = useState<GameshowQuestion | null>(null);
  const [gameshowInput, setGameshowInput] = useState("");
  const [gameshowTimeLeft, setGameshowTimeLeft] = useState(GAMESHOW_TIME_MS);
  const [gameshowExploding, setGameshowExploding] = useState(false);
  const gameshowQRef = useRef<GameshowQuestion | null>(null);

  // ── KOCMOC Unleashed ────────────────────────────────────────
  const [kocmocOvals, setKocmocOvals] = useState<{ id: number; x: number; y: number; rotation: number }[]>([]);
  const kocmocIdRef = useRef(0);

  // ── Ball ───────────────────────────────────────────────────
  type BallState = "none" | "in_world" | "held" | "thrown";
  const [ballState, setBallState] = useState<BallState>("none");
  const ballStateRef = useRef<BallState>("none");
  const ballPhysRef = useRef({ x: 0, y: 0, vx: 0, vy: 0, angle: 0 });
  const ballRef = useRef<HTMLDivElement>(null);
  const ballThrowAtRef = useRef(0);
  const ballInterestRef = useRef(true);
  const ballInterestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ballOffscreenRef = useRef(false);

  // ── Trampoline ─────────────────────────────────────────────
  const [trampolineActive, setTrampolineActive] = useState(false);
  const trampolineActiveRef = useRef(false);
  const trampolineXRef = useRef(0);
  const trampolineTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [trampolineBouncing, setTrampolineBouncing] = useState(false);
  const [trampolinePieces, setTrampolinePieces] = useState<{ id: number; angle: number; dist: number; shape: string }[]>([]);

  // ── Idle behavior ──────────────────────────────────────────
  const mousePosRef = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const idleActionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Audio/video ────────────────────────────────────────────
  const deathAudioRef = useRef<HTMLAudioElement | null>(null);
  const badAppleVideoRef = useRef<HTMLVideoElement | null>(null);

  // ── UI state ───────────────────────────────────────────────
  const [holdPhase, setHoldPhase] = useState<HoldPhase>("idle");
  const [chargeVal, setChargeVal] = useState(0);
  const [holdFreeProgress, setHoldFreeProgress] = useState(0);
  const holdFreeStartRef = useRef(0);
  const holdFreeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [petAnim, setPetAnim] = useState(false);
  const [dialogue, setDialogue] = useState(pick("idle"));
  const [showDialogue, setShowDialogue] = useState(true);
  const [dialogueFade, setDialogueFade] = useState(false);
  const dialogueHideRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Sync refs ──────────────────────────────────────────────
  useEffect(() => { statsRef.current.hunger = hunger; }, [hunger]);
  useEffect(() => { statsRef.current.thirst = thirst; }, [thirst]);
  useEffect(() => { statsRef.current.emotion = emotion; }, [emotion]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { coinsRef.current = coins; }, [coins]);

  // ── Demand decay ───────────────────────────────────────────
  // Every 30s of real time, each item's demand count drops by 1 (min 0)
  useEffect(() => {
    const interval = setInterval(() => {
      if (phaseRef.current !== "playing") return;
      const counts = purchaseCountsRef.current;
      Object.keys(counts).forEach(key => {
        if (counts[key] > 0) counts[key] = counts[key] - 1;
      });
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // ── Trampoline timer ───────────────────────────────────────
  const sayRef = useRef<((text: string) => void) | null>(null);
  const TRAMPOLINE_PIECES_SHAPES = ["🟫", "⬛", "🪝", "🔩", "🟤", "⬜", "🔧", "🪛"];
  const breakTrampoline = useCallback(() => {
    if (trampolineTimerRef.current) { clearInterval(trampolineTimerRef.current); trampolineTimerRef.current = null; }
    trampolineActiveRef.current = false;
    setTrampolineActive(false);
    setEmotion(e => Math.max(0, e - 30));
    sayRef.current?.(pick("trampolineBreak"));
    const pieces = Array.from({ length: 8 }, (_, i) => ({
      id: i,
      angle: (360 / 8) * i + Math.random() * 30 - 15,
      dist: 70 + Math.random() * 110,
      shape: TRAMPOLINE_PIECES_SHAPES[i],
    }));
    setTrampolinePieces(pieces);
    setTimeout(() => setTrampolinePieces([]), 1400);
  }, []);

  useEffect(() => {
    if (!trampolineActive) {
      if (trampolineTimerRef.current) { clearInterval(trampolineTimerRef.current); trampolineTimerRef.current = null; }
      return;
    }
    const doBounce = () => {
      if (phaseRef.current !== "playing" || isDizzyRef.current || isSleepingRef.current) return;
      if (Math.random() > 0.4) return;
      // 1/100 chance the trampoline breaks on this bounce
      if (Math.random() < 1 / 100) {
        breakTrampoline();
        return;
      }
      setEmotion(e => Math.min(MAX_STAT, e + 10));
      sayRef.current?.(pick("trampoline"));
      setTrampolineBouncing(true);
      setTimeout(() => setTrampolineBouncing(false), 900);
    };
    // First attempt after 8 seconds, then every 20 seconds (40% chance to actually bounce each time)
    const firstTimeout = setTimeout(() => {
      doBounce();
      trampolineTimerRef.current = setInterval(doBounce, 20000);
    }, 8000);
    return () => {
      clearTimeout(firstTimeout);
      if (trampolineTimerRef.current) { clearInterval(trampolineTimerRef.current); trampolineTimerRef.current = null; }
    };
  }, [trampolineActive, breakTrampoline]);

  const say = useCallback((text: string) => {
    if (dialogueHideRef.current) clearTimeout(dialogueHideRef.current);
    setDialogueFade(false); setShowDialogue(true); setDialogue(text);
    dialogueHideRef.current = setTimeout(() => {
      setDialogueFade(true);
      setTimeout(() => setShowDialogue(false), 500);
    }, 4500);
  }, []);
  sayRef.current = say;

  // ── Death trigger ──────────────────────────────────────────
  const triggerDeath = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    phaseRef.current = "dying";
    setPhase("dying");
    setShowStore(false);
    setShowLearning(false);
    setBadApple(false);

    // Play death song
    if (!deathAudioRef.current) {
      deathAudioRef.current = new Audio(publicAsset("in-memoriam.mp3"));
    }
    deathAudioRef.current.currentTime = 0;
    deathAudioRef.current.volume = 0.8;
    deathAudioRef.current.play().catch(() => {});

    // Animate grayscale 0→1 over DEATH_SONG_MS
    deathGrayscaleRef.current = 0;
    setDeathGrayscale(0);
    const tickMs = 500;
    const increment = tickMs / DEATH_SONG_MS;
    if (deathIntervalRef.current) clearInterval(deathIntervalRef.current);
    deathIntervalRef.current = setInterval(() => {
      deathGrayscaleRef.current = Math.min(1, deathGrayscaleRef.current + increment);
      setDeathGrayscale(deathGrayscaleRef.current);
      if (deathGrayscaleRef.current >= 1) {
        clearInterval(deathIntervalRef.current!);
        deathIntervalRef.current = null;
        deathFullyCompletedRef.current = true;
        setTimeout(() => {
          setPhase("gameover");
          phaseRef.current = "gameover";
        }, 2000);
      }
    }, tickMs);
  }, []);

  // ── Init ──────────────────────────────────────────────────
  useEffect(() => {
    const w = window.innerWidth, h = window.innerHeight;
    physRef.current = { x: w / 2, y: h - PET_HALF - 2, vx: 0, vy: 0, angle: 0, angularV: 0, onGround: true };
    say(pick("idle"));
  }, [say]);

  // ── Physics loop ───────────────────────────────────────────
  useEffect(() => {
    function loop() {
      const isDragging = pointerDownRef.current;
      const W = window.innerWidth, H = window.innerHeight;

      if (phaseRef.current === "dying" || phaseRef.current === "gameover") {
        rafRef.current = requestAnimationFrame(loop); return;
      }

      // ── Ball physics (runs even while dragging Osaka) ─────
      const bs = ballStateRef.current;
      const bp = ballPhysRef.current;

      if (bs === "thrown") {
        bp.vy += GRAVITY * 0.65; bp.vx *= 0.993;
        bp.x += bp.vx; bp.y += bp.vy;
        bp.angle += bp.vx * 0.06;
        if (!ballOffscreenRef.current) {
          if (bp.y + BALL_R >= H) {
            bp.y = H - BALL_R; bp.vy = -bp.vy * 0.45; bp.vx *= 0.8;
            if (Math.abs(bp.vy) < 1.2) bp.vy = 0;
          }
          if (bp.y - BALL_R <= 0) { bp.y = BALL_R; bp.vy = Math.abs(bp.vy) * 0.4; }
          if (bp.x - BALL_R <= 0) { bp.x = BALL_R; bp.vx = Math.abs(bp.vx) * 0.55; }
          if (bp.x + BALL_R >= W) { bp.x = W - BALL_R; bp.vx = -Math.abs(bp.vx) * 0.55; }
        }
        if (bp.x < -150 || bp.x > W + 150 || bp.y > H + 150) {
          ballOffscreenRef.current = false;
          ballStateRef.current = "none"; setBallState("none");
          say(pick("ballLost"));
        } else if (!ballOffscreenRef.current && bp.y + BALL_R >= H && Math.abs(bp.vx) < 0.5 && bp.vy === 0) {
          ballStateRef.current = "in_world"; setBallState("in_world");
          ballInterestRef.current = false;
          if (ballInterestTimerRef.current) clearTimeout(ballInterestTimerRef.current);
          ballInterestTimerRef.current = setTimeout(() => { ballInterestRef.current = true; }, 30000 + Math.random() * 30000);
        }
      }

      if (ballRef.current && bs !== "none") {
        ballRef.current.style.transform = `translate(${bp.x - BALL_R}px, ${bp.y - BALL_R}px) rotate(${bp.angle}rad)`;
      }

      if (isDragging) { rafRef.current = requestAnimationFrame(loop); return; }

      // ── Osaka physics ─────────────────────────────────────
      const p = physRef.current;
      p.vy += GRAVITY; p.vx *= AIR_DRAG;
      p.x += p.vx; p.y += p.vy; p.angle += p.angularV;
      if (p.y + PET_HALF >= H) {
        p.y = H - PET_HALF; p.vy = -p.vy * BOUNCE;
        p.vx *= FRICTION; p.angularV = p.vx * 0.018;
        if (Math.abs(p.vy) < 1.5) p.vy = 0; p.onGround = true;
      } else { p.onGround = false; p.angularV *= 0.985; }
      if (p.y - PET_HALF <= 0) { p.y = PET_HALF; p.vy = Math.abs(p.vy) * BOUNCE; }
      if (p.x - PET_HALF <= 0) { p.x = PET_HALF; p.vx = Math.abs(p.vx) * BOUNCE; p.angularV *= -0.6; }
      if (p.x + PET_HALF >= W) { p.x = W - PET_HALF; p.vx = -Math.abs(p.vx) * BOUNCE; p.angularV *= -0.6; }
      if (p.onGround) {
        p.angularV *= 0.85;
        p.angle *= 0.88; // stand up straight
      }
      if (isFloatersRef.current && Math.random() < 0.025) {
        p.angularV += (Math.random() - 0.5) * 0.14;
      }

      // ── Osaka chases ball ─────────────────────────────────
      if (bs === "in_world" && ballInterestRef.current && !isSleepingRef.current && !isDizzyRef.current) {
        const dx = bp.x - p.x, dy = bp.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 52) {
          // Pick up!
          ballStateRef.current = "held"; setBallState("held");
          say(pick("ballFetch"));
          ballThrowAtRef.current = Date.now() + 1200 + Math.random() * 1000;
          setEmotion(e => Math.min(100, e + 2));
        } else {
          p.vx += (dx / dist) * 0.5;
          p.vx = Math.max(-8, Math.min(8, p.vx));
        }
      }

      if (bs === "held") {
        bp.x = p.x + 18; bp.y = p.y - 12;
        if (ballThrowAtRef.current > 0 && Date.now() >= ballThrowAtRef.current) {
          ballThrowAtRef.current = 0;
          say(pick("ballThrow"));
          const roll = Math.random();
          if (roll < 0.1) {
            // Self-hit: ball bounces back at Osaka
            bp.vx = (Math.random() - 0.5) * 5; bp.vy = -(4 + Math.random() * 3);
            ballStateRef.current = "thrown"; setBallState("thrown");
            p.vx += (Math.random() < 0.5 ? 1 : -1) * (4 + Math.random() * 6); p.vy = -5;
            setTimeout(() => say(pick("ballSelfHit")), 350);
          } else if (roll < 0.2) {
            // Offscreen: ball launched way out of bounds (walls disabled)
            ballOffscreenRef.current = true;
            const dir = Math.random() < 0.5 ? 1 : -1;
            bp.vx = dir * (22 + Math.random() * 14); bp.vy = -(5 + Math.random() * 4);
            ballStateRef.current = "thrown"; setBallState("thrown");
          } else {
            // Normal throw
            const throwAngle = (Math.random() - 0.5) * Math.PI * 0.75;
            const speed = 10 + Math.random() * 9;
            bp.vx = Math.cos(throwAngle) * speed * (Math.random() < 0.5 ? 1 : -1);
            bp.vy = -(Math.abs(Math.sin(throwAngle) * speed) + 4);
            ballStateRef.current = "thrown"; setBallState("thrown");
          }
        }
      }

      if (petRef.current) {
        petRef.current.style.transform = `translate(${p.x - PET_HALF}px, ${p.y - PET_HALF}px)`;
        const sq = petRef.current.querySelector(".pet-sq") as HTMLElement;
        if (sq) sq.style.transform = `rotate(${p.angle}rad)`;
      }
      rafRef.current = requestAnimationFrame(loop);
    }
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  // ── Start floaters ─────────────────────────────────────────
  const startFloaters = useCallback(() => {
    if (isFloatersRef.current) return;
    isFloatersRef.current = true; setIsFloaters(true); setFloatersLeft(FLOATER_MS);
    say(pick("floaters"));
    let elapsed = 0;
    if (floatersTimerRef.current) clearInterval(floatersTimerRef.current);
    floatersTimerRef.current = setInterval(() => {
      elapsed += 500; setFloatersLeft(FLOATER_MS - elapsed);
      if (elapsed >= FLOATER_MS) {
        clearInterval(floatersTimerRef.current!);
        isFloatersRef.current = false; setIsFloaters(false); setFloatersLeft(0);
        say("...okay I think the floaty things are gone now.");
      }
    }, 500);
  }, [say]);

  // ── Start sleep ────────────────────────────────────────────
  const startSleep = useCallback(() => {
    if (isSleepingRef.current) return;
    isSleepingRef.current = true; setIsSleeping(true);
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    sleepTimerRef.current = setTimeout(() => {
      if (isSleepingRef.current) {
        isSleepingRef.current = false; setIsSleeping(false);
        sleepTimerRef.current = null;
      }
    }, 20000);
  }, []);

  // ── Pandemonium callbacks ──────────────────────────────────
  const stopPandemonium = useCallback(() => {
    if (miniGameIntervalRef.current) { clearInterval(miniGameIntervalRef.current); miniGameIntervalRef.current = null; }
    if (pandemoniumKnockTimerRef.current) { clearTimeout(pandemoniumKnockTimerRef.current); pandemoniumKnockTimerRef.current = null; }
    cancelAnimationFrame(pandemoniumRafRef.current);
    pandemoniumPhaseRef.current = "none";
    setPandemoniumPhase("none");
    miniGameProgressRef.current = 0;
    setMiniGameProgress(0);
    pandemoniumKnocksRef.current = 0;
    setPandemoniumKnocks(0);
    setMiniGameShaking(false);
  }, []);

  const startPandemoniumMinigame = useCallback(() => {
    const ZONE_RADIUS = 28;
    const REQUIRED_MS = 1500;
    const MAX_KNOCKS = 5;
    miniGameProgressRef.current = 0;
    setMiniGameProgress(0);
    pandemoniumKnocksRef.current = 0;
    setPandemoniumKnocks(0);
    // Always use draggable token — spawn it away from center
    const W = window.innerWidth, H = window.innerHeight;
    const side = Math.floor(Math.random() * 4);
    const startX = side === 0 ? W * 0.15 : side === 1 ? W * 0.85 : W * 0.5 + (Math.random() - 0.5) * 120;
    const startY = side === 2 ? H * 0.15 : side === 3 ? H * 0.85 : H * 0.5 + (Math.random() - 0.5) * 120;
    mobileTokenRef.current = { x: startX, y: startY };
    setMobileTokenPos({ x: startX, y: startY });
    let elapsed = 0;
    if (miniGameIntervalRef.current) clearInterval(miniGameIntervalRef.current);
    miniGameIntervalRef.current = setInterval(() => {
      if (pandemoniumPhaseRef.current !== "minigame") { clearInterval(miniGameIntervalRef.current!); return; }
      const W2 = window.innerWidth, H2 = window.innerHeight;
      const cx = W2 / 2, cy = H2 / 2;
      const dx = mobileTokenRef.current.x - cx;
      const dy = mobileTokenRef.current.y - cy;
      const inZone = Math.sqrt(dx * dx + dy * dy) < ZONE_RADIUS;
      if (inZone) {
        elapsed += 100;
        miniGameProgressRef.current = elapsed;
        setMiniGameProgress(elapsed);
        if (elapsed >= REQUIRED_MS) {
          clearInterval(miniGameIntervalRef.current!);
          miniGameIntervalRef.current = null;
          if (pandemoniumKnockTimerRef.current) clearTimeout(pandemoniumKnockTimerRef.current);
          unlockAchievement("pandemonium");
          stopPandemonium();
        }
      }
    }, 100);
    const scheduleKnock = () => {
      const delay = 800 + Math.random() * 800;
      pandemoniumKnockTimerRef.current = setTimeout(() => {
        if (pandemoniumPhaseRef.current !== "minigame") return;
        pandemoniumKnocksRef.current += 1;
        setPandemoniumKnocks(pandemoniumKnocksRef.current);
        elapsed = Math.floor(elapsed * 0.5);
        miniGameProgressRef.current = elapsed;
        setMiniGameProgress(elapsed);
        setMiniGameShaking(true);
        setTimeout(() => setMiniGameShaking(false), 500);
        // Knock the token away from center
        const W2 = window.innerWidth, H2 = window.innerHeight;
        const cx = W2 / 2, cy = H2 / 2;
        const angle = Math.random() * Math.PI * 2;
        const dist = 180 + Math.random() * 160;
        const knockX = Math.max(32, Math.min(W2 - 32, cx + Math.cos(angle) * dist));
        const knockY = Math.max(32, Math.min(H2 - 32, cy + Math.sin(angle) * dist));
        mobileTokenRef.current = { x: knockX, y: knockY };
        setMobileTokenPos({ x: knockX, y: knockY });
        if (pandemoniumKnocksRef.current >= MAX_KNOCKS) {
          stopPandemonium();
          triggerDeath();
          return;
        }
        scheduleKnock();
      }, delay);
    };
    scheduleKnock();
  }, [stopPandemonium, triggerDeath, unlockAchievement]);

  const triggerPandemonium = useCallback(() => {
    if (pandemoniumPhaseRef.current !== "none" || phaseRef.current !== "playing") return;
    const W = window.innerWidth, H = window.innerHeight;
    const SIZE_START = 80, SIZE_END = 220;
    const corners = [
      { x: -SIZE_START / 2, y: -SIZE_START / 2 },
      { x: W - SIZE_START / 2, y: -SIZE_START / 2 },
      { x: -SIZE_START / 2, y: H - SIZE_START / 2 },
      { x: W - SIZE_START / 2, y: H - SIZE_START / 2 },
    ];
    const corner = corners[Math.floor(Math.random() * corners.length)];
    const targetX = W / 2 - SIZE_END / 2;
    const targetY = H / 2 - SIZE_END / 2;
    pandemoniumPhaseRef.current = "entering";
    setPandemoniumPhase("entering");
    setPandemoniumPos(corner);
    setPandemoniumSize(SIZE_START);
    const ENTRY_MS = 2200;
    const startTime = Date.now();
    const animate = () => {
      const t = Math.min((Date.now() - startTime) / ENTRY_MS, 1);
      const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      setPandemoniumPos({ x: corner.x + (targetX - corner.x) * eased, y: corner.y + (targetY - corner.y) * eased });
      setPandemoniumSize(SIZE_START + (SIZE_END - SIZE_START) * eased);
      if (t < 1) {
        pandemoniumRafRef.current = requestAnimationFrame(animate);
      } else {
        pandemoniumPhaseRef.current = "minigame";
        setPandemoniumPhase("minigame");
        startPandemoniumMinigame();
      }
    };
    pandemoniumRafRef.current = requestAnimationFrame(animate);
  }, [unlockAchievement, startPandemoniumMinigame]);

  // ── 1-second game tick ─────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => {
      // Advance game clock
      const newMin = (gameMinuteRef.current + 1) % 1440;
      gameMinuteRef.current = newMin;
      setGameMinute(newMin);

      // Drain stats (happiness pauses when both hunger & thirst > 90)
      const wellFed = statsRef.current.hunger > 90 && statsRef.current.thirst > 90;
      setHunger(h => Math.max(0, h - HUNGER_DRAIN));
      setThirst(t => Math.max(0, t - THIRST_DRAIN));
      if (!wellFed) setEmotion(e => Math.max(0, e - EMOTION_DRAIN));

      // Coins when all bars > 90
      const { hunger: h, thirst: t, emotion: e } = statsRef.current;
      if (h > 90 && t > 90 && e > 90) {
        setCoins(c => c + 1);
        coinsRef.current += 1;
      }

      // 1/10,000 random death
      if (Math.random() < 1 / 10000) {
        unlockAchievement("and_live");
        triggerDeath();
        return;
      }

      // 1/100,000 Bad Apple
      if (Math.random() < 1 / 100000) {
        setBadApple(true);
        unlockAchievement("badapple");
      }

      // 1/50,000 Pandemonium
      if (Math.random() < 1 / 50000 && pandemoniumPhaseRef.current === "none") {
        triggerPandemonium();
      }

      // 1/25,000 Gameshow event
      if (Math.random() < 1 / 25000 && !gameshowQRef.current) {
        const q = buildGameshowQuestion();
        gameshowQRef.current = q;
        setGameshowQ(q);
        setGameshowInput("");
        setGameshowTimeLeft(GAMESHOW_TIME_MS);
        say(pick("gameshowBeg"));
      }

      // 1/5,000 KOCMOC Unleashed buff
      if (Math.random() < 1 / 5000) {
        const W = window.innerWidth, H = window.innerHeight;
        const ovalId = ++kocmocIdRef.current;
        const oval = { id: ovalId, x: W * 0.15 + Math.random() * W * 0.7, y: H * 0.15 + Math.random() * H * 0.7, rotation: Math.random() * 360 };
        setKocmocOvals(prev => [...prev, oval]);
        unlockAchievement("kocmoc");
        setTimeout(() => setKocmocOvals(prev => prev.filter(o => o.id !== ovalId)), 15000);
      }

      // Eye floaters trigger
      if (!isFloatersRef.current && !isSleepingRef.current && !isDizzyRef.current && Math.random() < FLOATER_CHANCE) {
        startFloaters();
      }

      // Sleep trigger
      if (!isSleepingRef.current && !isFloatersRef.current && !isDizzyRef.current && Math.random() < SLEEP_CHANCE) {
        startSleep();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [phase, triggerDeath, startFloaters, startSleep, unlockAchievement, triggerPandemonium]);

  // ── Bad Apple preload ───────────────────────────────────────
  useEffect(() => {
    const vid = badAppleVideoRef.current;
    if (!vid) return;
    if (badApple) {
      vid.currentTime = 0;
      vid.play().catch(() => {});
    } else {
      vid.pause();
      vid.currentTime = 0;
    }
  }, [badApple]);

  // ── Gameshow countdown + handlers ───────────────────────────
  const explodeGameshow = useCallback(() => {
    setGameshowExploding(true);
    setGameshowQ(null);
    gameshowQRef.current = null;
    setTimeout(() => {
      setGameshowExploding(false);
      triggerDeath();
    }, 1200);
  }, [triggerDeath]);

  const submitGameshow = useCallback(() => {
    const q = gameshowQRef.current;
    if (!q) return;
    const cleaned = q.kind === "pi"
      ? gameshowInput.replace(/[^0-9]/g, "")
      : gameshowInput.trim().toLowerCase();
    if (cleaned === q.answer) {
      gameshowQRef.current = null;
      setGameshowQ(null);
      setGameshowInput("");
      unlockAchievement("gameshow");
      say(pick("gameshowSafe"));
    } else {
      explodeGameshow();
    }
  }, [gameshowInput, explodeGameshow]);

  useEffect(() => {
    if (!gameshowQ) return;
    const startedAt = Date.now();
    const id = setInterval(() => {
      const left = GAMESHOW_TIME_MS - (Date.now() - startedAt);
      if (left <= 0) {
        clearInterval(id);
        setGameshowTimeLeft(0);
        explodeGameshow();
      } else {
        setGameshowTimeLeft(left);
      }
    }, 50);
    return () => clearInterval(id);
  }, [gameshowQ, explodeGameshow]);

  // ── i_need_it achievement watcher ──────────────────────────
  useEffect(() => {
    if (phase === "playing" && thirst < 20) unlockAchievement("i_need_it");
  }, [thirst, phase, unlockAchievement]);

  // ── All-dead timer ─────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    if (hunger <= 0 && thirst <= 0 && emotion <= 0) {
      const id = setInterval(() => {
        allDeadRef.current += 500;
        setAllDeadMs(allDeadRef.current);
        if (allDeadRef.current >= DEATH_MS) { clearInterval(id); triggerDeath(); }
      }, 500);
      return () => clearInterval(id);
    } else {
      allDeadRef.current = 0;
      setAllDeadMs(0);
      return undefined;
    }
  }, [hunger, thirst, emotion, phase, triggerDeath]);

  // ── Idle dialogue ──────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const schedRef = { current: 0 as unknown as ReturnType<typeof setTimeout> };
    const schedule = () => {
      schedRef.current = setTimeout(() => {
        if (!pointerDownRef.current && !isDizzyRef.current) {
          const { hunger: h, thirst: t, emotion: em } = statsRef.current;
          let cat: keyof typeof DIALOGUES = "idle";
          if (h < 25) cat = "hungry";
          else if (t < 25) cat = "thirsty";
          else if (em < 25) cat = "sad";
          else if (em > 75 && h > 75 && t > 75) cat = "happy";
          say(pick(cat));
        }
        schedule();
      }, 9000 + Math.random() * 8000);
    };
    schedule();
    return () => clearTimeout(schedRef.current);
  }, [phase, say]);

  // ── Mouse tracking ─────────────────────────────────────────
  useEffect(() => {
    const onMove = (e: MouseEvent) => { mousePosRef.current = { x: e.clientX, y: e.clientY }; };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  // ── Konami code ────────────────────────────────────────────
  useEffect(() => {
    const KONAMI = ["ArrowUp","ArrowUp","ArrowDown","ArrowDown","ArrowLeft","ArrowRight","ArrowLeft","ArrowRight","b","a"];
    let idx = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === KONAMI[idx]) {
        idx++;
        if (idx === KONAMI.length) { setShowAdmin(true); idx = 0; }
      } else {
        idx = e.key === KONAMI[0] ? 1 : 0;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ── Token drag (mouse + touch, used by Pandemonium minigame) ─
  useEffect(() => {
    if (pandemoniumPhase !== "minigame") return;
    const el = mobileTokenElRef.current;
    if (!el) return;
    let dragging = false;
    let offX = 0, offY = 0;
    // Touch start
    const onTouchStart = (e: TouchEvent) => {
      dragging = true;
      const t = e.touches[0];
      offX = t.clientX - mobileTokenRef.current.x;
      offY = t.clientY - mobileTokenRef.current.y;
      e.preventDefault();
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!dragging) return;
      const t = e.touches[0];
      const nx = t.clientX - offX, ny = t.clientY - offY;
      mobileTokenRef.current = { x: nx, y: ny };
      setMobileTokenPos({ x: nx, y: ny });
      e.preventDefault();
    };
    const onTouchEnd = () => { dragging = false; };
    // Mouse start
    const onMouseDown = (e: MouseEvent) => {
      dragging = true;
      offX = e.clientX - mobileTokenRef.current.x;
      offY = e.clientY - mobileTokenRef.current.y;
      e.preventDefault();
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging) return;
      const nx = e.clientX - offX, ny = e.clientY - offY;
      mobileTokenRef.current = { x: nx, y: ny };
      setMobileTokenPos({ x: nx, y: ny });
    };
    const onMouseUp = () => { dragging = false; };
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [pandemoniumPhase]);

  // ── Idle behaviors ─────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const canAct = () =>
      !pointerDownRef.current && !isDizzyRef.current && phaseRef.current === "playing" && ballStateRef.current === "none";

    const scheduleNext = () => {
      if (idleActionTimerRef.current) clearTimeout(idleActionTimerRef.current);
      idleActionTimerRef.current = setTimeout(() => {
        if (!canAct()) { scheduleNext(); return; }
        const actions = ["jump", "roll", "dash"] as const;
        const action = actions[Math.floor(Math.random() * actions.length)];
        const p = physRef.current;

        if (action === "jump" && p.onGround) {
          p.vy = -(7 + Math.random() * 5);
          p.vx += (Math.random() - 0.5) * 6;
          p.angularV = p.vx * 0.02;
          say(pick("idleJump"));
        } else if (action === "roll") {
          const dir = Math.random() < 0.5 ? 1 : -1;
          p.vx = dir * (5 + Math.random() * 7);
          p.angularV = p.vx * 0.03;
          if (p.onGround) p.vy = -(2 + Math.random() * 2);
          say(pick("idleRoll"));
        } else if (action === "dash") {
          const mx = mousePosRef.current.x, my = mousePosRef.current.y;
          const dx = mx - p.x, dy = my - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const speed = 10 + Math.random() * 8;
          p.vx = (dx / dist) * speed;
          p.vy = (dy / dist) * speed - 3;
          p.angularV = p.vx * 0.025;
          say(pick("idleDash"));
        } else {
          scheduleNext(); return;
        }
        scheduleNext();
      }, 5000 + Math.random() * 10000);
    };

    scheduleNext();
    return () => { if (idleActionTimerRef.current) clearTimeout(idleActionTimerRef.current); };
  }, [phase, say]);

  // ── Dizzy ──────────────────────────────────────────────────
  const startDizzy = useCallback(() => {
    isDizzyRef.current = true; setIsDizzy(true); setDizzyLeft(DIZZY_MS);
    say(pick("dizzy"));
    let elapsed = 0;
    if (dizzyIntervalRef.current) clearInterval(dizzyIntervalRef.current);
    dizzyIntervalRef.current = setInterval(() => {
      elapsed += 500; setDizzyLeft(DIZZY_MS - elapsed);
      if (elapsed >= DIZZY_MS) {
        clearInterval(dizzyIntervalRef.current!);
        isDizzyRef.current = false; setIsDizzy(false);
        flingCountRef.current = 0; setDizzyLeft(0);
        say("Okay... I think I'm okay now... maybe.");
      }
    }, 500);
  }, [say]);

  // ── Beer ───────────────────────────────────────────────────
  const startBeer = useCallback(() => {
    setBeerActive(true);
    say(pick("beer"));
    unlockAchievement("germany");
    if (beerIntervalRef.current) clearInterval(beerIntervalRef.current);
    beerIntervalRef.current = setInterval(() => {
      const swing = (Math.random() - 0.4) * 35;
      setEmotion(e => Math.max(0, Math.min(MAX_STAT, e + swing)));
      say(pick("beer"));
    }, 2500);
    if (beerTimerRef.current) clearTimeout(beerTimerRef.current);
    beerTimerRef.current = setTimeout(() => {
      if (beerIntervalRef.current) clearInterval(beerIntervalRef.current);
      setBeerActive(false);
    }, BEER_MS);
  }, [say, unlockAchievement]);

  // ── Stop charge ────────────────────────────────────────────
  const stopCharge = useCallback(() => {
    if (chargeIntervalRef.current) { clearInterval(chargeIntervalRef.current); chargeIntervalRef.current = null; }
    if (chargeAutoRef.current) { clearTimeout(chargeAutoRef.current); chargeAutoRef.current = null; }
    chargeValRef.current = 0; chargeDirRef.current = 1; setChargeVal(0);
  }, []);

  // ── Fling ──────────────────────────────────────────────────
  const doFling = useCallback((power: number) => {
    if (isSleepingRef.current) {
      if (power >= MIN_FLING_POWER_TO_WAKE) {
        isSleepingRef.current = false; setIsSleeping(false);
        if (sleepTimerRef.current) { clearTimeout(sleepTimerRef.current); sleepTimerRef.current = null; }
        say(pick("wakeUp"));
      } else {
        return;
      }
    }
    const speed = 6 + power * 20;
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.0;
    const p = physRef.current;
    p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed;
    p.angularV = p.vx * 0.025; p.onGround = false;
    flingCountRef.current += 1;
    setEmotion(e => Math.max(0, e - 15));
    if (!isSleepingRef.current) say(pick("fling"));
    if (flingCountRef.current >= DIZZY_COUNT) startDizzy();
  }, [say, startDizzy]);

  const stopHoldTimers = useCallback(() => {
    if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; }
    if (holdFreeIntervalRef.current) { clearInterval(holdFreeIntervalRef.current); holdFreeIntervalRef.current = null; }
    stopCharge(); setHoldFreeProgress(0);
  }, [stopCharge]);

  // ── Pointer down ───────────────────────────────────────────
  const onPointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (phase !== "playing" || isDizzyRef.current || showStore || showLearning) return;
    e.preventDefault(); e.stopPropagation();
    const pt = "touches" in e ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : { x: (e as React.MouseEvent).clientX, y: (e as React.MouseEvent).clientY };
    const p = physRef.current;
    pointerDownRef.current = true;
    pointerStartRef.current = { x: pt.x, y: pt.y, t: Date.now() };
    pointerCurRef.current = { x: pt.x, y: pt.y };
    pointerOffRef.current = { x: pt.x - p.x, y: pt.y - p.y };
    velHistRef.current = [{ x: pt.x, y: pt.y, t: Date.now() }];
    holdPhaseRef.current = "holding"; setHoldPhase("holding"); setHoldFreeProgress(0);
    holdFreeStartRef.current = Date.now();
    holdFreeIntervalRef.current = setInterval(() => {
      setHoldFreeProgress(Math.min((Date.now() - holdFreeStartRef.current) / HOLD_FREE_MS, 1));
    }, 40);
    holdTimerRef.current = setTimeout(() => {
      if (!pointerDownRef.current || holdPhaseRef.current !== "holding") return;
      holdPhaseRef.current = "charging"; setHoldPhase("charging");
      if (holdFreeIntervalRef.current) { clearInterval(holdFreeIntervalRef.current); holdFreeIntervalRef.current = null; }
      chargeValRef.current = 0; chargeDirRef.current = 1;
      chargeIntervalRef.current = setInterval(() => {
        chargeValRef.current += chargeDirRef.current * 2.8;
        if (chargeValRef.current >= 100) { chargeValRef.current = 100; chargeDirRef.current = -1; }
        if (chargeValRef.current <= 0) { chargeValRef.current = 0; chargeDirRef.current = 1; }
        setChargeVal(chargeValRef.current);
      }, 25);
      chargeAutoRef.current = setTimeout(() => {
        if (pointerDownRef.current && holdPhaseRef.current === "charging") {
          pointerDownRef.current = false; holdPhaseRef.current = "idle"; setHoldPhase("idle");
          stopCharge(); doFling(chargeValRef.current / 100);
        }
      }, CHARGE_MS);
    }, HOLD_FREE_MS);
  };

  // ── Pointer move ───────────────────────────────────────────
  const onPointerMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!pointerDownRef.current) return;
    const pt = "touches" in e ? { x: (e as TouchEvent).touches[0].clientX, y: (e as TouchEvent).touches[0].clientY } : { x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY };
    pointerCurRef.current = { x: pt.x, y: pt.y };
    const dx = pt.x - pointerStartRef.current.x, dy = pt.y - pointerStartRef.current.y;
    const moveThreshold = isSleepingRef.current ? 60 : 10;
    const moved = Math.sqrt(dx * dx + dy * dy) > moveThreshold;
    if (moved && holdPhaseRef.current === "charging") return;
    if (moved && holdPhaseRef.current === "holding") { holdPhaseRef.current = "idle"; setHoldPhase("idle"); stopHoldTimers(); }
    const p = physRef.current;
    p.x = pt.x - pointerOffRef.current.x; p.y = pt.y - pointerOffRef.current.y;
    p.vx = 0; p.vy = 0;
    if (petRef.current) petRef.current.style.transform = `translate(${p.x - PET_HALF}px, ${p.y - PET_HALF}px)`;
    const now = Date.now();
    velHistRef.current.push({ x: pt.x, y: pt.y, t: now });
    while (velHistRef.current.length > 1 && now - velHistRef.current[0].t > 80) velHistRef.current.shift();
  }, [stopHoldTimers]);

  // ── Pointer up ─────────────────────────────────────────────
  const onPointerUp = useCallback(() => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;
    const hp = holdPhaseRef.current;
    holdPhaseRef.current = "idle"; setHoldPhase("idle");
    stopHoldTimers();
    if (hp === "charging") { doFling(chargeValRef.current / 100); return; }
    const elapsed = Date.now() - pointerStartRef.current.t;
    const dx = pointerCurRef.current.x - pointerStartRef.current.x;
    const dy = pointerCurRef.current.y - pointerStartRef.current.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (elapsed < 250 && dist < 12) {
      clickCountRef.current += 1;
      setPetAnim(true); setTimeout(() => setPetAnim(false), 400);
      if (clickCountRef.current >= PET_CLICKS_NEEDED) {
        clickCountRef.current = 0;
        setEmotion(em => Math.min(MAX_STAT, em + 20));
        say(pick("petted"));
      }
      return;
    }
    const hist = velHistRef.current, p = physRef.current;
    if (hist.length >= 2) {
      const dt = (hist[hist.length - 1].t - hist[0].t) / 1000;
      if (dt > 0.001) {
        p.vx = ((hist[hist.length - 1].x - hist[0].x) / dt) * 0.055;
        p.vy = ((hist[hist.length - 1].y - hist[0].y) / dt) * 0.055;
        p.angularV = p.vx * 0.02;
        if (isSleepingRef.current) {
          const throwSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
          if (throwSpeed >= MIN_FLING_POWER_TO_WAKE * 10) {
            isSleepingRef.current = false; setIsSleeping(false);
            if (sleepTimerRef.current) { clearTimeout(sleepTimerRef.current); sleepTimerRef.current = null; }
            say(pick("wakeUp"));
          } else {
            p.vx = 0; p.vy = 0;
          }
        }
      }
    }
  }, [stopHoldTimers, doFling, say]);

  useEffect(() => {
    window.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);
    window.addEventListener("touchmove", onPointerMove, { passive: false });
    window.addEventListener("touchend", onPointerUp);
    return () => {
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("mouseup", onPointerUp);
      window.removeEventListener("touchmove", onPointerMove);
      window.removeEventListener("touchend", onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  // ── Feed / Drink ───────────────────────────────────────────
  const isLunchTime = gameMinute >= LUNCH_START && gameMinute < LUNCH_END;

  const tryFeed = () => {
    if (phase !== "playing" || isDizzy) return;
    if (isSleepingRef.current) return;
    if (isFloatersRef.current) { say(pick("floaterBlocked")); return; }
    if (isLunchTime) {
      setHunger(h => Math.min(MAX_STAT, h + 35));
      setEmotion(e => Math.min(MAX_STAT, e + 5));
      say(pick("lunch"));
    } else {
      say(pick("noFood"));
      openStore("It's not lunch time! Buy food from the store.");
    }
  };

  const tryDrink = () => {
    if (phase !== "playing" || isDizzy) return;
    if (isSleepingRef.current) return;
    if (isFloatersRef.current) { say(pick("floaterBlocked")); return; }
    if (isLunchTime) {
      setThirst(t => Math.min(MAX_STAT, t + 35));
      setEmotion(e => Math.min(MAX_STAT, e + 5));
      say(pick("drank"));
    } else {
      say("I could go for somethin' to drink...");
      openStore("Buy drinks from the store outside lunch!");
    }
  };

  // ── Store ──────────────────────────────────────────────────
  const openStore = (msg = "") => {
    // 1/10 chance Arby's appears
    setArbysVisible(Math.random() < 0.1);
    // Pick 0-2 random items to surcharge 50%
    const shuffled = [...STORE].sort(() => Math.random() - 0.5);
    const surchargeCount = Math.floor(Math.random() * 3); // 0, 1, or 2
    const newSurcharged = new Set(shuffled.slice(0, surchargeCount).map(i => i.id));
    setSurchargedItems(newSurcharged);
    // Separately: 35% chance one item costs 999
    let nineId: string | null = null;
    if (Math.random() < 0.35) {
      const candidates = STORE.filter(i => !newSurcharged.has(i.id) && i.id !== "arbys");
      nineId = candidates[Math.floor(Math.random() * candidates.length)].id;
    }
    setNineNineNineItemId(nineId);
    setStoreMsg(msg);
    setShowStore(true);
  };

  const getItemPrice = (item: typeof STORE[number]) => {
    if (nineNineNineItemId === item.id) return 999;
    const demand = purchaseCountsRef.current[item.id] ?? 0;
    const demandMultiplier = 1 + Math.min(demand * 0.2, 2); // up to 3x from demand
    const demandPrice = Math.round(item.price * demandMultiplier);
    return surchargedItems.has(item.id) ? Math.round(demandPrice * 1.5) : demandPrice;
  };

  const forceFeedArbys = () => {
    setArbysHeld(false);
    unlockAchievement("arbys_forcefed");
    say(pick("arbysChoke"));
    setTimeout(() => triggerDeath(), 2200);
  };

  const buyItem = (item: typeof STORE[number]) => {
    if (item.id === "arbys") {
      const price = getItemPrice(item);
      if (coinsRef.current < price) { setStoreMsg(`Not enough coins! Need ${price}🪙`); return; }
      setCoins(c => c - price); coinsRef.current -= price;
      purchaseCountsRef.current[item.id] = (purchaseCountsRef.current[item.id] ?? 0) + 1;
      setArbysHeld(true);
      say(pick("arbysRefuse"));
      setStoreMsg("She won't eat it. You'll have to force her.");
      return;
    }
    if (item.id === "trampoline") {
      if (trampolineActiveRef.current) { setStoreMsg("There's already a trampoline!"); return; }
      const price = getItemPrice(item);
      if (coinsRef.current < price) { setStoreMsg(`Not enough coins! Need ${price}🪙`); return; }
      setCoins(c => c - price); coinsRef.current -= price;
      purchaseCountsRef.current[item.id] = (purchaseCountsRef.current[item.id] ?? 0) + 1;
      trampolineXRef.current = 80 + Math.random() * (window.innerWidth - 160);
      trampolineActiveRef.current = true; setTrampolineActive(true);
      say("A TRAMPOLINE!! I'm gonna jump on it RIGHT NOW.");
      setStoreMsg(`Bought ${item.emoji} ${item.name}!`); return;
    }
    if (item.id === "toyball") {
      if (ballStateRef.current !== "none") { setStoreMsg("Osaka already has a ball!"); return; }
      const price = getItemPrice(item);
      if (coinsRef.current < price) { setStoreMsg(`Not enough coins! Need ${price}🪙`); return; }
      setCoins(c => c - price); coinsRef.current -= price;
      purchaseCountsRef.current[item.id] = (purchaseCountsRef.current[item.id] ?? 0) + 1;
      const bx = 120 + Math.random() * (window.innerWidth - 240);
      const by = window.innerHeight - BALL_R - 5;
      ballPhysRef.current = { x: bx, y: by, vx: 0, vy: 0, angle: 0 };
      ballStateRef.current = "in_world"; setBallState("in_world");
      say("Oh! A ball!! I'm gonna go get it!");
      setStoreMsg(`Bought ${item.emoji} ${item.name}!`); return;
    }
    const price = getItemPrice(item);
    if (coinsRef.current < price) {
      setStoreMsg(`Not enough coins! Need ${price}🪙`); return;
    }
    setCoins(c => c - price);
    coinsRef.current -= price;
    purchaseCountsRef.current[item.id] = (purchaseCountsRef.current[item.id] ?? 0) + 1;
    if (item.type === "food") {
      setHunger(h => Math.min(MAX_STAT, h + item.effect));
      say(pick("fed"));
    } else {
      setThirst(t => Math.min(MAX_STAT, t + item.effect));
      if ((item as typeof STORE[number] & { special?: string }).special === "beer") {
        startBeer();
      } else {
        say(pick("drank"));
      }
    }
    setStoreMsg(`Bought ${item.emoji} ${item.name}!`);
  };

  // ── Study ──────────────────────────────────────────────────
  const openStudy = (subject: "math" | "english") => {
    const pool = subject === "math" ? MATH_QA : ENGLISH_QA;
    const qa = pool[Math.floor(Math.random() * pool.length)];
    setLesson({ ...qa, subject });
    setLessonPhase("question");
    setLessonCorrect(false);
  };

  const revealAnswer = () => {
    // ~1/12 chance Osaka actually gets it right
    const gotItRight = Math.random() < 1 / 12;
    setLessonCorrect(gotItRight);
    setLessonPhase("answer");
    if (!isSleepingRef.current) {
      const reward = gotItRight ? STUDY_REWARD * 5 : STUDY_REWARD;
      setCoins(c => c + reward);
      coinsRef.current += reward;
    }
    if (gotItRight) setEmotion(e => Math.min(MAX_STAT, e + 10));
  };

  // ── Restart ────────────────────────────────────────────────
  const restart = () => {
    if (deathAudioRef.current) { deathAudioRef.current.pause(); deathAudioRef.current.currentTime = 0; }
    if (deathIntervalRef.current) { clearInterval(deathIntervalRef.current); deathIntervalRef.current = null; }
    const w = window.innerWidth, h = window.innerHeight;
    physRef.current = { x: w / 2, y: h - PET_HALF - 2, vx: 0, vy: 0, angle: 0, angularV: 0, onGround: true };
    setHunger(75); setThirst(75); setEmotion(80);
    flingCountRef.current = 0; isDizzyRef.current = false; setIsDizzy(false); setDizzyLeft(0);
    allDeadRef.current = 0; setAllDeadMs(0);
    gameMinuteRef.current = GAME_START_MINUTE; setGameMinute(GAME_START_MINUTE);
    setCoins(0); coinsRef.current = 0;
    setBeerActive(false); setDeathGrayscale(0); deathGrayscaleRef.current = 0;
    clickCountRef.current = 0; setShowStore(false); setSurchargedItems(new Set()); setNineNineNineItemId(null); purchaseCountsRef.current = {}; setShowLearning(false); setLesson(null);
    trampolineActiveRef.current = false; setTrampolineActive(false); setTrampolinePieces([]);
    if (trampolineTimerRef.current) { clearInterval(trampolineTimerRef.current); trampolineTimerRef.current = null; }
    isFloatersRef.current = false; setIsFloaters(false); setFloatersLeft(0);
    if (floatersTimerRef.current) { clearInterval(floatersTimerRef.current); floatersTimerRef.current = null; }
    isSleepingRef.current = false; setIsSleeping(false);
    if (sleepTimerRef.current) { clearTimeout(sleepTimerRef.current); sleepTimerRef.current = null; }
    ballStateRef.current = "none"; setBallState("none"); ballThrowAtRef.current = 0;
    stopPandemonium();
    if (deathFullyCompletedRef.current) {
      unlockAchievement("waited5min");
      deathFullyCompletedRef.current = false;
    }
    setPhase("playing"); phaseRef.current = "playing";
    say("Ah... I'm back. What happened?");
  };

  // ── Derived ────────────────────────────────────────────────
  const emotionState = (() => {
    if (isDizzy || beerActive) return beerActive ? "happy" : "sick";
    const lo = Math.min(emotion, hunger, thirst);
    if (lo <= 0) return "sick";
    if (hunger < 20) return "angry";
    if (thirst < 20) return "angry";
    if (emotion < 20) return "sad";
    if (lo > 70) return "happy";
    return "content";
  })();
  const emotionColor = { happy: "#22c55e", content: "#4ade80", sad: "#60a5fa", angry: "#f97316", sick: "#a78bfa" }[emotionState];
  const baseFace  = { happy: "( ^◡^ )", content: "( •◡• )", sad: "( T_T )", angry: "( >_< )", sick: "( x_x )" }[emotionState];
  const emotionFace = isSleeping ? "( -_-)zzz" : isFloaters ? "( ⊙_⊙)" : baseFace;

  const hungerColor = hunger < 30 ? "#ef4444" : "#facc15";
  const thirstColor = thirst < 30 ? "#ef4444" : "#38bdf8";
  const dm = darkMode;

  // Format game time
  const fmtTime = (min: number) => {
    const h = Math.floor(min / 60) % 24;
    const m = min % 60;
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
  };

  const isDying = phase === "dying";
  const isGameover = phase === "gameover";
  const location = getLocation(gameMinute);

  return (
    <div className={`world ${dm ? "dark" : ""} ${isDying || isGameover ? "world-dead" : ""}`}>
      {!(isDying || isGameover) && (
        classicBg
          ? <div className="dot-bg" />
          : <div className={`location-bg location-${location}`} />
      )}

      {/* ── Stats card ── */}
      {!(isDying || isGameover) && (
        <div className={`ui-card ${dm ? "ui-card-dark" : ""}`}>
          <div className="card-header">
            <span className="card-name">Osaka</span>
            <div className="card-header-right">
              <span className="coin-badge">🪙 {coins}</span>
              <button className={`dark-btn ${classicBg ? "dark-btn-on" : ""}`} onClick={() => setClassicBg(b => !b)} title="Toggle background style">🗺</button>
              <button className={`dark-btn ${dm ? "dark-btn-on" : ""}`} onClick={() => setDarkMode(d => !d)}>{dm ? "☀" : "🌙"}</button>
              <span className="heart-icon" style={{ color: emotionColor }}>♥</span>
            </div>
          </div>

          {/* Clock */}
          <div className={`clock-row ${isLunchTime ? "clock-lunch" : ""}`}>
            <span>{isLunchTime ? "🍱 LUNCH TIME!" : LOCATION_EMOJI[location]} {fmtTime(gameMinute)}</span>
            <span className="location-badge">{LOCATION_LABEL[location]}</span>
            {isLunchTime && <span className="lunch-badge">Free food!</span>}
          </div>

          <StatBlock label="Happy"  val={emotion} color={emotionColor} dm={dm} />
          <StatBlock label="Hunger" val={hunger}  color={hungerColor}  dm={dm} />
          <StatBlock label="Thirst" val={thirst}  color={thirstColor}  dm={dm} />

          {allDeadMs > 0 && (
            <div className="death-block">
              <span>Osaka is fading... {((DEATH_MS - allDeadMs) / 1000).toFixed(0)}s</span>
              <div className="death-track"><div className="death-fill" style={{ width: `${(allDeadMs / DEATH_MS) * 100}%` }} /></div>
            </div>
          )}
        </div>
      )}

      {/* ── Achievements button ── */}
      {!(isDying || isGameover) && (
        <button className="btn btn-achievements ach-open-btn-fixed" onClick={() => setShowAchievements(true)}>
          🏆 <span className="ach-count">{unlockedAchievements.size}/{ACHIEVEMENTS.length}</span>
        </button>
      )}

      {/* ── Buttons ── */}
      {phase === "playing" && (
        <div className="ui-actions">
          <button className={`btn btn-feed ${isLunchTime ? "" : "btn-dimmed"}`} onClick={tryFeed} disabled={isDizzy}>
            🍙 {isLunchTime ? "Feed" : "Feed*"}
          </button>
          <button className={`btn btn-drink ${isLunchTime ? "" : "btn-dimmed"}`} onClick={tryDrink} disabled={isDizzy}>
            💧 {isLunchTime ? "Drink" : "Drink*"}
          </button>
          <button className="btn btn-store" onClick={() => openStore()}>🛒 Store</button>
          <button className="btn btn-study" onClick={() => { setLesson(null); setShowLearning(true); }}>📚 Study</button>
        </div>
      )}

      {/* ── Beer indicator ── */}
      {beerActive && (
        <div className="beer-hud">🍺 Osaka had a beer...</div>
      )}

      {/* ── Dizzy ── */}
      {isDizzy && (
        <div className="dizzy-hud">★ dizzy for {(dizzyLeft / 1000).toFixed(1)}s ★</div>
      )}

      {/* ── Eye floaters ── */}
      {isFloaters && (
        <div className="floaters-hud">👁️ eye floaters... {(floatersLeft / 1000).toFixed(1)}s</div>
      )}

      {/* ── Sleeping ── */}
      {isSleeping && (
        <div className="sleep-hud">💤 asleep · fling hard to wake!</div>
      )}

      {/* ── Charge HUD ── */}
      {holdPhase !== "idle" && !(isDying || isGameover) && (
        <div className={`hud-charge ${dm ? "hud-dark" : ""}`}>
          {holdPhase === "holding" && (
            <><div className="hud-label">Holding... keep holding to charge fling</div>
            <div className="hud-track-base"><div className="hud-fill-blue" style={{ width: `${holdFreeProgress * 100}%` }} /></div></>
          )}
          {holdPhase === "charging" && (
            <><div className="hud-label hud-orange">Release to fling!</div>
            <div className="hud-track-base">
              <div className="hud-fill-power" style={{ width: `${chargeVal}%`, background: chargeVal > 70 ? "#ef4444" : chargeVal > 40 ? "#f97316" : "#22c55e" }} />
            </div>
            <div className="hud-power-label">{chargeVal < 33 ? "Weak" : chargeVal < 66 ? "Medium" : "STRONG!"}</div></>
          )}
        </div>
      )}

      {/* ── Ball ── */}
      {ballState !== "none" && (
        <div ref={ballRef} className="ball-root">🎾</div>
      )}

      {/* ── Trampoline ── */}
      {trampolineActive && (
        <div
          className={`trampoline-root${trampolineBouncing ? " trampoline-bouncing" : ""}`}
          style={{ left: trampolineXRef.current - 50, bottom: 0 }}
        >
          <div className="trampoline-mat" />
          <div className="trampoline-legs">
            <div className="trampoline-leg trampoline-leg-left" />
            <div className="trampoline-leg trampoline-leg-right" />
          </div>
          <div className="trampoline-springs">
            {[...Array(5)].map((_, i) => <div key={i} className="trampoline-spring" />)}
          </div>
        </div>
      )}

      {/* ── Trampoline explosion pieces ── */}
      {trampolinePieces.map(p => {
        const tx = Math.cos(p.angle * Math.PI / 180) * p.dist;
        const ty = Math.sin(p.angle * Math.PI / 180) * p.dist;
        return (
          <div
            key={p.id}
            className="trampoline-piece"
            style={{
              left: trampolineXRef.current,
              bottom: 70,
              ["--tx" as string]: `${tx}px`,
              ["--ty" as string]: `${-Math.abs(ty)}px`,
              ["--rot" as string]: `${p.angle * 5}deg`,
            }}
          >
            {p.shape}
          </div>
        );
      })}

      {/* ── Pet sprite ── */}
      <div
        ref={petRef}
        className={`pet-root ${isDying || isGameover ? "pet-dying" : ""}`}
        style={{ width: PET_SIZE, height: PET_SIZE }}
        onMouseDown={!(isDying || isGameover) ? onPointerDown : undefined}
        onTouchStart={!(isDying || isGameover) ? onPointerDown : undefined}
      >
        {showDialogue && !(isDying || isGameover) && (
          <div className={`bubble ${dialogueFade ? "bubble-fade" : ""}`}>{dialogue}</div>
        )}
        {!(isDying || isGameover) && isSleeping && (
          <div className="pet-zzz">Z z z</div>
        )}
        {!(isDying || isGameover) && <div className="pet-face">{emotionFace}</div>}
        <div
          className={`pet-sq ${petAnim ? "pet-bounce" : ""} ${isDizzy ? "pet-dizzy" : ""} ${trampolineBouncing ? "pet-trampoline-bounce" : ""}`}
          style={{
            width: PET_SIZE, height: PET_SIZE,
            filter: isDying || isGameover ? `grayscale(${deathGrayscale})` : undefined,
          }}
        >
          <img src={osakaImg} alt="Osaka" draggable={false} />
        </div>
        {!(isDying || isGameover) && <div className="pet-hint">click to pet · hold 5s to fling</div>}
      </div>

      {/* ── Achievements modal ── */}
      {showAchievements && (
        <div className="modal-overlay" onClick={() => setShowAchievements(false)}>
          <div className={`modal-box ach-modal ${dm ? "modal-dark" : ""}`} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span>🏆 Achievements ({unlockedAchievements.size}/{ACHIEVEMENTS.length})</span>
              <button className="modal-close" onClick={() => setShowAchievements(false)}>✕</button>
            </div>
            <div className="ach-list">
              {ACHIEVEMENTS.map(ach => {
                const unlocked = unlockedAchievements.has(ach.id);
                return (
                  <div key={ach.id} className={`ach-item ${unlocked ? "ach-unlocked" : "ach-locked"} ${dm ? "ach-item-dark" : ""}`}>
                    <div className="ach-icon-wrap">
                      <img src={ach.img} className="ach-icon" alt={ach.title} style={!unlocked ? { filter: "grayscale(1) brightness(0.5)" } : undefined} />
                    </div>
                    <div className="ach-info">
                      <span className="ach-title">{ach.title}</span>
                      <span className="ach-desc">{ach.desc}</span>
                    </div>
                    {unlocked && <span className="ach-check">✓</span>}
                  </div>
                );
              })}
            </div>
            <button className="ach-clear-btn" onClick={clearAchievements}>Clear all achievements</button>
          </div>
        </div>
      )}

      {/* ── Store modal ── */}
      {showStore && (
        <div className="modal-overlay" onClick={() => setShowStore(false)}>
          <div className={`modal-box ${dm ? "modal-dark" : ""}`} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span>🛒 Pet Store</span>
              <button className="modal-close" onClick={() => setShowStore(false)}>✕</button>
            </div>
            {storeMsg && <div className="store-msg">{storeMsg}</div>}
            <div className="store-balance">Balance: 🪙 {coins}</div>
            <div className="store-items">
              {(["food", "drink", "toy"] as const).map(section => {
                const sectionItems = STORE.filter(i => i.type === section && (i.id !== "arbys" || arbysVisible));
                const sectionLabel = section === "food" ? "🍱 Food" : section === "drink" ? "🧃 Drinks" : "🎮 Misc";
                return (
                  <div key={section} className="store-section">
                    <div className={`store-section-header ${dm ? "store-section-header-dark" : ""}`}>{sectionLabel}</div>
                    {sectionItems.map(item => (
                      <div key={item.id} className={`store-item ${dm ? "store-item-dark" : ""}`}>
                        {item.id === "arbys"
                          ? <img src={publicAsset("arbys.jpeg")} className="store-item-img" alt="Arby's" />
                          : <span className="store-emoji">{item.emoji}</span>}
                        <div className="store-info">
                          <span className="store-name">
                            {item.name}
                            {(purchaseCountsRef.current[item.id] ?? 0) >= 3 && item.id !== "arbys" && <span className="store-demand-badge"> 📈 in demand</span>}
                          </span>
                          <span className="store-desc">
                            {item.id === "trampoline"
                              ? "She bounces on it every once in a while · +10 happy per jump"
                              : item.id === "toyball"
                              ? "Osaka goes to fetch & throw it! (chaos may ensue)"
                              : item.id === "arbys"
                              ? "+100 hunger"
                              : item.type === "food" ? `+${item.effect} hunger` : `+${item.effect} thirst`}
                            {(item as { special?: string }).special === "beer" ? " · mood swings 🌀" : ""}
                            {surchargedItems.has(item.id) ? " · ✨ special pricing today" : ""}
                            {nineNineNineItemId === item.id ? " · 🚨 extremely special pricing today" : ""}
                          </span>
                        </div>
                        {(item.id === "toyball" && ballState !== "none") || (item.id === "trampoline" && trampolineActive) ? (
                          <button className="store-buy" disabled style={{ opacity: 0.45, cursor: "not-allowed" }}>✓ owned</button>
                        ) : (
                          <button
                            className={`store-buy ${coins < getItemPrice(item) ? "store-buy-broke" : ""} ${surchargedItems.has(item.id) || nineNineNineItemId === item.id ? "store-buy-expensive" : ""}`}
                            onClick={() => buyItem(item)}
                          >
                            🪙 {getItemPrice(item)}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="store-note">* Earn coins by keeping all bars above 90, or by studying.</div>
          </div>
        </div>
      )}

      {/* ── Learning modal ── */}
      {showLearning && (
        <div className="modal-overlay" onClick={() => { setShowLearning(false); setLesson(null); }}>
          <div className={`modal-box ${dm ? "modal-dark" : ""}`} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span>📚 Study Time</span>
              <button className="modal-close" onClick={() => { setShowLearning(false); setLesson(null); }}>✕</button>
            </div>
            {!lesson ? (
              <div className="study-pick">
                <p className="study-intro">What should Osaka study?</p>
                <div className="study-buttons">
                  <button className="study-btn" onClick={() => openStudy("math")}>➕ Math</button>
                  <button className="study-btn" onClick={() => openStudy("english")}>🔤 English</button>
                </div>
              </div>
            ) : (
              <div className="study-session">
                <div className="study-subject">{lesson.subject === "math" ? "📐 Math" : "📖 English"}</div>
                <div className="study-question">"{lesson.q}"</div>
                {lessonPhase === "question" ? (
                  <>
                    <div className="study-thinking">Osaka is thinking...</div>
                    <button className="study-btn" onClick={revealAnswer}>See her answer</button>
                  </>
                ) : (
                  <>
                    {lessonCorrect ? (
                      <div className="study-answer study-correct">"{lesson.correct}"</div>
                    ) : (
                      <div className="study-answer">"{lesson.a}"</div>
                    )}
                    <div className="study-reward">
                      {lessonCorrect
                        ? `✨ She got it right?! +${STUDY_REWARD * 5} 🪙`
                        : `+${STUDY_REWARD} 🪙 earned (for trying)`}
                    </div>
                    <button className="study-btn" onClick={() => { setLesson(null); }}>Try another</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Pandemonium ── */}
      {pandemoniumPhase !== "none" && (() => {
        const W = window.innerWidth, H = window.innerHeight;
        const cx = W / 2, cy = H / 2;
        const ZONE_R = 28;
        return (
          <div className={`pandemonium-root ${miniGameShaking ? "pandemonium-shake" : ""}`}>
            <img
              src={publicAsset("ishowspeed.jpeg")}
              className="pandemonium-img"
              style={{ left: pandemoniumPos.x, top: pandemoniumPos.y, width: pandemoniumSize, height: pandemoniumSize }}
              alt="Ishowspeed"
            />
            {pandemoniumPhase === "minigame" && (
              <>
                <div className="pandemonium-hud">
                  <div className="pandemonium-title">⚠ ISHOWSPEED ⚠</div>
                  <div className="pandemonium-instruction">Drag the eye into the ring and hold it for 1.5 seconds!</div>
                  <div className="pandemonium-bar-wrap">
                    <div className="pandemonium-bar-fill" style={{ width: `${Math.min(miniGameProgress / 1500, 1) * 100}%` }} />
                  </div>
                  <div className="pandemonium-knocks">Knocks remaining: {Math.max(0, 5 - pandemoniumKnocks)}</div>
                </div>
                {/* Center zone ring — outside hud so fixed positioning is relative to viewport */}
                <div className="pandemonium-zone" style={{ left: cx - ZONE_R, top: cy - ZONE_R, width: ZONE_R * 2, height: ZONE_R * 2 }} />
                {/* Draggable token — outside hud for correct fixed positioning */}
                <div
                  ref={mobileTokenElRef}
                  className="pandemonium-token"
                  style={{ left: mobileTokenPos.x - 19, top: mobileTokenPos.y - 19 }}
                >👁️</div>
              </>
            )}
          </div>
        );
      })()}

      {/* ── Admin Panel ── */}
      {showAdmin && (
        <div className="modal-overlay" onClick={() => setShowAdmin(false)}>
          <div className={`modal-box admin-box ${dm ? "modal-dark" : ""} ${adminPage === 1 ? "admin-box-touhou" : ""}`} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span>{adminPage === 0 ? "🔧 Admin Panel" : "⑨ TOUHOU-Panel"}</span>
              <button className="modal-close" onClick={() => setShowAdmin(false)}>✕</button>
            </div>
            {/* Page tabs */}
            <div className="admin-tabs">
              <button className={`admin-tab ${adminPage === 0 ? "admin-tab-active" : ""}`} onClick={() => setAdminPage(0)}>🔧 Stats</button>
              <button className={`admin-tab ${adminPage === 1 ? "admin-tab-active touhou-tab-active" : ""}`} onClick={() => setAdminPage(1)}>⑨ TOUHOU-Panel</button>
            </div>

            {adminPage === 0 && (
              <div className="admin-grid">
                <div className="admin-row">
                  <label>Hunger</label>
                  <input type="number" min={0} max={100} value={adminHunger} onChange={e => setAdminHunger(e.target.value)} className="admin-input" />
                  <button className="admin-set-btn" onClick={() => { const v = Math.max(0, Math.min(100, Number(adminHunger))); setHunger(v); statsRef.current.hunger = v; }}>Set</button>
                </div>
                <div className="admin-row">
                  <label>Thirst</label>
                  <input type="number" min={0} max={100} value={adminThirst} onChange={e => setAdminThirst(e.target.value)} className="admin-input" />
                  <button className="admin-set-btn" onClick={() => { const v = Math.max(0, Math.min(100, Number(adminThirst))); setThirst(v); statsRef.current.thirst = v; }}>Set</button>
                </div>
                <div className="admin-row">
                  <label>Happy</label>
                  <input type="number" min={0} max={100} value={adminEmotion} onChange={e => setAdminEmotion(e.target.value)} className="admin-input" />
                  <button className="admin-set-btn" onClick={() => { const v = Math.max(0, Math.min(100, Number(adminEmotion))); setEmotion(v); statsRef.current.emotion = v; }}>Set</button>
                </div>
                <div className="admin-row">
                  <label>Coins</label>
                  <input type="number" min={0} value={adminCoins} onChange={e => setAdminCoins(e.target.value)} className="admin-input" />
                  <button className="admin-set-btn" onClick={() => { const v = Math.max(0, Number(adminCoins)); setCoins(v); coinsRef.current = v; }}>Set</button>
                </div>
              </div>
            )}

            {adminPage === 1 && (
              <div className="touhou-panel">
                <div className="touhou-header-bar">
                  <span className="touhou-bullet">❋</span>
                  <span className="touhou-title-text">GENSOKYO BROADCAST SYSTEM</span>
                  <span className="touhou-bullet">❋</span>
                </div>
                <div className="touhou-subtitle">Summon RNG-based incidents upon the pet</div>
                <div className="touhou-events">
                  <div className="touhou-event-card">
                    <img src={publicAsset("achievements/fat_apple.png")} className="touhou-event-img" alt="Bad Apple" />
                    <div className="touhou-event-info">
                      <div className="touhou-event-name">Bad Apple !!</div>
                      <div className="touhou-event-prob">1 / 100,000 per sec</div>
                    </div>
                    <button className="touhou-btn touhou-btn-apple" onClick={() => { setBadApple(true); unlockAchievement("badapple"); }}>INVOKE</button>
                  </div>
                  <div className="touhou-event-card">
                    <img src={publicAsset("achievements/andlive.png")} className="touhou-event-img" alt="Random Death" />
                    <div className="touhou-event-info">
                      <div className="touhou-event-name">Random Death</div>
                      <div className="touhou-event-prob">1 / 10,000 per sec</div>
                    </div>
                    <button className="touhou-btn touhou-btn-death" onClick={() => { setShowAdmin(false); unlockAchievement("and_live"); triggerDeath(); }}>INVOKE</button>
                  </div>
                  <div className="touhou-event-card">
                    <img src={publicAsset("achievements/ishowspeed.jpeg")} className="touhou-event-img" alt="Ishowspeed" />
                    <div className="touhou-event-info">
                      <div className="touhou-event-name">Ishowspeed</div>
                      <div className="touhou-event-prob">1 / 50,000 per sec</div>
                    </div>
                    <button className="touhou-btn touhou-btn-speed" onClick={() => { setShowAdmin(false); triggerPandemonium(); }}>INVOKE</button>
                  </div>
                  <div className="touhou-event-card">
                    <img src={publicAsset("achievements/kocmoc.jpeg")} className="touhou-event-img" alt="KOCMOC" />
                    <div className="touhou-event-info">
                      <div className="touhou-event-name">KOCMOC Unleashed</div>
                      <div className="touhou-event-prob">1 / 5,000 per sec</div>
                    </div>
                    <button className="touhou-btn touhou-btn-kocmoc" onClick={() => {
                      const W = window.innerWidth, H = window.innerHeight;
                      const ovalId = ++kocmocIdRef.current;
                      const oval = { id: ovalId, x: W * 0.15 + Math.random() * W * 0.7, y: H * 0.15 + Math.random() * H * 0.7, rotation: Math.random() * 360 };
                      setKocmocOvals(prev => [...prev, oval]);
                      unlockAchievement("kocmoc");
                      setTimeout(() => setKocmocOvals(prev => prev.filter(o => o.id !== ovalId)), 15000);
                    }}>INVOKE</button>
                  </div>
                  <div className="touhou-event-card">
                    <img src={publicAsset("achievements/kocmoc.jpeg")} className="touhou-event-img" alt="Trampoline Break" style={{ filter: "sepia(1) hue-rotate(270deg)" }} />
                    <div className="touhou-event-info">
                      <div className="touhou-event-name">Trampoline Break</div>
                      <div className="touhou-event-prob">1 / 100 per bounce (if owned)</div>
                    </div>
                    <button
                      className="touhou-btn touhou-btn-trampoline"
                      disabled={!trampolineActive}
                      title={trampolineActive ? "Explode the trampoline" : "No trampoline active"}
                      onClick={() => { setShowAdmin(false); breakTrampoline(); }}
                    >INVOKE</button>
                  </div>
                  <div className="touhou-event-card">
                    <img src={publicAsset("achievements/gameshow.png")} className="touhou-event-img" alt="Gameshow" />
                    <div className="touhou-event-info">
                      <div className="touhou-event-name">Gameshow</div>
                      <div className="touhou-event-prob">1 / 25,000 per sec</div>
                    </div>
                    <button className="touhou-btn touhou-btn-gameshow" onClick={() => {
                      if (gameshowQRef.current) return;
                      const q = buildGameshowQuestion();
                      gameshowQRef.current = q;
                      setGameshowQ(q);
                      setGameshowInput("");
                      setGameshowTimeLeft(GAMESHOW_TIME_MS);
                      say(pick("gameshowBeg"));
                      setShowAdmin(false);
                    }}>INVOKE</button>
                  </div>
                </div>
                <div className="touhou-footer">✦ Perfect Cherry Blossom ✦</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Bad Apple overlay (always in DOM for preloading) ── */}
      <div className="bad-apple-overlay" style={{ display: badApple ? "flex" : "none" }}>
        <video
          ref={badAppleVideoRef}
          src={publicAsset("bad-apple.mp4")}
          preload="auto"
          className="bad-apple-video"
          onEnded={() => setBadApple(false)}
        />
      </div>

      {/* ── Arby's Force Feed ── */}
      {arbysHeld && !(isDying || isGameover) && (
        <div className="arbys-forcefeed">
          <img src={publicAsset("arbys.jpeg")} className="arbys-ff-img" alt="Arby's" />
          <div className="arbys-ff-text">She won't eat it.</div>
          <button className="arbys-ff-btn" onClick={forceFeedArbys}>Force Feed</button>
        </div>
      )}

      {/* ── KOCMOC Unleashed ── */}
      {kocmocOvals.map(oval => (
        <div
          key={oval.id}
          className="kocmoc-oval"
          style={{
            left: oval.x,
            top: oval.y,
            transform: `translate(-50%, -50%) rotate(${oval.rotation}deg)`,
          }}
        />
      ))}

      {/* ── Gameshow overlay ── */}
      {gameshowQ && (
        <div className="gameshow-overlay">
          <div className="gameshow-stage">
            <div className="gameshow-stool">
              <div className="gameshow-osaka">🧒</div>
              <div className="gameshow-stool-top" />
              <div className="gameshow-stool-leg" />
            </div>
            <div className="gameshow-timer">
              <div className="gameshow-timer-num">{(gameshowTimeLeft / 1000).toFixed(1)}s</div>
              <div className="gameshow-timer-bar">
                <div
                  className="gameshow-timer-fill"
                  style={{ width: `${(gameshowTimeLeft / GAMESHOW_TIME_MS) * 100}%` }}
                />
              </div>
            </div>
            <div className="gameshow-card">
              <div className="gameshow-prompt">{gameshowQ.prompt}</div>
              <div className="gameshow-hint">{gameshowQ.hint}</div>
              <form
                className="gameshow-form"
                onSubmit={e => { e.preventDefault(); submitGameshow(); }}
              >
                <input
                  className="gameshow-input"
                  autoFocus
                  value={gameshowInput}
                  onChange={e => setGameshowInput(e.target.value)}
                  placeholder="ANSWER!!"
                />
                <button type="submit" className="gameshow-submit">SUBMIT</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── Gameshow explosion ── */}
      {gameshowExploding && (
        <div className="gameshow-explosion">
          <div className="gameshow-boom">💥</div>
        </div>
      )}

      {/* ── Dying overlay ── */}
      {isDying && (
        <div className="dying-overlay">
          <div className="dying-text">...</div>
        </div>
      )}

      {/* ── Game over ── */}
      {isGameover && (
        <div className="gameover-overlay">
          <div className={`gameover-box ${dm ? "gameover-dark" : ""}`}>
            <h2>Osaka fell asleep...</h2>
            <p className="go-sub">"...I think I forgot to exist for a while there."</p>
            <button className="go-btn" onClick={restart}>Wake her up</button>
          </div>
        </div>
      )}

      {/* ── Achievement toast ── */}
      {achievementToast && (() => {
        const ach = ACHIEVEMENTS.find(a => a.id === achievementToast);
        if (!ach) return null;
        return (
          <div className={`ach-toast ${toastExiting ? "ach-toast-exit" : "ach-toast-enter"} ${dm ? "ach-toast-dark" : ""}`}>
            <img src={ach.img} className="ach-toast-img" alt={ach.title} />
            <div className="ach-toast-body">
              <div className="ach-toast-label">Achievement Unlocked!</div>
              <div className="ach-toast-title">{ach.title}</div>
              <div className="ach-toast-desc">{ach.desc}</div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function StatBlock({ label, val, color, dm }: { label: string; val: number; color: string; dm: boolean }) {
  return (
    <div className="stat-block">
      <div className="stat-header-row">
        <span className="stat-name">{label}</span>
        <span className="stat-val">{Math.round(val)}/100</span>
      </div>
      <div className={`bar-track ${dm ? "bar-track-dark" : ""}`}>
        <div className="bar-fill" style={{ width: `${val}%`, background: color }} />
      </div>
    </div>
  );
}
