// Startdaten: Läden, Abteilungen (in Laufreihenfolge) und das Wörterbuch,
// mit dem neue Artikel automatisch einer Abteilung zugeordnet werden.

// Gleiche Abteilungen heißen in allen Läden gleich, nur die Reihenfolge unterscheidet sich.
const SUPERMARKT = [
  ['obst', 'Obst & Gemüse'],
  ['brot', 'Brot & Backwaren'],
  ['kaffee', 'Kaffee & Tee'],
  ['cerealien', 'Cerealien'],
  ['backen', 'Backzutaten'],
  ['konserven', 'Konserven & Eingelegtes'],
  ['aufschnitt', 'Käse & veg. Aufschnitt'],
  ['nudeln', 'Nudeln & Saucen'],
  ['instant', 'Instant'],
  ['salate', 'Salate'],
  ['vegfleisch', 'Vegetarisches Fleisch'],
  ['joghurt', 'Joghurt & Sahne'],
  ['suess', 'Süßes'],
  ['salzig', 'Salziges & Knabberzeug'],
  ['getraenke', 'Getränke'],
  ['eier', 'Eier'],
  ['pflanzenmilch', 'Pflanzliche Milch'],
  ['tk', 'Tiefkühl'],
  ['drogerie', 'Drogerie'],
];

const ALDI = [
  ['obst', 'Obst & Gemüse'],
  ['smoothies', 'Smoothies'],
  ['brot', 'Brot & Backwaren'],
  ['suess', 'Süßes'],
  ['salzig', 'Salziges & Knabberzeug'],
  ['gewuerze', 'Gewürze'],
  ['aufschnitt', 'Käse & veg. Aufschnitt'],
  ['pflanzenmilch', 'Pflanzliche Milch'],
  ['backen', 'Backzutaten'],
  ['cerealien', 'Cerealien'],
  ['papier', 'Klopapier & Taschentücher'],
  ['dips', 'Dips'],
  ['vegfleisch', 'Vegetarisches Fleisch'],
  ['kaffee', 'Kaffee & Tee'],
  ['tk', 'Tiefkühl'],
  ['konserven', 'Konserven & Eingelegtes'],
];

const DROGERIE = [
  ['makeup', 'Make-up'],
  ['gesicht', 'Gesichtspflege'],
  ['haare', 'Haare'],
  ['koerper', 'Dusche, Deo & Körperpflege'],
  ['zaehne', 'Zähne'],
  ['hygiene', 'Hygiene & Rasur'],
  ['gesundheit', 'Gesundheit'],
  ['baby', 'Baby'],
  ['lebensmittel', 'Lebensmittel & Getränke'],
  ['putzen', 'Putzen & Waschen'],
  ['papier', 'Papier & Haushalt'],
  ['tier', 'Tiernahrung'],
];

const TEMPLATES = { supermarkt: SUPERMARKT, drogerie: DROGERIE, leer: [] };

const DEFAULT_STORES = [
  { id: 'hit', name: 'Hit', color: '#d5202b', depts: SUPERMARKT },
  { id: 'aldi', name: 'Aldi', color: '#1a6fc4', depts: ALDI },
  { id: 'dm', name: 'dm', color: '#e8a400', depts: DROGERIE },
  { id: 'sonstiges', name: 'Sonstiges', color: '#7b8794', depts: [] },
];

// Erinnerung am Ende des Einkaufszettels, je Laden.
const REMINDERS = { dm: 'Denk an die App-Coupons' };

const STORE_COLORS = ['#8a4fbf', '#0f9d8a', '#d9622b', '#c2438c', '#5a7d1f', '#4457c9'];

// Gibt es eine Abteilung in einem Laden nicht, wird die nächste aus der Liste probiert.
const FALLBACKS = {
  gewuerze: ['backen'],
  dips: ['nudeln', 'aufschnitt'],
  smoothies: ['getraenke', 'obst'],
  salate: ['dips'],
  instant: ['konserven'],
};
const DROGERIE_IDS = new Set(DROGERIE.map(([id]) => id).filter((id) => id !== 'lebensmittel'));

// Wörter kleingeschrieben, Umlaute als ae/oe/ue/ss.
// "=wort" passt nur auf das ganze Wort. Einträge mit Leerzeichen passen als Wortgruppe.
const WORDS = {
  obst: `apfel aepfel birne banane orange mandarine clementine zitrone limette grapefruit traube weintraube
    erdbeer himbeer heidelbeer blaubeer brombeer johannisbeer beeren kirsche pflaume zwetschge pfirsich nektarine
    aprikose mango ananas kiwi melone granatapfel avocado feige maracuja papaya rhabarber obst gemuese
    tomate gurke paprika zucchini aubergine karotte moehre kartoffel suesskartoffel zwiebel schalotte knoblauch
    ingwer lauch porree brokkoli blumenkohl kohlrabi rotkohl weisskohl spitzkohl wirsing rosenkohl gruenkohl kohl
    spinat mangold =salat eisbergsalat kopfsalat feldsalat romanasalat pfluecksalat rucola chicoree radieschen
    rettich sellerie fenchel spargel kuerbis pilz pilze champignon pfifferling rote-bete peperoni chili
    basilikum petersilie schnittlauch koriander minze dill rosmarin thymian kraeuter sprossen lauchzwiebel
    fruehlingszwiebel pak-choi physalis`,
  smoothies: `smoothie`,
  brot: `brot toast broetchen baguette ciabatta croissant brezel laugenstange laugengebaeck wrap tortilla fladenbrot
    bagel knaeckebrot zwieback pita semmel hefezopf kuchen backwaren aufbackbroetchen burgerbroetchen buns`,
  kaffee: `kaffee espresso cappuccino kaffeebohnen kaffeefilter kaffeepads kaffeekapseln =tee schwarztee gruentee
    kraeutertee fruechtetee pfefferminztee kamillentee ingwertee eistee-pulver kakao trinkschokolade matcha`,
  cerealien: `muesli cornflakes haferflocken flocken granola porridge cerealien cornflake kellogs kleie`,
  backen: `mehl zucker puderzucker vanillezucker backpulver hefe natron speisestaerke staerke puddingpulver kuvertuere
    backkakao streusel marzipan gelatine agar-agar mandeln gemahlene-mandeln kokosraspel honig ahornsirup agavendicksaft sirup
    marmelade konfituere nutella erdnussbutter nussmus mandelmus aufstrich tortenguss backmischung paniermehl
    semmelbroesel saeure leinsamen chiasamen sonnenblumenkerne kuerbiskerne griess backaroma rosinen`,
  gewuerze: `salz pfeffer gewuerz paprikapulver curry currypulver zimt muskat oregano kreuzkuemmel kuemmel kurkuma
    lorbeer bruehe gemuesebruehe oel olivenoel rapsoel sonnenblumenoel sesamoel essig balsamico sojasauce sojasosse
    getrockneter-basilikum vanille nelken chiliflocken hefeflocken`,
  konserven: `konserve dose dosentomaten gehackte-tomaten tomaten-gehackt passierte-tomaten tomaten-passiert passata
    geschaelte-tomaten tomatenmark kidneybohnen bohnen kichererbse linsen mais oliven kapern gewuerzgurke
    essiggurke saure-gurken cornichons sauerkraut kokosmilch apfelmus getrocknete-tomaten artischocke eingelegte
    pesto-rosso =erbsen rote-linsen antipasti`,
  aufschnitt: `kaese gouda emmentaler camembert brie feta mozzarella parmesan halloumi grillkaese frischkaese
    huettenkaese schmelzkaese reibekaese streukaese ricotta mascarpone hirtenkaese aufschnitt wurst salami schinken
    mortadella burrata cheddar bergkaese scheiblettenkaese`,
  dips: `dip hummus tzatziki guacamole aioli ketchup mayonnaise mayo senf salsa zaziki sour-cream remoulade
    grillsauce grillsosse barbecuesauce bbq-sauce`,
  nudeln: `nudel spaghetti penne fusilli pasta tagliatelle farfalle makkaroni lasagneplatten lasagne gnocchi tortellini
    ravioli spaetzle reis basmatireis risotto couscous bulgur quinoa sauce sosse tomatensauce pesto hirse maultaschen`,
  instant: `instant tuetensuppe suppe ramen kartoffelpueree puerree 5-minuten-terrine fertiggericht instantnudeln
    instantsuppe yum-yum sossenpulver kloesse knoedel`,
  salate: `salat kartoffelsalat nudelsalat krautsalat eiersalat couscoussalat feinkostsalat salatbowl`,
  vegfleisch: `tofu raeuchertofu tempeh seitan vegane-wuerstchen vegetarische-wuerstchen veggie-wuerstchen wuerstchen
    hack veganes-hack sojahack sojaschnetzel geschnetzeltes schnitzel nuggets burgerpatties patty patties falafel
    fleischersatz bratwurst frikadelle veggie-burger linsenbratling bratling gyros`,
  joghurt: `joghurt jogurt quark skyr sahne schlagsahne schmand creme-fraiche saure-sahne sauerrahm butter margarine
    milch buttermilch kefir pudding milchreis kochcreme hafercuisine ayran griesspudding sojajoghurt kochsahne`,
  suess: `schokolade schoki keks kekse gummibaerchen bonbon pralinen lakritz weingummi waffeln riegel muesliriegel
    schokoriegel kaugummi lebkuchen spekulatius marshmallow suessigkeit suesses haribo oreo reiswaffel-schoko
    brownie muffin schokokuss`,
  salzig: `chips flips salzstange erdnuesse nuesse cashew pistazie walnuesse haselnuesse nussmix studentenfutter popcorn
    cracker tuc nachos tacos knabberzeug reiswaffel maiswaffel salzbrezel grissini =nuss trockenfruechte`,
  getraenke: `wasser mineralwasser sprudel saft schorle limo limonade cola fanta sprite bier radler wein sekt prosecco
    eistee energydrink mate club-mate gin vodka wodka rum whisky aperol tonic getraenk sirup-getraenk gluehwein`,
  eier: `=ei eier`,
  pflanzenmilch: `hafermilch haferdrink hafer-drink sojamilch sojadrink soja-drink mandelmilch mandeldrink mandel-drink
    reismilch reisdrink reis-drink pflanzenmilch barista kokosdrink erbsenmilch pflanzliche-milch vegane-milch`,
  tk: `pizza eis eiscreme pommes fischstaebchen blaetterteig-tk eiswuerfel kroketten roestie wedges fruehlingsrollen`,

  makeup: `make-up makeup mascara wimperntusche lippenstift lipgloss concealer foundation puder rouge kajal eyeliner lidschatten
    nagellack nagellackentferner primer augenbrauenstift schminke highlighter`,
  gesicht: `gesichtscreme tagescreme nachtcreme gesichtsmaske serum toner mizellenwasser reinigungsgel waschgel peeling
    abschminktuecher abschminkpads lippenpflege lippenpflegestift labello augencreme sonnencreme gesichtswasser wattepads`,
  haare: `shampoo spuelung conditioner haarspray haargel haarkur haarfarbe haaroel haargummi haarklammer haarmaske schaumfestiger
    trockenshampoo buerste kamm haarwachs`,
  koerper: `duschgel deo deodorant bodylotion koerperlotion seife handseife handcreme badezusatz schaumbad badesalz parfum
    parfuem koerperoel fusscreme bodybutter waschlappen creme lotion`,
  zaehne: `zahnpasta zahncreme zahnbuerste zahnseide mundspuelung mundwasser interdentalbuersten aufsteckbuersten`,
  hygiene: `rasierer rasierklinge rasierschaum rasiergel tampon binden slipeinlage kondom menstruationstasse wattestaebchen
    watte enthaarungscreme gleitgel`,
  gesundheit: `pflaster vitamin magnesium nasenspray hustenbonbon tablette kapseln halsbonbon verband desinfektion
    desinfektionsmittel zink eisen-tabletten ibuprofen paracetamol nahrungsergaenzung kontaktlinsen
    kontaktlinsenfluessigkeit ohropax ohrstoepsel blasenpflaster probiotika omega`,
  baby: `windel feuchttuecher babybrei schnuller babyoel babynahrung milchpulver folgemilch babypuder`,
  putzen: `waschmittel weichspueler spuelmittel spuelmaschinentabs spueltabs spuelmaschinensalz klarspueler allzweckreiniger
    putzmittel reiniger glasreiniger badreiniger entkalker wc-reiniger wc-stein schwamm schwaemme putzlappen lappen
    geschirrtuch mikrofasertuch fleckenentferner waschpulver colorwaschmittel essigreiniger entfaerber handschuhe abflussreiniger`,
  papier: `klopapier toilettenpapier taschentuch taschentuecher kuechenrolle kuechenpapier zewa tempos serviette muellbeutel
    muelltueten backpapier alufolie frischhaltefolie gefrierbeutel kerze teelichter batterie gluehbirne zip-beutel`,
  tier: `katzenfutter hundefutter katzenstreu leckerli tierfutter vogelfutter hundeleckerli`,
};

// Umwandeln in eine flache Liste: [Suchwort, Abteilung, nur-ganzes-Wort]
const DICTIONARY = Object.entries(WORDS).flatMap(([dept, words]) =>
  words.trim().split(/\s+/).map((w) => {
    const exact = w.startsWith('=');
    return [(exact ? w.slice(1) : w).replace(/-/g, ' '), dept, exact];
  }));

const ENDINGS = ['', 'n', 'en', 'e', 's', 'es', 'er', 'ern'];

function normalize(name) {
  return name.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/).filter(Boolean).join(' ');
}

// Liefert die beste Abteilung für einen Artikelnamen oder null.
// Im Deutschen steht das Wichtige hinten ("Apfelsaft" ist Saft), darum zählt das Wortende mehr als der Anfang.
function guessDept(name) {
  const text = normalize(name);
  const words = text.split(' ');
  if (words.includes('tk') || text.includes('tiefkuehl') || text.includes('gefroren')) return 'tk';
  let best = null;
  let bestScore = 0;
  for (const [kw, dept, exact] of DICTIONARY) {
    let score = 0;
    if (kw.includes(' ')) {
      if (` ${text} `.includes(` ${kw} `)) score = 4000;
    } else {
      for (const w of words) {
        let s = 0;
        if (w === kw) s = 3000;
        else if (exact) s = 0;
        else if (w.endsWith(kw)) s = 2000;
        else if (kw.length > 3 && ENDINGS.some((e) => w.endsWith(kw + e))) s = 2000;
        else if (kw.length > 3 && w.startsWith(kw)) s = 1000;
        if (s > score) score = s;
      }
    }
    if (!score) continue;
    // "Erdbeer Joghurt" ist Joghurt: Obst verliert gegen jeden anderen Treffer.
    if (dept === 'obst' && score < 4000) score -= words.length > 1 ? 2500 : 0;
    score += kw.length;
    if (best === null || score > bestScore) { best = dept; bestScore = score; }
  }
  return best;
}

// Passt die erkannte Abteilung an das an, was es in diesem Laden gibt.
function deptForStore(name, store) {
  const guess = guessDept(name);
  if (!guess) return '';
  const has = (id) => store.depts.some((d) => d.id === id);
  const general = DROGERIE_IDS.has(guess) ? 'drogerie' : 'lebensmittel';
  return [guess, ...(FALLBACKS[guess] || []), general].find(has) || '';
}
