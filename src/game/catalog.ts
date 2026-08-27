export type ScrollAxis = "depth" | "vertical" | "horizontal" | "fixed";
export type PatternKind = "aimed" | "fan" | "spiral" | "circle" | "formation" | "letters";

export type ModeId =
  | "powerline"
  | "forcecore"
  | "megablast"
  | "danmaku"
  | "invader"
  | "letters"
  | "tilt"
  | "homing"
  | "orbit"
  | "charge"
  | "ricochet"
  | "laser"
  | "twin";

export type Classic = {
  id: string;
  name: string;
  year: number;
  axis: ScrollAxis;
  pattern: PatternKind;
  blurb: string;
  mode: ModeId;
};

export const MODES: {
  id: ModeId;
  title: string;
  kicker: string;
  blurb: string;
  pack: "classic" | "new";
}[] = [
  {
    id: "powerline",
    title: "Gradius",
    kicker: "Horizontal",
    blurb: "Option cubes trail the hull. Max loadout adds four pods and seekers.",
    pack: "classic",
  },
  {
    id: "forcecore",
    title: "R-Type",
    kicker: "Horizontal",
    blurb: "Detach a glowing Force pod. Max loadout adds orbiting bits.",
    pack: "classic",
  },
  {
    id: "megablast",
    title: "Xenon 2",
    kicker: "Vertical",
    blurb: "Top-down dual-plane feel. Max loadout opens side guns and a center laser.",
    pack: "classic",
  },
  {
    id: "danmaku",
    title: "DoDonPachi",
    kicker: "Bullet hell",
    blurb: "Dense curtains, tiny hitbox. Max loadout sprays a five-way focus.",
    pack: "classic",
  },
  {
    id: "invader",
    title: "Space Invaders",
    kicker: "Formation",
    blurb: "Waves hold a lattice. Max loadout is a five-barrel wall.",
    pack: "classic",
  },
  {
    id: "letters",
    title: "Scrabble",
    kicker: "Word plane",
    blurb: "Shoot letter cubes to fill a rack. Max loadout doubles the stream.",
    pack: "classic",
  },
  {
    id: "tilt",
    title: "Geometry Wars",
    kicker: "3D rotate",
    blurb: "Free playfield tilt. Max loadout stacks options, core, and seekers.",
    pack: "classic",
  },
  {
    id: "homing",
    title: "Homing Swarm",
    kicker: "Seekers",
    blurb: "Missiles lock the nearest hull. Max loadout fires a six-pack.",
    pack: "new",
  },
  {
    id: "orbit",
    title: "Orbit Blades",
    kicker: "Satellites",
    blurb: "Spinning blades slash on contact and shoot. Max loadout is six blades.",
    pack: "new",
  },
  {
    id: "charge",
    title: "Charge Beam",
    kicker: "Hold fire",
    blurb: "Hold to charge, release a piercer. Max loadout charges faster and splits.",
    pack: "new",
  },
  {
    id: "ricochet",
    title: "Ricochet",
    kicker: "Bounce",
    blurb: "Shots bounce the arena edges. Max loadout is a five-way bank shot.",
    pack: "new",
  },
  {
    id: "laser",
    title: "Laser Grid",
    kicker: "Beams",
    blurb: "Continuous lanes carve the plane. Max loadout opens five lanes.",
    pack: "new",
  },
  {
    id: "twin",
    title: "Twin Stick",
    kicker: "Arena",
    blurb: "Start in the middle. Enemies pour in from every edge. WASD move, arrows aim.",
    pack: "new",
  },
];

export function nextMode(id: ModeId): ModeId {
  const i = MODES.findIndex((m) => m.id === id);
  return MODES[(i + 1) % MODES.length]?.id ?? "megablast";
}

export function modeTitle(id: ModeId) {
  return MODES.find((m) => m.id === id)?.title ?? id;
}

/** Classic danmaku / BulletML-style shot shapes. Pellet is the old cube “dot”. */
export type BulletForm =
  | "pellet"
  | "rice"
  | "kunai"
  | "amulet"
  | "orb"
  | "star"
  | "ring"
  | "missile"
  | "arrow"
  | "laser";

export const BULLET_FORMS: { id: BulletForm; title: string; blurb: string }[] = [
  { id: "pellet", title: "Pellet", blurb: "Gray-box cube — the original dot" },
  { id: "rice", title: "Rice", blurb: "Elongated grain, the Touhou staple" },
  { id: "kunai", title: "Kunai", blurb: "Pointed needle" },
  { id: "amulet", title: "Amulet", blurb: "Flat ofuda scale" },
  { id: "orb", title: "Orb", blurb: "Large ball" },
  { id: "star", title: "Star", blurb: "Octahedron spark" },
  { id: "ring", title: "Ring", blurb: "Hollow torus" },
  { id: "missile", title: "Missile", blurb: "Rocket body" },
  { id: "arrow", title: "Arrow", blurb: "Wedge head" },
  { id: "laser", title: "Laser", blurb: "Thin beam" },
];

export function nextBulletForm(id: BulletForm): BulletForm {
  const i = BULLET_FORMS.findIndex((f) => f.id === id);
  return BULLET_FORMS[(i + 1) % BULLET_FORMS.length]?.id ?? "rice";
}

export function pickKeyFor(mode: ModeId, classic?: Classic) {
  return classic ? `c:${classic.id}` : `m:${mode}`;
}

export function parsePick(key: string): { key: string; mode: ModeId; classic?: Classic } {
  if (key.startsWith("c:")) {
    const classic = CLASSICS.find((c) => c.id === key.slice(2));
    if (classic) return { key, mode: classic.mode, classic };
  }
  const id = (key.startsWith("m:") ? key.slice(2) : key) as ModeId;
  const mode = MODES.some((m) => m.id === id) ? id : "powerline";
  return { key: `m:${mode}`, mode };
}

export function nextDemoPick(key: string) {
  const keys = CLASSICS.map((c) => `c:${c.id}`);
  const i = keys.indexOf(key);
  const next = keys[((i < 0 ? 0 : i) + 1) % keys.length]!;
  return parsePick(next);
}

/** Classic shmups this demo copies layouts and firing from. */
export const CLASSICS: Classic[] = [
  { id: "star-descent", name: "Space Invaders", year: 1978, axis: "fixed", pattern: "formation", blurb: "Marching lattice", mode: "invader" },
  { id: "galax-wing", name: "Galaxian", year: 1979, axis: "fixed", pattern: "formation", blurb: "Dive bombers", mode: "invader" },
  { id: "xevi-field", name: "Xevious", year: 1983, axis: "vertical", pattern: "aimed", blurb: "Air and ground", mode: "megablast" },
  { id: "year-1942", name: "1942", year: 1984, axis: "vertical", pattern: "fan", blurb: "Pacific waves", mode: "megablast" },
  { id: "power-line", name: "Gradius", year: 1985, axis: "horizontal", pattern: "fan", blurb: "Option pods", mode: "powerline" },
  { id: "force-core", name: "R-Type", year: 1987, axis: "horizontal", pattern: "aimed", blurb: "Detachable core", mode: "forcecore" },
  { id: "wide-fish", name: "Darius", year: 1987, axis: "horizontal", pattern: "fan", blurb: "Triple screen feel", mode: "forcecore" },
  { id: "twin-bell", name: "TwinBee", year: 1985, axis: "vertical", pattern: "circle", blurb: "Cute-em-up bells", mode: "megablast" },
  { id: "thunder-rail", name: "Thunder Force", year: 1983, axis: "horizontal", pattern: "aimed", blurb: "Weapon swap", mode: "powerline" },
  { id: "mega-blast", name: "Xenon 2", year: 1989, axis: "vertical", pattern: "fan", blurb: "Bitmap vertical", mode: "megablast" },
  { id: "raid-storm", name: "Raiden", year: 1990, axis: "vertical", pattern: "aimed", blurb: "Purple lightning", mode: "megablast" },
  { id: "soldier-star", name: "Star Soldier", year: 1986, axis: "vertical", pattern: "fan", blurb: "Rapid fire", mode: "megablast" },
  { id: "laser-blaze", name: "Blazing Lazers", year: 1989, axis: "vertical", pattern: "spiral", blurb: "Compile speed", mode: "danmaku" },
  { id: "metal-frame", name: "Metal Black", year: 1991, axis: "vertical", pattern: "spiral", blurb: "Mecha descent", mode: "danmaku" },
  { id: "image-fight", name: "Image Fight", year: 1988, axis: "vertical", pattern: "aimed", blurb: "Charge shots", mode: "megablast" },
  { id: "dragon-hull", name: "R-Type II", year: 1989, axis: "horizontal", pattern: "circle", blurb: "Living ship", mode: "forcecore" },
  { id: "gate-thunder", name: "Gate of Thunder", year: 1992, axis: "horizontal", pattern: "fan", blurb: "CD-era stagecraft", mode: "powerline" },
  { id: "layer-cut", name: "RayForce", year: 1994, axis: "vertical", pattern: "aimed", blurb: "Lock-on lasers", mode: "megablast" },
  { id: "silver-gun", name: "Radiant Silvergun", year: 1998, axis: "vertical", pattern: "spiral", blurb: "Color sword", mode: "danmaku" },
  { id: "polarity", name: "Ikaruga", year: 2001, axis: "vertical", pattern: "circle", blurb: "Absorb the match", mode: "danmaku" },
  { id: "bee-hive", name: "DoDonPachi", year: 1997, axis: "vertical", pattern: "spiral", blurb: "Manic curtain", mode: "danmaku" },
  { id: "insect-hive", name: "Mushihimesama", year: 2004, axis: "vertical", pattern: "spiral", blurb: "Cave density", mode: "danmaku" },
  { id: "battle-gear", name: "Battle Garegga", year: 1996, axis: "vertical", pattern: "fan", blurb: "Medal rank", mode: "danmaku" },
  { id: "bat-rider", name: "Batrider", year: 1998, axis: "vertical", pattern: "circle", blurb: "Course select", mode: "danmaku" },
  { id: "point-blank", name: "Ketsui", year: 2003, axis: "vertical", pattern: "aimed", blurb: "Close-in scoring", mode: "danmaku" },
  { id: "pro-gear", name: "Progear", year: 2001, axis: "horizontal", pattern: "fan", blurb: "Pilot and gunner", mode: "powerline" },
  { id: "recca-rush", name: "Recca", year: 1992, axis: "vertical", pattern: "spiral", blurb: "Famicom mania", mode: "danmaku" },
  { id: "cotton-field", name: "Cotton", year: 1991, axis: "horizontal", pattern: "circle", blurb: "Witch plane", mode: "forcecore" },
  { id: "geometry-grid", name: "Geometry Wars", year: 2003, axis: "fixed", pattern: "circle", blurb: "Arena cubes", mode: "tilt" },
  { id: "letter-rack", name: "Scrabble", year: 1938, axis: "depth", pattern: "letters", blurb: "Word barrage", mode: "letters" },
  { id: "seeker-pack", name: "Homing Swarm", year: 2026, axis: "vertical", pattern: "aimed", blurb: "Lock swarm", mode: "homing" },
  { id: "orbit-ring", name: "Orbit Blades", year: 2026, axis: "vertical", pattern: "circle", blurb: "Blade halo", mode: "orbit" },
  { id: "charge-rail", name: "Charge Beam", year: 2026, axis: "horizontal", pattern: "aimed", blurb: "Hold and dump", mode: "charge" },
  { id: "bank-shot", name: "Ricochet", year: 2026, axis: "vertical", pattern: "fan", blurb: "Wall bounce", mode: "ricochet" },
  { id: "lane-cutter", name: "Laser Grid", year: 2026, axis: "vertical", pattern: "fan", blurb: "Beam grid", mode: "laser" },
  { id: "twin-vector", name: "Twin Stick", year: 2026, axis: "vertical", pattern: "aimed", blurb: "Aim free", mode: "twin" },
];

export const WORDS = new Set([
  "ACE","AID","AIM","AIR","ARC","ARM","ART","ASH","BAT","BAY","BED","BEE","BET","BIN","BIT","BOW",
  "BOX","BUD","BUG","CAB","CAN","CAP","CAR","CAT","COD","COP","COW","CRY","CUP","CUT","DAM","DAY",
  "DEN","DEW","DIG","DIM","DIP","DOG","DOT","DRY","DUE","DUG","EAR","EAT","EEL","EGG","ELF","ELK",
  "ELM","EMU","END","ERA","EVE","EYE","FAN","FAR","FAT","FAX","FED","FEW","FIG","FIN","FIR","FIT",
  "FIX","FLY","FOG","FOR","FOX","FRY","FUN","FUR","GAP","GAS","GEL","GEM","GET","GIN","GNU","GUM",
  "GUN","GUT","GUY","GYM","HAD","HAM","HAS","HAT","HAY","HEN","HER","HID","HIM","HIP","HIT","HOG",
  "HOP","HOT","HOW","HUB","HUE","HUG","HUM","HUT","ICE","ICY","ILL","IMP","INK","INN","ION","IRE",
  "IRK","IVY","JAM","JAR","JAW","JAY","JET","JIG","JOB","JOG","JOT","JOY","JUG","KEG","KEY","KID",
  "KIN","KIT","LAB","LAD","LAG","LAP","LAW","LAY","LED","LEG","LET","LID","LIE","LIP","LIT","LOG",
  "LOT","LOW","LUG","LYE","MAD","MAN","MAP","MAT","MAX","MAY","MEN","MET","MID","MIX","MOB","MOP",
  "MUD","MUG","NAG","NAP","NET","NEW","NIB","NIL","NIP","NIT","NOD","NOR","NOT","NOW","NUN","NUT",
  "OAK","OAR","OAT","ODD","ODE","OFF","OFT","OIL","OLD","ONE","OPT","ORB","ORE","OUR","OUT","OWE",
  "OWL","OWN","PAD","PAL","PAN","PAR","PAT","PAW","PAY","PEA","PEN","PET","PEW","PIE","PIG","PIN",
  "PIT","PLY","POD","POP","POT","PRO","PRY","PUB","PUN","PUP","PUT","RAG","RAM","RAN","RAP","RAT",
  "RAW","RAY","RED","REF","RIB","RID","RIG","RIM","RIP","ROB","ROD","ROE","ROT","ROW","RUB","RUG",
  "RUM","RUN","RUT","RYE","SAD","SAG","SAP","SAT","SAW","SAY","SEA","SEE","SET","SEW","SHE","SHY",
  "SIN","SIP","SIR","SIT","SIX","SKI","SKY","SLY","SOB","SOD","SON","SOP","SOT","SOW","SOY","SPA",
  "SPY","STY","SUB","SUM","SUN","TAB","TAD","TAG","TAN","TAP","TAR","TAX","TEA","TEN","THE","THY",
  "TIC","TIE","TIN","TIP","TOE","TON","TOO","TOP","TOW","TOY","TRY","TUB","TUG","TWO","URN","USE",
  "VAN","VAT","VET","VEX","VIA","VIE","VOW","WAD","WAG","WAR","WAS","WAX","WAY","WEB","WED","WEE",
  "WET","WHO","WHY","WIG","WIN","WIT","WOE","WOK","WON","WOO","WOW","WRY","YAK","YAM","YAP","YAW",
  "YEA","YES","YET","YEW","YIN","YON","YOU","ZAP","ZED","ZEN","ZIG","ZIT","ZOO",
  "ABLE","ACID","AGED","AIDE","AILS","AIMS","AIRY","ALLY","ALSO","AREA","ARMY","ATOM","AUNT","AUTO",
  "AWAY","AXIS","BABY","BACK","BAIT","BAKE","BALL","BAND","BANG","BANK","BARE","BARK","BARN","BASE",
  "BATH","BEAM","BEAN","BEAR","BEAT","BEEN","BEER","BELL","BELT","BEND","BEST","BETA","BIAS","BIKE",
  "BILL","BIND","BIRD","BITE","BLOW","BLUE","BLUR","BOAT","BODY","BOIL","BOLD","BOLT","BOMB","BOND",
  "BONE","BOOK","BOOM","BOOT","BORE","BORN","BOSS","BOTH","BOWL","BULK","BURN","BURY","BUSH","BUSY",
  "BYTE","CAFE","CAGE","CAKE","CALF","CALL","CALM","CAME","CAMP","CARD","CARE","CART","CASE","CASH",
  "CAST","CAVE","CELL","CHAT","CHEF","CHIN","CHIP","CITY","CLAD","CLAM","CLAN","CLAP","CLAW","CLAY",
  "CLIP","CLOT","CLUB","CLUE","COAL","COAT","CODE","COIL","COIN","COLD","COME","COOK","COOL","COPE",
  "COPY","CORD","CORE","CORK","CORN","COST","COZY","CRAB","CRAG","CRAM","CREW","CROP","CROW","CUBE",
  "CURE","CURL","DAMP","DARE","DARK","DART","DASH","DATA","DATE","DAWN","DAYS","DEAD","DEAL","DEAN",
  "DEAR","DEBT","DECK","DEED","DEEP","DEER","DEMO","DENY","DESK","DIAL","DICE","DIET","DINE","DIRE",
  "DIRT","DISH","DISK","DOCK","DOES","DOME","DONE","DOOM","DOOR","DOSE","DOVE","DOWN","DRAG","DRAW",
  "DREW","DRIP","DROP","DRUM","DUAL","DUCK","DUEL","DUET","DULL","DULY","DUMB","DUMP","DUNE","DUNK",
  "DUSK","DUST","DUTY","EACH","EARL","EARN","EASE","EAST","EASY","EATS","ECHO","EDGE","EDIT","EELS",
  "EGGS","ELSE","EMIT","ENVY","EPIC","EVEN","EVER","EVIL","EXAM","EXIT","EYED","FACE","FACT","FADE",
  "FAIL","FAIR","FAKE","FALL","FAME","FANG","FARM","FAST","FATE","FAWN","FEAR","FEAT","FEED","FEEL",
  "FEET","FELL","FELT","FERN","FILE","FILL","FILM","FIND","FINE","FIRE","FIRM","FISH","FIST","FITS",
  "FIVE","FLAG","FLAP","FLAT","FLAW","FLEA","FLED","FLEE","FLEW","FLEX","FLIP","FLOW","FLUX","FOAM",
  "FOIL","FOLD","FOLK","FOND","FONT","FOOD","FOOL","FOOT","FORD","FORK","FORM","FORT","FOUL","FOUR",
  "FREE","FROG","FROM","FUEL","FULL","FUME","FUND","FURY","FUSE","FUSS","GAIN","GAME","GANG","GAPE",
  "GASH","GATE","GAZE","GEAR","GEMS","GENE","GERM","GIFT","GILL","GILT","GIRL","GIVE","GLAD","GLEE",
  "GLOW","GLUE","GOAL","GOAT","GOES","GOLD","GOLF","GONE","GOOD","GOWN","GRAB","GRAM","GRAY","GREW",
  "GREY","GRID","GRIM","GRIN","GRIP","GROW","GRUB","GULF","GULL","GUST","HAIL","HAIR","HALF","HALL",
  "HALO","HALT","HAND","HANG","HARD","HARE","HARM","HARP","HATE","HAVE","HAWK","HAZE","HEAD","HEAL",
  "HEAP","HEAR","HEAT","HEEL","HELD","HELM","HELP","HERB","HERD","HERE","HERO","HERS","HIDE","HIGH",
  "HIKE","HILL","HILT","HINT","HIRE","HITS","HIVE","HOAX","HOLD","HOLE","HOME","HONE","HOOD","HOOK",
  "HOOP","HOPE","HORN","HOSE","HOST","HOUR","HOWL","HUGE","HULK","HULL","HUNG","HUNT","HURL","HURT",
  "HUSH","HYMN","ICED","ICON","IDEA","IDLE","IDOL","INCH","INFO","INKY","INTO","IRIS","IRON","ISLE",
  "ITEM","JACK","JADE","JAIL","JAMS","JAZZ","JEAN","JEST","JETS","JOIN","JOKE","JOLT","JUMP","JUNE",
  "JUNK","JURY","JUST","KEEL","KEEP","KELP","KEPT","KICK","KILL","KIND","KING","KITE","KIWI","KNEE",
  "KNEW","KNIT","KNOB","KNOT","KNOW","LACE","LACK","LADY","LAID","LAIR","LAKE","LAMB","LAME","LAMP",
  "LAND","LANE","LARK","LASH","LAST","LATE","LAVA","LAWN","LAWS","LAZY","LEAD","LEAF","LEAK","LEAN",
  "LEAP","LEFT","LEND","LENS","LESS","LEST","LIAR","LICE","LICK","LIED","LIEN","LIES","LIFE","LIFT",
  "LIKE","LILY","LIMB","LIME","LIMP","LINE","LINK","LINT","LION","LIST","LIVE","LOAD","LOAF","LOAN",
  "LOCK","LOFT","LOGO","LONE","LONG","LOOK","LOOP","LORD","LOSE","LOSS","LOST","LOUD","LOVE","LUCK",
  "LUMP","LUNG","LURE","LURK","LUSH","LUST","MADE","MAID","MAIL","MAIN","MAKE","MALE","MALL","MALT",
  "MANE","MANY","MARE","MARK","MARS","MASK","MASS","MAST","MATE","MATH","MAZE","MEAL","MEAN","MEAT",
  "MEET","MELT","MEMO","MEND","MENU","MERE","MESH","MESS","MICE","MILD","MILE","MILK","MILL","MIND",
  "MINE","MINK","MINT","MISS","MIST","MOAT","MOCK","MODE","MOLD","MOLE","MOLT","MONK","MOOD","MOON",
  "MOOR","MOOT","MORE","MOSS","MOST","MOTH","MOVE","MUCH","MULE","MUSE","MUSH","MUSK","MUST","MUTE",
  "MYTH","NAIL","NAME","NAVY","NEAR","NEAT","NECK","NEED","NEST","NEWS","NEWT","NEXT","NICE","NICK",
  "NINE","NODE","NONE","NOON","NOSE","NOTE","NOUN","NUDE","NUMB","OAKS","OARS","OATH","OATS","OBEY",
  "ODDS","ODOR","OGRE","OILS","OILY","OINK","OKAY","OMEN","OMIT","ONCE","ONES","ONLY","ONTO","OOZE",
  "OPAL","OPEN","ORAL","ORCA","ORES","OURS","OUST","OUTS","OVAL","OVEN","OVER","OWED","OWLS","OWNS",
  "OXEN","PACE","PACK","PACT","PAGE","PAID","PAIL","PAIN","PAIR","PALE","PALM","PANE","PANG","PANT",
  "PARK","PART","PASS","PAST","PATH","PAVE","PAWN","PEAK","PEAR","PEAS","PECK","PEEL","PEER","PELT",
  "PEND","PERK","PEST","PICK","PIER","PILE","PILL","PINE","PINK","PINT","PIPE","PITY","PLAN","PLAY",
  "PLEA","PLOD","PLOT","PLOW","PLOY","PLUG","PLUM","PLUS","POEM","POET","POKE","POLE","POLL","POLO",
  "POND","PONY","POOL","POOR","POPE","PORK","PORT","POSE","POST","POUR","POUT","PRAY","PREY","PRIM",
  "PROD","PROM","PROP","PROW","PUFF","PULL","PULP","PUMP","PUNK","PUNT","PUPA","PURE","PUSH","QUIT",
  "QUIZ","RACE","RACK","RAFT","RAGE","RAID","RAIL","RAIN","RAKE","RAMP","RANG","RANK","RANT","RARE",
  "RASH","RATE","RAVE","RAYS","RAZE","READ","REAL","REAP","REAR","REED","REEF","REEK","REEL","REIN",
  "RELY","RENT","REST","RICE","RICH","RIDE","RIFE","RIFT","RIGS","RIMS","RING","RINK","RIOT","RIPE",
  "RISE","RISK","RITE","ROAD","ROAM","ROAR","ROBE","ROCK","RODE","ROLE","ROLL","ROOF","ROOM","ROOT",
  "ROPE","ROSE","ROSY","ROTE","ROUT","ROVE","ROWS","RUBE","RUBY","RUDE","RUIN","RULE","RUMP","RUNE",
  "RUNG","RUNT","RUSH","RUST","SAFE","SAGA","SAGE","SAID","SAIL","SAKE","SALE","SALT","SAME","SAND",
  "SANE","SANG","SANK","SASH","SAVE","SAWS","SAYS","SCAB","SCAN","SCAR","SEAL","SEAM","SEAR","SEAS",
  "SEAT","SEED","SEEK","SEEM","SEEN","SEEP","SELF","SELL","SEND","SENT","SERF","SET","SEWN","SHAG",
  "SHAH","SHAM","SHED","SHIN","SHIP","SHOE","SHOO","SHOP","SHOT","SHOW","SHUN","SHUT","SICK","SIDE",
  "SIFT","SIGH","SIGN","SILK","SILL","SILO","SILT","SINE","SING","SINK","SIRE","SITE","SITS","SIZE",
  "SKEW","SKID","SKIM","SKIN","SKIP","SKIS","SLAB","SLAM","SLAP","SLAT","SLAY","SLED","SLEW","SLID",
  "SLIM","SLIP","SLIT","SLOB","SLOG","SLOP","SLOT","SLOW","SLUG","SLUM","SLUR","SMOG","SMUG","SNAG",
  "SNAP","SNIP","SNOB","SNOW","SNUB","SNUG","SOAK","SOAP","SOAR","SOCK","SODA","SOFA","SOFT","SOIL",
  "SOLD","SOLE","SOLO","SOME","SONG","SOON","SOOT","SORE","SORT","SOUL","SOUP","SOUR","SOWN","SPAN",
  "SPAR","SPAT","SPAY","SPEC","SPED","SPEW","SPIN","SPIT","SPOT","SPUN","SPUR","STAB","STAG","STAR",
  "STAY","STEM","STEP","STEW","STIR","STOP","STOW","STUB","STUD","STUN","SUCH","SUDS","SUIT","SULK",
  "SUMS","SUNG","SUNK","SURE","SURF","SWAB","SWAM","SWAN","SWAP","SWAT","SWAY","SWIG","SWIM","SWUM",
  "SYNC","TABS","TACK","TACT","TAIL","TAKE","TALE","TALK","TALL","TAME","TANK","TAPE","TAPS","TARE",
  "TART","TASK","TAUT","TAXI","TEAK","TEAL","TEAM","TEAR","TEAS","TEEM","TEEN","TELL","TEMP","TEND",
  "TENS","TENT","TERM","TEST","TEXT","THAN","THAT","THAW","THEE","THEM","THEN","THEY","THIN","THIS",
  "THOU","THUD","THUG","THUS","TICK","TIDE","TIDY","TIED","TIER","TIES","TILE","TILL","TILT","TIME",
  "TINE","TINT","TINY","TIPS","TIRE","TOAD","TOES","TOFU","TOGA","TOIL","TOLD","TOLL","TOMB","TONE",
  "TONG","TONS","TOOK","TOOL","TOOT","TOPS","TORE","TORN","TORT","TOSS","TOUR","TOUT","TOWN","TRAM",
  "TRAP","TRAY","TREE","TREK","TRIM","TRIO","TRIP","TROD","TROT","TRUE","TSAR","TUBA","TUBE","TUCK",
  "TUFT","TUNA","TUNE","TURF","TURN","TUSK","TUTU","TWIG","TWIN","TWIT","TYPE","UGLY","UNDO","UNIT",
  "UNTO","UPON","URGE","USED","USER","USES","VAIN","VALE","VAMP","VANE","VARY","VASE","VAST","VEAL",
  "VEER","VEIL","VEIN","VENT","VERB","VERY","VEST","VETO","VIAL","VIBE","VICE","VIEW","VILE","VINE",
  "VISA","VOID","VOLT","VOTE","WADE","WAGE","WAIL","WAIT","WAKE","WALK","WALL","WAND","WANT","WARD",
  "WARM","WARN","WARP","WART","WARY","WASH","WASP","WATT","WAVE","WAVY","WAXY","WAYS","WEAK","WEAN",
  "WEAR","WEED","WEEK","WEEP","WELD","WELL","WELT","WENT","WEPT","WERE","WEST","WHAM","WHAT","WHEN",
  "WHET","WHEY","WHIM","WHIP","WHIR","WHIT","WHOA","WHOM","WICK","WIDE","WIFE","WILD","WILL","WILT",
  "WILY","WIMP","WIND","WINE","WING","WINK","WINS","WIPE","WIRE","WIRY","WISE","WISH","WISP","WITH",
  "WITS","WOKE","WOLF","WOMB","WONT","WOOD","WOOF","WOOL","WORD","WORE","WORK","WORM","WORN","WOVE",
  "WRAP","WRIT","YARD","YARN","YAWN","YEAR","YELL","YELP","YETI","YOGA","YOKE","YOLK","YOUR","YOWL",
  "ZERO","ZEST","ZINC","ZONE","ZOOM",
  "BLAST","BULLET","PLANE","SHIPS","STARS","LASER","WAVE","RANK","CORE","FORCE","OPTION","BARRAGE",
  "TILT","GRAY","BOX","CUBE","GRID","WORD","RACK","SCORE","BOMB","LIFE","BOSS","SWARM",
]);

export function bestWord(rack: string[]): { word: string; score: number } | null {
  const letters = rack.join("").toUpperCase();
  const counts = new Map<string, number>();
  for (const ch of letters) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let best: { word: string; score: number } | null = null;
  for (const word of WORDS) {
    if (word.length < 3 || word.length > rack.length) continue;
    const need = new Map<string, number>();
    let ok = true;
    for (const ch of word) {
      need.set(ch, (need.get(ch) ?? 0) + 1);
      if ((need.get(ch) ?? 0) > (counts.get(ch) ?? 0)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const score = word.length * word.length * 40;
    if (!best || score > best.score) best = { word, score };
  }
  return best;
}
