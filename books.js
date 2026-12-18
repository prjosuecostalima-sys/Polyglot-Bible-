// Catálogo de livros e leitor de nomes de arquivos de áudio (portado de Books.swift, versão 0.6).
'use strict';

const BOOK_ROWS = [
  ["GEN","Gênesis","Genesis"],["EXO","Êxodo","Exodus"],["LEV","Levítico","Leviticus"],["NUM","Números","Numbers"],
  ["DEU","Deuteronômio","Deuteronomy"],["JOS","Josué","Joshua"],["JDG","Juízes","Judges"],["RUT","Rute","Ruth"],
  ["1SA","1 Samuel","1 Samuel"],["2SA","2 Samuel","2 Samuel"],["1KI","1 Reis","1 Kings"],["2KI","2 Reis","2 Kings"],
  ["1CH","1 Crônicas","1 Chronicles"],["2CH","2 Crônicas","2 Chronicles"],["1ES","1 Esdras (LXX)","1 Esdras"],
  ["EZR","Esdras","Ezra"],["NEH","Neemias","Nehemiah"],["TOB","Tobias","Tobit"],["JDT","Judite","Judith"],["EST","Ester","Esther"],
  ["1MA","1 Macabeus","1 Maccabees"],["2MA","2 Macabeus","2 Maccabees"],["3MA","3 Macabeus","3 Maccabees"],["4MA","4 Macabeus","4 Maccabees"],
  ["JOB","Jó","Job"],["PSA","Salmos","Psalms"],["ODE","Odes","Odes"],["PRO","Provérbios","Proverbs"],["ECC","Eclesiastes","Ecclesiastes"],
  ["SNG","Cânticos","Song of Songs"],["WIS","Sabedoria","Wisdom"],["SIR","Eclesiástico","Sirach"],["PSS","Salmos de Salomão","Psalms of Solomon"],
  ["HOS","Oseias","Hosea"],["AMO","Amós","Amos"],["MIC","Miqueias","Micah"],["JOL","Joel","Joel"],["OBA","Obadias","Obadiah"],
  ["JON","Jonas","Jonah"],["NAM","Naum","Nahum"],["HAB","Habacuque","Habakkuk"],["ZEP","Sofonias","Zephaniah"],["HAG","Ageu","Haggai"],
  ["ZEC","Zacarias","Zechariah"],["MAL","Malaquias","Malachi"],["ISA","Isaías","Isaiah"],["JER","Jeremias","Jeremiah"],["BAR","Baruc","Baruch"],
  ["LAM","Lamentações","Lamentations"],["LJE","Carta de Jeremias","Letter of Jeremiah"],["EZK","Ezequiel","Ezekiel"],["SUS","Susana","Susanna"],
  ["DAN","Daniel","Daniel"],["BEL","Bel e o Dragão","Bel and the Dragon"],
  ["MAT","Mateus","Matthew"],["MRK","Marcos","Mark"],["LUK","Lucas","Luke"],["JHN","João","John"],["ACT","Atos","Acts"],
  ["ROM","Romanos","Romans"],["1CO","1 Coríntios","1 Corinthians"],["2CO","2 Coríntios","2 Corinthians"],["GAL","Gálatas","Galatians"],
  ["EPH","Efésios","Ephesians"],["PHP","Filipenses","Philippians"],["COL","Colossenses","Colossians"],["1TH","1 Tessalonicenses","1 Thessalonians"],
  ["2TH","2 Tessalonicenses","2 Thessalonians"],["1TI","1 Timóteo","1 Timothy"],["2TI","2 Timóteo","2 Timothy"],["TIT","Tito","Titus"],
  ["PHM","Filemom","Philemon"],["HEB","Hebreus","Hebrews"],["JAS","Tiago","James"],["1PE","1 Pedro","1 Peter"],["2PE","2 Pedro","2 Peter"],
  ["1JN","1 João","1 John"],["2JN","2 João","2 John"],["3JN","3 João","3 John"],["JUD","Judas","Jude"],["REV","Apocalipse","Revelation"]];

const NT_START = BOOK_ROWS.findIndex(r => r[0] === "MAT");
const BOOK_INFO = {};
BOOK_ROWS.forEach((r, i) => { BOOK_INFO[r[0]] = { code: r[0], pt: r[1], en: r[2], nt: i >= NT_START }; });

const PROT66 = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const BOOK_ORDER = ["GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","1ES","EZR","NEH","TOB","JDT","EST","1MA","2MA","3MA","4MA","JOB","PSA","ODE","PRO","ECC","SNG","WIS","SIR","PSS","ISA","JER","BAR","LAM","LJE","EZK","SUS","DAN","BEL","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL","MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN","3JN","JUD","REV"];
const BOOK_RANK = {}; BOOK_ORDER.forEach((c, i) => { BOOK_RANK[c] = i; });

const ABBR_EN = (() => {
  const p = "GEN Gen EXO Exod LEV Lev NUM Num DEU Deut JOS Josh JDG Judg RUT Ruth 1SA 1Sam 2SA 2Sam 1KI 1Kgs 2KI 2Kgs 1CH 1Chr 2CH 2Chr EZR Ezra NEH Neh EST Esth JOB Job PSA Ps PRO Prov ECC Eccl SNG Song ISA Isa JER Jer LAM Lam EZK Ezek DAN Dan HOS Hos JOL Joel AMO Amos OBA Obad JON Jonah MIC Mic NAM Nah HAB Hab ZEP Zeph HAG Hag ZEC Zech MAL Mal MAT Matt MRK Mark LUK Luke JHN John ACT Acts ROM Rom 1CO 1Cor 2CO 2Cor GAL Gal EPH Eph PHP Phil COL Col 1TH 1Thess 2TH 2Thess 1TI 1Tim 2TI 2Tim TIT Titus PHM Phlm HEB Heb JAS Jas 1PE 1Pet 2PE 2Pet 1JN 1John 2JN 2John 3JN 3John JUD Jude REV Rev".split(" ");
  const d = {}; for (let i = 0; i < p.length - 1; i += 2) d[p[i]] = p[i + 1]; return d;
})();
const ABBR = (() => {
  const p = "GEN Gn EXO Êx LEV Lv NUM Nm DEU Dt JOS Js JDG Jz RUT Rt 1SA 1Sm 2SA 2Sm 1KI 1Rs 2KI 2Rs 1CH 1Cr 2CH 2Cr 1ES 1Ed EZR Ed NEH Ne TOB Tb JDT Jt EST Et 1MA 1Mc 2MA 2Mc 3MA 3Mc 4MA 4Mc JOB Jó PSA Sl ODE Odes PRO Pv ECC Ec SNG Ct WIS Sb SIR Eclo PSS SlSal HOS Os AMO Am MIC Mq JOL Jl OBA Ob JON Jn NAM Na HAB Hc ZEP Sf HAG Ag ZEC Zc MAL Ml ISA Is JER Jr BAR Br LAM Lm LJE CtJr EZK Ez SUS Sus DAN Dn BEL Bel MAT Mt MRK Mc LUK Lc JHN Jo ACT At ROM Rm 1CO 1Co 2CO 2Co GAL Gl EPH Ef PHP Fp COL Cl 1TH 1Ts 2TH 2Ts 1TI 1Tm 2TI 2Tm TIT Tt PHM Fm HEB Hb JAS Tg 1PE 1Pe 2PE 2Pe 1JN 1Jo 2JN 2Jo 3JN 3Jo JUD Jd REV Ap".split(" ");
  const d = {}; for (let i = 0; i < p.length - 1; i += 2) d[p[i]] = p[i + 1]; return d;
})();

const ALIAS_TABLE = {
  GEN: "gen gn ge genesis gênesis genese génesis 1mose 1mo bereshit",
  EXO: "ex exo exod exodus êxodo exodo éxodo 2mose 2mo",
  LEV: "lv lev levitico levítico leviticus levitikus levitique lévitique 3mose 3mo",
  NUM: "nm num numbers numeros números numeri nombres 4mose 4mo",
  DEU: "dt deu deut deuteronomy deuteronomio deuteronômio deuteronomium deuteronome deutéronome 5mose 5mo",
  JOS: "js jos josh joshua josue josué josua",
  JDG: "jz jdg judg judges juizes juízes jueces richter juges",
  RUT: "rt rut ruth rute",
  "1SA": "1sm 1sa 1sam 1samuel 1samuelis 1reg 1kingdoms 1reinos",
  "2SA": "2sm 2sa 2sam 2samuel 2kingdoms 2reinos",
  "1KI": "1rs 1ki 1kgs 1kings 1reis 1reyes 1könige 1konige 1koenige 1rois",
  "2KI": "2rs 2ki 2kgs 2kings 2reis 2reyes 2könige 2konige 2koenige 2rois",
  "1CH": "1cr 1ch 1chr 1chronicles 1cronicas 1crônicas 1crónicas 1chronik 1chroniques 1paralipomenon",
  "2CH": "2cr 2ch 2chr 2chronicles 2cronicas 2crônicas 2crónicas 2chronik 2chroniques 2paralipomenon",
  "1ES": "1es 1esd 1esdr 1esdras 1ezra",
  EZR: "ed ezr ezra esdras esra esdr 2ezra 2esdras",
  NEH: "ne neh nehemiah neemias nehemias nehemia néhémie nehemie",
  TOB: "tb tob tobit tobias tobie",
  JDT: "jdt jud judith judite",
  EST: "et est esth esther ester",
  "1MA": "1mc 1ma 1macc 1maccabees 1macabeus 1macabeos 1makkabaer",
  "2MA": "2mc 2ma 2macc 2maccabees 2macabeus 2macabeos 2makkabaer",
  "3MA": "3mc 3ma 3macc 3maccabees 3macabeus",
  "4MA": "4mc 4ma 4macc 4maccabees 4macabeus",
  JOB: "jó job jb hiob ijob",
  PSA: "sl ps psa psalm psalms salmo salmos psalmen psaumes psaume",
  ODE: "ode odes",
  PRO: "pv pro prov proverbs proverbios provérbios sprueche sprüche spruche proverbes",
  ECC: "ec ecc eccl ecclesiastes eclesiastes prediger ecclesiaste ecclésiaste qohelet",
  SNG: "ct sng song songofsongs songofsolomon canticos cânticos cantares cantaras cantico hohelied cantiquedescantiques cantique",
  WIS: "sb wis wisdom sabedoria sabiduria weisheit sagesse",
  SIR: "eclo sir sirach eclesiastico eclesiástico ecclesiasticus siracida",
  PSS: "pss pssol psalmsofsolomon salmosdesalomao",
  HOS: "os hos hosea oseias oséias oseas hosea osee osée",
  AMO: "am amo amos amós",
  MIC: "mq mic micah miqueias miquéias miqueas micha michee michée",
  JOL: "jl jol joel",
  OBA: "ob oba obad obadiah obadias abdias obadja abdias",
  JON: "jon jonah jonas jona",
  NAM: "na nam nah nahum naum",
  HAB: "hc hab habakkuk habacuque habacuc habakuk",
  ZEP: "sf zep zeph zephaniah sofonias zephanja sophonie",
  HAG: "ag hag haggai ageu hageo aggee aggée",
  ZEC: "zc zec zech zechariah zachariah zacarias sacharja zacharie",
  MAL: "ml mal malachi malaquias maleachi malachie",
  ISA: "is isa isaiah isaias isaías jesaja esaie ésaïe",
  JER: "jr jer jeremiah jeremias jeremia jérémie jeremie",
  BAR: "br bar baruch baruc",
  LAM: "lm lam lamentations lamentacoes lamentações lamentaciones lamentacione klagelieder",
  LJE: "lje epjer epistjeremiah letterofjeremiah cartadejeremias",
  EZK: "ez ezk ezek ezekiel ezequiel hesekiel ezechiel ézéchiel",
  SUS: "sus susanna susana",
  DAN: "dn dan daniel",
  BEL: "bel belandthedragon",
  MAT: "mt mat matt matthew mateus mateo sanmateo matthaus matthäus matthieu",
  MRK: "mc mk mrk mark marcos sanmarcos markus marc",
  LUK: "lc lk luk luke lucas sanlucas lukas luc",
  JHN: "jo jn jhn john joao joão juan sanjuan johannes jean",
  ACT: "at act acts atos hechos apostelgeschichte actes",
  ROM: "rm ro rom romans romanos romer römer romains",
  "1CO": "1co 1cor 1corinthians 1corintios 1coríntios 1korinther 1corinthiens",
  "2CO": "2co 2cor 2corinthians 2corintios 2coríntios 2korinther 2corinthiens",
  GAL: "gl gal galatians galatas gálatas galater galates",
  EPH: "ef eph ephesians efesios efésios epheser ephesiens éphésiens",
  PHP: "fp php phil philippians filipenses philipper philippiens",
  COL: "cl col colossians colossenses colosenses kolosser colossiens",
  "1TH": "1ts 1th 1thess 1thessalonians 1tessalonicenses 1tes 1thessalonicher 1thessaloniciens",
  "2TH": "2ts 2th 2thess 2thessalonians 2tessalonicenses 2tes 2thessalonicher 2thessaloniciens",
  "1TI": "1tm 1ti 1tim 1timothy 1timoteo 1timóteo 1timotheus 1timothee",
  "2TI": "2tm 2ti 2tim 2timothy 2timoteo 2timóteo 2timotheus 2timothee",
  TIT: "tt tit titus tito tite",
  PHM: "fm phm phlm philemon filemom filemon filemón philemon",
  HEB: "hb heb hebrews hebreus hebreos hebraer hébreux hebreux",
  JAS: "tg jas jms james tiago santiago jakobus jacques",
  "1PE": "1pe 1pt 1pet 1peter 1pedro 1sanpedro 1petrus 1pierre",
  "2PE": "2pe 2pt 2pet 2peter 2pedro 2sanpedro 2petrus 2pierre",
  "1JN": "1jo 1jn 1john 1joao 1joão 1juan 1sanjuan 1johannes 1jean",
  "2JN": "2jo 2jn 2john 2joao 2joão 2juan 2sanjuan 2johannes 2jean",
  "3JN": "3jo 3jn 3john 3joao 3joão 3juan 3sanjuan 3johannes 3jean",
  JUD: "jd jude judas judasbrief",
  REV: "ap rev re rv revelation apocalipse apocalipsis offenbarung apocalypse"};

const fold = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const EXACT_ALIASES = (() => {
  const d = {};
  for (const [code, list] of Object.entries(ALIAS_TABLE)) for (const a of list.split(" ")) d[a.normalize("NFC")] = code;
  for (const r of BOOK_ROWS) d[r[0].toLowerCase()] = r[0];
  return d;
})();
const FOLDED_ALIASES = (() => {
  const d = {};
  for (const [k, v] of Object.entries(EXACT_ALIASES)) { const f = fold(k); if (d[f] === undefined || f === k) d[f] = v; }
  d["jo"] = "JHN";
  return d;
})();
// Abreviações extras vistas nos nomes de arquivos (Bible_de_.., Bible_fr_.., Latim, Grego vpv)
const EXTRA = { "1tess":"1TH","2tess":"2TH","roms":"ROM","1pete":"1PE","2pete":"2PE","philim":"PHM","philem":"PHM","1joh":"1JN","2joh":"2JN","3joh":"3JN",
  "revel":"REV","colo":"COL","ephe":"EPH","phili":"PHP","gala":"GAL","hebr":"HEB","jame":"JAS","titu":"TIT","1timo":"1TI","2timo":"2TI","1cori":"1CO","2cori":"2CO",
  "matt":"MAT","mar":"MRK","psm":"PSA","joe":"JOL","sos":"SNG","eze":"EZK","ezk":"EZK","ac":"ACT","ga":"GAL","php":"PHP","eph":"EPH","col":"COL","phm":"PHM","galat":"GAL","coloss":"COL","epistjeremia":"LJE","he":"HEB","luk":"LUK","joh":"JHN","act":"ACT","jas":"JAS","jud":"JUD","phlm":"PHM","mk":"MRK","lk":"LUK","jn":"JHN" };
for (const [k, v] of Object.entries(EXTRA)) if (!EXACT_ALIASES[k]) EXACT_ALIASES[k] = v;

const Books = {
  info: BOOK_INFO, order: BOOK_ORDER,
  abbr: c => (window.UI_EN && ABBR_EN[c]) || ABBR[c] || c,
  rank: c => (c in BOOK_RANK ? BOOK_RANK[c] : 999),
  name: c => (BOOK_INFO[c] ? (window.UI_EN ? BOOK_INFO[c].en || BOOK_INFO[c].pt : BOOK_INFO[c].pt) : c),
  isNT: c => !!(BOOK_INFO[c] && BOOK_INFO[c].nt),
  normalize(raw) {
    let s = raw.normalize("NFC").toLowerCase().replace(/_/g, " ");
    for (const [r, n] of [["iii ", "3 "], ["ii ", "2 "], ["i ", "1 "]]) if (s.startsWith(r)) { s = n + s.slice(r.length); break; }
    s = s.replace(/^(\d)(st|nd|rd|th|e|er|ème|º|ª)\.?\s+/, "$1 ");
    s = s.replace(/^(\d)\.\s*/, "$1");
    s = s.replace(/^(\d)\s*(san|saint|st)\s+/, "$1");
    s = s.replace(/^(san|saint|st)\s+/, "");
    s = s.replace(/[^\p{L}\p{N}]/gu, "");
    return s;
  },
  // "galat" -> GAL, "jame" -> JAS: começo único do nome em inglês ou português
  prefix(name) {
    const n = fold(Books.normalize(name));
    if (n.length < 3) return null;
    const hits = new Set();
    for (const r of BOOK_ROWS) for (const nm of [r[1], r[2]]) if (fold(Books.normalize(nm)).startsWith(n)) hits.add(r[0]);
    return hits.size === 1 ? [...hits][0] : null;
  },
  code(name) {
    const n = Books.normalize(name);
    if (!n) return null;
    if (EXACT_ALIASES[n]) return EXACT_ALIASES[n];
    const f = FOLDED_ALIASES[fold(n)]; if (f) return f;
    const m = n.match(/^([1-5])mose$/); if (m) return ["GEN","EXO","LEV","NUM","DEU"][+m[1] - 1];
    return null;
  }
};

const SINGLE_CHAPTER = ["OBA","PHM","2JN","3JN","JUD","LJE","SUS","BEL"];
const num = x => (x === undefined || x === null ? null : parseInt(x, 10));

const Ref = {
  key: r => r.book + "." + r.chapter,
  label(r) {
    let s = Books.name(r.book) + " " + r.chapter;
    if (r.verse) { s += ":" + r.verse; if (r.end && r.end !== r.verse) s += "-" + r.end; }
    return s;
  },
  short(r) {
    let s = Books.abbr(r.book) + " " + r.chapter;
    if (r.verse) { s += ":" + r.verse; if (r.end && r.end !== r.verse) s += "-" + r.end; }
    return s;
  },
  // "Gn 1:26", "Gênesis 1.26-28", "1 Co 13", "JHN.3.16", "Jo 3"
  parse(text) {
    const t = (text || "").trim();
    let m = t.match(/^([1-4]?[A-Z]{2,3})\.(\d+)(?:\.(\d+))?$/);
    if (m && BOOK_INFO[m[1]]) return { book: m[1], chapter: +m[2], verse: num(m[3]), end: null };
    m = t.match(/^([1-4]?\s*\.?\s*\p{L}[\p{L}\s.]*?)\s*(\d+)(?:\s*[:.,]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/u);
    if (!m) return null;
    const code = Books.code(m[1]); if (!code) return null;
    return { book: code, chapter: +m[2], verse: num(m[3]), end: num(m[4]) };
  },
  // Caminho completo (pastas + arquivo) -> referência. Usa a pasta quando o arquivo se chama só "7.mp3".
  fromPath(path) {
    const parts = path.split("/").map(p => p.trim()).filter(Boolean);
    const title = (parts.pop() || "").replace(/\.(mp3|m4a|wav|aac|aiff|caf|flac|mov)$/i, "").trim();
    // Faith Comes By Hearing: "A01___01_Genesis____…" / "B04___21_John…" (A = AT 1–39, B = NT 1–27)
    const fc = title.match(/^([AB])(\d{2})_+(\d{1,3})_/);
    if (fc) { const i = (fc[1] === "B" ? 39 : 0) + (+fc[2]) - 1, b = PROT66[i]; if (b) return { book: b, chapter: +fc[3], verse: null, end: null }; }
    // "Bible_de_43_john_A_01" (número do livro 01–66 e capítulo no fim)
    const bd = title.match(/^Bible_[a-z]{2}_(\d{2})_[^_]+_[A-Z]+_0*(\d{1,3})$/i);
    if (bd && PROT66[+bd[1] - 1]) return { book: PROT66[+bd[1] - 1], chapter: +bd[2], verse: null, end: null };
    const r = Ref.fromTitle(title);
    // livros de um só capítulo: "Jd 19" = Judas 1:19
    if (r && SINGLE_CHAPTER.includes(r.book) && !r.verse && r.chapter > 1 && !/___\d+_/.test(title)) return { book: r.book, chapter: 1, verse: r.chapter, end: null };
    if (r) return r;
    // "Áudio MP3 9" dentro da pasta "1 Pedro 1" -> 1 Pe 1:9 (pasta = livro + capítulo, número = versículo)
    const parent = (parts[parts.length - 1] || "").trim();
    let mv = title.match(/(\d{1,3})\s*$/);
    if (mv && parent) {
      const pr = Ref.parse(parent);
      if (pr && !pr.verse && pr.chapter > 0) return { book: pr.book, chapter: pr.chapter, verse: +mv[1], end: null };
    }
    // "7", "019", "Genesis 1 (11)" -> capítulo; livro vem da pasta
    let m = title.match(/^(\d{1,3})$/) || title.match(/\((\d{1,3})\)$/) || title.match(/^[A-Za-z]{1,4}[_ ]?(\d{1,3})$/);
    if (m) { const b = Ref.bookFromFolders(parts); if (b) return { book: b, chapter: +m[1], verse: null, end: null }; }
    return null;
  },
  bookFromFolders(parts) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const f = parts[i].replace(/^\d+\s*[-._]*\s*/, "").replace(/_/g, " ").trim();
      const toks = f.split(/\s+/);
      for (let k = toks.length; k >= 1; k--) { const c = Books.code(toks.slice(0, k).join(" ")); if (c) return c; }
    }
    return null;
  },
  // Abreviação com sufixo de língua: "Mtgr26", "Neal", "2ti04l"
  codeLoose(t) {
    const c = Books.code(t) || Books.prefix(t); if (c) return c;
    let m = t.match(/^(.*?)(gr|grego|hb|heb|al|fr|in|lt|es|l)$/i);
    if (m && m[1]) { const c2 = Books.code(m[1]) || Books.prefix(m[1]); if (c2) return c2; }
    m = t.match(/^(gr|hb)(.+)$/i);
    if (m) return Books.code(m[2]);
    return null;
  },
  // Nome de arquivo de áudio -> livro, capítulo (e versículo, se for arquivo por versículo).
  fromTitle(title) {
    const name = title.replace(/\.(mp3|m4a|wav|aac|aiff|caf|flac)$/i, "").trim().replace(/[.\s]+$/, "").replace(/^["“”'‘’]+/, "");
    let x;
    // Bible_de_53_2tess_B_02, Bible_fr_42_luke_F_06, Bible_de_44_acts_ZB_028 (capítulo)
    x = name.match(/^Bible_[a-z]{2}_\d+_([a-z0-9]+)_[A-Z]{1,2}_(\d+)$/i);
    if (x) { const c = Ref.codeLoose(x[1]); if (c) return { book: c, chapter: +x[2], verse: null, end: null }; }
    // 09-1 Samuel-02, 1116-Matthew_16, 19-Psalm-009, 1317-2nd Timothy_03a (capítulo, parte a/b)
    x = name.match(/^\d{2,4}-(.+?)[-_ ](\d{1,3})([a-d])?$/);
    if (x) { const c = Books.code(x[1]); if (c) return { book: c, chapter: +x[2], verse: null, end: null, part: x[3] || null }; }
    // Grego (voz feminina): 04John12, 15_1Ti05, 01Matt16
    x = name.match(/^\d{2}_?([1-3]?[A-Za-z]{2,})(\d{2,3})$/);
    if (x) { const c = Ref.codeLoose(x[1]); if (c) return { book: c, chapter: +x[2], verse: null, end: null }; }
    // GrEf01.02 χάρις ... (grego por versículo, com o texto no nome)
    x = name.match(/^Gr([1-3]?\p{L}{1,4}?)(\d{2})\.(\d{2,3})(?:[\s¶].*)?$/u);
    if (x) { const c = Books.code(x[1]); if (c) return { book: c, chapter: +x[2], verse: +x[3], end: null }; }
    // Tiago 1.19 (LGNTI_SBL)_ texto...  /  Tiago 1.11–12 (...)
    x = name.match(/^([1-3]?\s?\p{L}+)\s+(\d{1,3})\.(\d{1,3})(?:[–-](\d{1,3}))?\s*\(/u);
    if (x) { const c = Books.code(x[1]); if (c) return { book: c, chapter: +x[2], verse: x[4] ? +x[4] : +x[3], end: null }; } // "1.11–12 … 12 Μακάριος" = v. 12
    // Hebrew Bible Chapter By: 38-1Chron_06, 07-Daniel_2_4-49
    x = name.match(/^\d{2}-([1-3]?[A-Za-z ]+?)_(\d{1,3})(?:_(\d+)-(\d+))?$/);
    if (x) { const c = Ref.codeLoose(x[1]); if (c) return { book: c, chapter: +x[2], verse: null, end: null, from: num(x[3]), to: num(x[4]) }; }
    // Latim: 2ti04l, 1pe01l
    x = name.match(/^([1-3]?[a-z]{2,8})(\d{2,3})l$/i);
    if (x) { const c = Ref.codeLoose(x[1]); if (c) return { book: c, chapter: +x[2], verse: null, end: null }; }
    // 1Co01gr 13, 1Co01gr (livro+capítulo+sufixo de língua, depois versículo)
    x = name.match(/^([1-3]?\p{L}+?)(\d{1,3})(gr|hb|al|fr|lt)(?:\s+(\d{1,3}))?$/u);
    if (x) { const c = Books.code(x[1]); if (c) return { book: c, chapter: +x[2], verse: num(x[4]), end: null }; }
    // Tiago 1.27  θρησκεία…  /  (James 5,14)“ἀσθενεῖ…
    x = name.match(/^([1-3]?\s?[A-Za-zÀ-ÿ]+)\s+(\d{1,3})\.(\d{1,3})(?:\s|$)/) || name.match(/^\(([1-3]?\s?[A-Za-z]+)\s+(\d{1,3}),\s*(\d{1,3})\)/);
    if (x) { const c = Books.code(x[1]); if (c) return { book: c, chapter: +x[2], verse: +x[3], end: null }; }
    // Grego vpv: Mat03.07, Mtgr26. 14, Mcgr10 33, 1_Cor_16 3, Mt_01 (este último = capítulo)
    x = name.match(/^([1-3]?[_ ]?\p{L}+?)[_ ]?(\d{1,3})(?:\s*[. _]\s*(\d{1,3}))?$/u);
    if (x) { const c = Ref.codeLoose(x[1].replace(/[_ ]/g, "")); if (c) return { book: c, chapter: +x[2], verse: num(x[3]), end: null }; }
    let m = name.match(/^[ABab]\d+\.([1-4]?[A-Za-z]{2,5})\.(\d+)-(\d+)$/);
    if (m) { const c = Books.code(m[1]); if (c && +m[2] > 0 && +m[3] > 0) return { book: c, chapter: +m[2], verse: +m[3], end: null }; }
    m = name.match(/^[ABab]\d+_+(\d+)_+(.+?)_+[A-Z0-9]{6,}.*$/);
    if (m) { const c = Books.code(m[2]); if (c) return { book: c, chapter: +m[1], verse: null, end: null }; }
    m = name.match(/^[ABab]\d+_+(\d+)_+(.+?)_*[A-Z0-9]{8}DA$/);
    if (m) { const c = Books.code(m[2]); if (c) return { book: c, chapter: +m[1], verse: null, end: null }; }
    m = name.match(/^(?:\d+\s+)?([1-4]?\s?\p{L}+)\.?\s*(\d+)\s*[:.]\s*(\d+)(?:\s*-\s*(\d+))?$/u);
    if (m) { const c = Books.code(m[1]); if (c) return { book: c, chapter: +m[2], verse: +m[3], end: num(m[4]) }; }
    const verseName = name.replace(/_/g, " ");
    m = name.match(/^(.+?)[_-](\d+)[_-](\d+)$/);
    if (m) { const c = Books.code(m[1]); if (c && +m[2] > 0 && +m[3] > 0) return { book: c, chapter: +m[2], verse: +m[3], end: null }; }
    const p = Ref.parse(verseName); if (p && p.verse) return p;
    m = verseName.match(/^(?:\d+\s+)?([1-4]?\s*\p{L}[\p{L}\s]*?)\s+(\d+)\s+(\d+)$/u);
    if (m) { const c = Books.code(m[1]); if (c && +m[2] > 0 && +m[3] > 0) return { book: c, chapter: +m[2], verse: +m[3], end: null }; }
    const cleaned = name.replace(/\(cont\.?\)/gi, "").replace(/_/g, " ").replace(/-/g, " ");
    const tokens = cleaned.split(/[ .]+/).filter(Boolean);
    const last = tokens[tokens.length - 1];
    if (!last || !/^\d+$/.test(last)) {
      for (let s = 0; s < tokens.length; s++) {
        const c = Books.code(tokens.slice(s).join(" "));
        if (c && SINGLE_CHAPTER.includes(c)) return { book: c, chapter: 1, verse: null, end: null };
      }
      return null;
    }
    tokens.pop();
    for (let s = 0; s < tokens.length; s++) {
      const c = Books.code(tokens.slice(s).join(" "));
      if (c) return { book: c, chapter: +last, verse: null, end: null };
    }
    return null;
  }
};

if (typeof module !== "undefined") module.exports = { Books, Ref, fold };
