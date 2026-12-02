/**
 * Hard-case set for the annotator (measure M4 in docs/plans/annotation-v2.md).
 * Data only: scripts/eval-hardcases.ts loads, validates and scores it.
 *
 * Expectations are limited to what a trained phonetics teacher would accept
 * regardless of reading style. `tone` entries are `hard` only for list items;
 * every question tone is `preferred` and scored separately, because
 * research/01 §4.4 rejects "statement = fall, question = rise" as a rule.
 *
 * Reference syntax: a word is matched on its bare lowercase form (edge
 * punctuation removed, apostrophes kept). "word#2" is the second occurrence of
 * that word inside the case.
 *
 * Split: `dev` is for tuning, `holdout` is not to be read while tuning.
 */
import type { Tone } from "../src/lib/score/types";

export const CATEGORIES = [
  "aux-verb",
  "verb-complement",
  "complement-focus",
  "wh-focus",
  "contrast",
  "given-new",
  "lists",
  "titles-names",
  "numbers-units",
  "questions",
  "reported-speech",
  "long-clauses",
  "dashes-parentheticals",
  "contractions-negation",
] as const;
export type Category = (typeof CATEGORIES)[number];

export type Split = "dev" | "holdout";
export type CasePreset = "natural" | "clear" | "executive" | "story";

export interface NoBreakExpect {
  /** [a, b]: two references to adjacent tokens (b directly after a). No group boundary may fall between them. */
  pair: [string, string];
  basis: string;
}
export interface NucleusExpect {
  /** A word the target group contains. */
  group: string;
  /** The word(s) allowed to carry that group's nucleus. */
  word: string | string[];
  basis: string;
}
export interface NotNucleusExpect {
  group: string;
  /** Words that must not carry the nucleus of the group that contains `group`. */
  words: string[];
  basis: string;
}
export interface ToneExpect {
  group: string;
  oneOf: Tone[];
  strength: "hard" | "preferred";
  /**
   * The tone belongs to the word `group` names (a list item), not to the group that contains it.
   * A group's tone describes its final boundary, so the expectation applies only when that word
   * ends its group; otherwise it is not applicable and is not counted.
   */
  onItem?: true;
  basis: string;
}

export interface HardCase {
  id: string;
  category: Category;
  split: Split;
  preset: CasePreset;
  text: string;
  /** A failure already named in docs/evaluation/expert-prosody-review.md (final snapshot). Always `dev`. */
  openItem?: true;
  /** One of the six cases repeated three more times to estimate run-to-run variance. */
  variance?: true;
  /** Same passage as `twinOf`, run under another preset to compare preset behaviour. Not counted in the tables. */
  twinOf?: string;
  noBreak?: NoBreakExpect[];
  nucleus?: NucleusExpect[];
  notNucleus?: NotNucleusExpect[];
  tone?: ToneExpect[];
}

const B = {
  aux: "Auxiliary/modal, an adverb between, and the verb are one verb group; no tone-unit boundary inside it (Wells 2006 tonality; Gilbert 2008 thought groups; research/02 §6.2 P1: no break inside a VP).",
  verbObj: "A verb and its object pronoun form one phrase; a deaccented pronoun cannot open a thought group (Gilbert 2008; Roach 2009 weak forms; research/01 §3.2 weak-form conditions).",
  phrasal: "A phrasal verb and its particle are one lexical unit (research/02 §6.2 P1: no break inside a VP; Gilbert 2008).",
  infinitive: "Infinitival 'to' is a weak function word bound to its verb (Roach 2009; research/01 §3.2; prompt HARD RULE 1).",
  det: "Determiner or prenominal modifier plus noun is one noun phrase (research/02 §6.2 P1: no break inside an NP; Gilbert 2008).",
  prep: "A preposition and its object form one phrase; a thought group does not end on a preposition (Gilbert 2008; research/02 §6.2 P1).",
  verbComp: "A verb and its complement or a complementiser and its clause stay together (Wells 2006 tonality; prompt HARD RULE 1: never break between a verb and its complement).",
  subjVerb: "A short subject and its finite verb are one tone unit (Wells 2006 tonality: tone units are normally clauses or clause-sized pieces).",
  conj: "A conjunction is never the last word of a thought group (Gilbert 2008; prompt HARD RULE 1).",
  title: "A title and the name it introduces are one referring expression; a boundary inside it has no phonological motivation (Gilbert 2008; expert-prosody-review second round §4).",
  name: "A multi-word proper name is one referring expression (Gilbert 2008; research/02 §6.2 P1: no break inside an NP).",
  titleWeak: "A title or abbreviation inside a name is a reduced prenominal modifier, not a focus word (Wells 2006 tonicity: the nucleus falls on the head of the name).",
  num: "A number and its unit or measure noun are one quantity expression (research/02 §6.2 P1: no break inside an NP; Gilbert 2008).",
  date: "A month and its day number are one date expression (research/02 §6.2 P1: no break inside an NP).",
  complFocus: "Nuclear stress rule: in verb + object/complement the nucleus is the last lexical item, not the verb (Chomsky & Halle 1968; Wells 2006 tonicity; research/01 §6.1; expert-prosody-review final snapshot §3).",
  whFocus: "When the clause after the wh-word is given, the wh-word takes the nucleus and the given material is deaccented (Wells 2006 tonicity; Halliday 1967 given/new; Bolinger 1972).",
  contrast: "Contrastive focus overrides the last-lexical-item default; the contrasted word takes the nucleus (research/01 §6.1; Wells 2006 contrastive tonicity; Ladd 2008).",
  contrastPro: "A pro-form 'one' is deaccented; the contrasted modifier before it takes the nucleus (Wells 2006 tonicity; Ladd 2008).",
  given: "Given (already mentioned) information is deaccented and the nucleus moves to the new item (Halliday 1967 given/new; research/02 §6.2 P3 new/given contrast; Wells 2006 tonicity).",
  listTone: "A non-final list item signals continuation, so it does not fall; the last item falls (Wells 2006 tone; Gilbert 2008 list intonation).",
  listLast: "The last item of a list closes it with a fall (Wells 2006 tone; Gilbert 2008 list intonation).",
  listNucleus: "The final item of a list carries the nucleus of its group (nuclear stress rule; Wells 2006 tonicity).",
  yesNo: "Preferred, not required: the default tone of a yes/no question is a rise (Wells 2006 tone; research/01 §4.4 warns that this is a default and not a rule).",
  whTone: "Preferred, not required: the default tone of a wh-question is a fall (Wells 2006 tone; research/01 §4.4 warns that this is a default and not a rule).",
  reporting: "A reporting clause is a low, deaccented tail; the nucleus belongs to the quoted material (Wells 2006 tonicity; Cruttenden 1997 parentheticals).",
  quoteNucleus: "The nucleus of a quoted clause is its last lexical item (nuclear stress rule; Wells 2006 tonicity).",
  dash: "A parenthetical is its own tone unit; the host phrase is not split inside its own phrases (Wells 2006 tonality; Gilbert 2008).",
  neg: "A contracted negative auxiliary is one word bound to its verb (research/01 §3.3 contractions; Roach 2009).",
  nucleusLast: "A noun-final phrase takes its nucleus on the head noun or last lexical item (nuclear stress rule; research/02 §6.2 P1).",
} as const;

export const HARD_CASES: HardCase[] = [
  // ---- aux-verb ----
  {
    id: "aux-1",
    category: "aux-verb",
    split: "dev",
    preset: "natural",
    variance: true,
    text: "We will probably need a bigger room, so I have already asked the venue about it.",
    noBreak: [
      { pair: ["will", "probably"], basis: B.aux },
      { pair: ["probably", "need"], basis: B.aux },
      { pair: ["have", "already"], basis: B.aux },
      { pair: ["already", "asked"], basis: B.aux },
      { pair: ["a", "bigger"], basis: B.det },
      { pair: ["the", "venue"], basis: B.det },
    ],
  },
  {
    id: "aux-2",
    category: "aux-verb",
    split: "dev",
    preset: "clear",
    text: "She has been working on the report since Monday, and she should have finished it by now.",
    noBreak: [
      { pair: ["has", "been"], basis: B.aux },
      { pair: ["been", "working"], basis: B.aux },
      { pair: ["should", "have"], basis: B.aux },
      { pair: ["have", "finished"], basis: B.aux },
      { pair: ["finished", "it"], basis: B.verbObj },
      { pair: ["the", "report"], basis: B.det },
    ],
  },
  {
    id: "aux-3",
    category: "aux-verb",
    split: "holdout",
    preset: "executive",
    text: "They didn't really understand why the numbers were still dropping.",
    noBreak: [
      { pair: ["didn't", "really"], basis: B.aux },
      { pair: ["really", "understand"], basis: B.aux },
      { pair: ["were", "still"], basis: B.aux },
      { pair: ["still", "dropping"], basis: B.aux },
      { pair: ["the", "numbers"], basis: B.det },
    ],
  },

  // ---- verb-complement ----
  {
    id: "vcomp-1",
    category: "verb-complement",
    split: "dev",
    preset: "natural",
    text: "Could you send me the draft before lunch? I want to read it out loud tonight.",
    noBreak: [
      { pair: ["could", "you"], basis: B.aux },
      { pair: ["send", "me"], basis: B.verbObj },
      { pair: ["the", "draft"], basis: B.det },
      { pair: ["before", "lunch"], basis: B.prep },
      { pair: ["want", "to"], basis: B.infinitive },
      { pair: ["to", "read"], basis: B.infinitive },
      { pair: ["read", "it"], basis: B.verbObj },
      { pair: ["out", "loud"], basis: B.phrasal },
    ],
  },
  {
    id: "vcomp-2",
    category: "verb-complement",
    split: "dev",
    preset: "clear",
    text: "Please turn off your phone and put it away before we start.",
    noBreak: [
      { pair: ["turn", "off"], basis: B.phrasal },
      { pair: ["your", "phone"], basis: B.det },
      { pair: ["put", "it"], basis: B.verbObj },
      { pair: ["it", "away"], basis: B.phrasal },
    ],
  },
  {
    id: "vcomp-3",
    category: "verb-complement",
    split: "holdout",
    preset: "natural",
    text: "I need to figure out how to explain it to the team without making it sound complicated.",
    noBreak: [
      { pair: ["need", "to"], basis: B.infinitive },
      { pair: ["to", "figure"], basis: B.infinitive },
      { pair: ["figure", "out"], basis: B.phrasal },
      { pair: ["how", "to#2"], basis: B.infinitive },
      { pair: ["to#2", "explain"], basis: B.infinitive },
      { pair: ["explain", "it"], basis: B.verbObj },
      { pair: ["the", "team"], basis: B.det },
      { pair: ["making", "it#2"], basis: B.verbObj },
      { pair: ["sound", "complicated"], basis: B.verbComp },
    ],
  },

  // ---- complement-focus ----
  {
    id: "cfocus-1",
    category: "complement-focus",
    split: "dev",
    preset: "natural",
    variance: true,
    openItem: true,
    text: "She said no, so we started without her.",
    noBreak: [
      { pair: ["she", "said"], basis: B.subjVerb },
      { pair: ["said", "no"], basis: B.verbComp },
      { pair: ["without", "her"], basis: B.prep },
    ],
    nucleus: [{ group: "said", word: "no", basis: B.complFocus }],
    notNucleus: [{ group: "said", words: ["said"], basis: B.complFocus }],
  },
  {
    id: "cfocus-2",
    category: "complement-focus",
    split: "dev",
    preset: "natural",
    openItem: true,
    text: "What happens if the client says no?",
    noBreak: [
      { pair: ["if", "the"], basis: B.conj },
      { pair: ["the", "client"], basis: B.det },
      { pair: ["client", "says"], basis: B.subjVerb },
      { pair: ["says", "no"], basis: B.verbComp },
    ],
    nucleus: [{ group: "says", word: "no", basis: B.complFocus }],
    notNucleus: [{ group: "says", words: ["says", "client"], basis: B.complFocus }],
  },
  {
    id: "cfocus-3",
    category: "complement-focus",
    split: "holdout",
    preset: "clear",
    text: "The waiter brought the check, and she paid in cash.",
    noBreak: [
      { pair: ["the", "waiter"], basis: B.det },
      { pair: ["brought", "the#2"], basis: B.verbComp },
      { pair: ["the#2", "check"], basis: B.det },
      { pair: ["paid", "in"], basis: B.verbComp },
      { pair: ["in", "cash"], basis: B.prep },
    ],
    nucleus: [
      { group: "brought", word: "check", basis: B.complFocus },
      { group: "paid", word: "cash", basis: B.complFocus },
    ],
    notNucleus: [
      { group: "brought", words: ["brought", "waiter"], basis: B.complFocus },
      { group: "paid", words: ["paid"], basis: B.complFocus },
    ],
  },

  // ---- wh-focus ----
  {
    id: "wh-1",
    category: "wh-focus",
    split: "dev",
    preset: "natural",
    variance: true,
    openItem: true,
    text: "Everybody agrees that the client has to be told. And who is going to tell them?",
    noBreak: [
      { pair: ["has", "to"], basis: B.infinitive },
      { pair: ["be", "told"], basis: B.aux },
      { pair: ["who", "is"], basis: B.subjVerb },
      { pair: ["is", "going"], basis: B.aux },
      { pair: ["going", "to#2"], basis: B.infinitive },
      { pair: ["to#2", "tell"], basis: B.infinitive },
      { pair: ["tell", "them"], basis: B.verbObj },
    ],
    nucleus: [{ group: "who", word: "who", basis: B.whFocus }],
    notNucleus: [{ group: "who", words: ["tell"], basis: B.whFocus }],
    tone: [{ group: "who", oneOf: ["fall"], strength: "preferred", basis: B.whTone }],
  },
  {
    id: "wh-2",
    category: "wh-focus",
    split: "dev",
    preset: "clear",
    text: "Somebody deleted the shared folder last night. Who deleted it?",
    noBreak: [
      { pair: ["the", "shared"], basis: B.det },
      { pair: ["shared", "folder"], basis: B.det },
      { pair: ["who", "deleted#2"], basis: B.subjVerb },
      { pair: ["deleted#2", "it"], basis: B.verbObj },
    ],
    nucleus: [{ group: "who", word: "who", basis: B.whFocus }],
    notNucleus: [{ group: "who", words: ["deleted#2"], basis: B.whFocus }],
    tone: [{ group: "who", oneOf: ["fall"], strength: "preferred", basis: B.whTone }],
  },
  {
    id: "wh-3",
    category: "wh-focus",
    split: "holdout",
    preset: "story",
    text: "The back door was unlocked this morning. Who unlocked it?",
    noBreak: [
      { pair: ["was", "unlocked"], basis: B.aux },
      { pair: ["this", "morning"], basis: B.det },
      { pair: ["who", "unlocked#2"], basis: B.subjVerb },
      { pair: ["unlocked#2", "it"], basis: B.verbObj },
    ],
    nucleus: [{ group: "who", word: "who", basis: B.whFocus }],
    notNucleus: [{ group: "who", words: ["unlocked#2"], basis: B.whFocus }],
    tone: [{ group: "who", oneOf: ["fall"], strength: "preferred", basis: B.whTone }],
  },

  // ---- contrast ----
  {
    id: "contrast-1",
    category: "contrast",
    split: "dev",
    preset: "natural",
    variance: true,
    openItem: true,
    text: 'He promised, "I\'ll be there in five minutes." That was forty minutes ago.',
    noBreak: [
      { pair: ["i'll", "be"], basis: B.aux },
      { pair: ["be", "there"], basis: B.verbComp },
      { pair: ["five", "minutes"], basis: B.num },
      { pair: ["that", "was"], basis: B.subjVerb },
      { pair: ["was", "forty"], basis: B.verbComp },
      { pair: ["forty", "minutes#2"], basis: B.num },
    ],
    nucleus: [{ group: "forty", word: "forty", basis: B.contrast }],
    notNucleus: [{ group: "forty", words: ["minutes#2", "ago"], basis: B.contrast }],
  },
  {
    id: "contrast-2",
    category: "contrast",
    split: "dev",
    preset: "executive",
    text: "The problem is not the price, but the timing.",
    noBreak: [
      { pair: ["the", "problem"], basis: B.det },
      { pair: ["is", "not"], basis: B.neg },
      { pair: ["not", "the#2"], basis: B.det },
      { pair: ["the#2", "price"], basis: B.det },
      { pair: ["but", "the#3"], basis: B.conj },
      { pair: ["the#3", "timing"], basis: B.det },
    ],
    nucleus: [
      { group: "price", word: ["price", "not"], basis: B.contrast },
      { group: "timing", word: "timing", basis: B.contrast },
    ],
    notNucleus: [{ group: "price", words: ["problem"], basis: B.contrast }],
  },
  {
    id: "contrast-3",
    category: "contrast",
    split: "holdout",
    preset: "clear",
    text: "I ordered the red one, not the blue one.",
    noBreak: [
      { pair: ["the", "red"], basis: B.det },
      { pair: ["red", "one"], basis: B.det },
      { pair: ["the#2", "blue"], basis: B.det },
      { pair: ["blue", "one#2"], basis: B.det },
    ],
    nucleus: [
      { group: "red", word: "red", basis: B.contrastPro },
      { group: "blue", word: "blue", basis: B.contrastPro },
    ],
    notNucleus: [
      { group: "red", words: ["one"], basis: B.contrastPro },
      { group: "blue", words: ["one#2"], basis: B.contrastPro },
    ],
  },

  // ---- given-new ----
  {
    id: "given-1",
    category: "given-new",
    split: "dev",
    preset: "natural",
    text: "Marta bought a new laptop yesterday. The laptop was surprisingly cheap.",
    noBreak: [
      { pair: ["a", "new"], basis: B.det },
      { pair: ["new", "laptop"], basis: B.det },
      { pair: ["the", "laptop#2"], basis: B.det },
      { pair: ["was", "surprisingly"], basis: B.aux },
      { pair: ["surprisingly", "cheap"], basis: B.verbComp },
    ],
    nucleus: [{ group: "cheap", word: "cheap", basis: B.given }],
    notNucleus: [{ group: "cheap", words: ["laptop#2"], basis: B.given }],
  },
  {
    id: "given-2",
    category: "given-new",
    split: "dev",
    preset: "clear",
    text: "Our trial ends on Friday. Please send the feedback before Friday.",
    noBreak: [
      { pair: ["on", "friday"], basis: B.prep },
      { pair: ["the", "feedback"], basis: B.det },
      { pair: ["before", "friday#2"], basis: B.prep },
    ],
    nucleus: [{ group: "feedback", word: "feedback", basis: B.given }],
    notNucleus: [{ group: "feedback", words: ["friday#2"], basis: B.given }],
  },
  {
    id: "given-3",
    category: "given-new",
    split: "holdout",
    preset: "executive",
    text: "We interviewed ten users about the checkout. Nine of them said the checkout was confusing.",
    noBreak: [
      { pair: ["ten", "users"], basis: B.num },
      { pair: ["about", "the"], basis: B.prep },
      { pair: ["the#2", "checkout#2"], basis: B.det },
      { pair: ["was", "confusing"], basis: B.verbComp },
    ],
    nucleus: [{ group: "confusing", word: "confusing", basis: B.given }],
    notNucleus: [{ group: "confusing", words: ["checkout#2"], basis: B.given }],
  },

  // ---- lists ----
  {
    id: "list-1",
    category: "lists",
    split: "dev",
    preset: "story",
    text: "For the shoot you'll need a tripod, a lamp, and a good microphone.",
    noBreak: [
      { pair: ["for", "the"], basis: B.prep },
      { pair: ["the", "shoot"], basis: B.det },
      { pair: ["a", "tripod"], basis: B.det },
      { pair: ["a#2", "lamp"], basis: B.det },
      { pair: ["and", "a#3"], basis: B.conj },
      { pair: ["a#3", "good"], basis: B.det },
      { pair: ["good", "microphone"], basis: B.det },
    ],
    nucleus: [{ group: "microphone", word: "microphone", basis: B.listNucleus }],
    tone: [
      { group: "tripod", oneOf: ["rise", "level", "fall-rise"], strength: "hard", onItem: true, basis: B.listTone },
      { group: "lamp", oneOf: ["rise", "level", "fall-rise"], strength: "hard", onItem: true, basis: B.listTone },
      { group: "microphone", oneOf: ["fall"], strength: "hard", onItem: true, basis: B.listLast },
    ],
  },
  {
    id: "list-2",
    category: "lists",
    split: "dev",
    preset: "clear",
    text: "Our three priorities are speed, reliability, and cost. Everything else can wait.",
    noBreak: [
      { pair: ["our", "three"], basis: B.det },
      { pair: ["three", "priorities"], basis: B.num },
      { pair: ["priorities", "are"], basis: B.subjVerb },
      { pair: ["and", "cost"], basis: B.conj },
      { pair: ["everything", "else"], basis: B.det },
      { pair: ["can", "wait"], basis: B.aux },
    ],
    nucleus: [{ group: "cost", word: "cost", basis: B.listNucleus }],
    tone: [
      { group: "speed", oneOf: ["rise", "level", "fall-rise"], strength: "hard", onItem: true, basis: B.listTone },
      { group: "reliability", oneOf: ["rise", "level", "fall-rise"], strength: "hard", onItem: true, basis: B.listTone },
      { group: "cost", oneOf: ["fall"], strength: "hard", onItem: true, basis: B.listLast },
    ],
  },
  {
    id: "list-3",
    category: "lists",
    split: "holdout",
    preset: "natural",
    text: "I packed my passport, a charger, two sweaters and a camera.",
    noBreak: [
      { pair: ["my", "passport"], basis: B.det },
      { pair: ["a", "charger"], basis: B.det },
      { pair: ["two", "sweaters"], basis: B.num },
      { pair: ["and", "a#2"], basis: B.conj },
      { pair: ["a#2", "camera"], basis: B.det },
    ],
    nucleus: [{ group: "camera", word: "camera", basis: B.listNucleus }],
    tone: [
      { group: "passport", oneOf: ["rise", "level", "fall-rise"], strength: "hard", onItem: true, basis: B.listTone },
      { group: "charger", oneOf: ["rise", "level", "fall-rise"], strength: "hard", onItem: true, basis: B.listTone },
      { group: "camera", oneOf: ["fall"], strength: "hard", onItem: true, basis: B.listLast },
    ],
  },

  // ---- titles-names ----
  {
    id: "title-1",
    category: "titles-names",
    split: "dev",
    preset: "natural",
    variance: true,
    text: "My mentor, Dr. Chen, used to say that practice beats talent.",
    noBreak: [
      { pair: ["my", "mentor"], basis: B.det },
      { pair: ["dr", "chen"], basis: B.title },
      { pair: ["used", "to"], basis: B.infinitive },
      { pair: ["to", "say"], basis: B.infinitive },
    ],
    notNucleus: [{ group: "dr", words: ["dr"], basis: B.titleWeak }],
  },
  {
    id: "title-2",
    category: "titles-names",
    split: "dev",
    preset: "clear",
    text: "We opened an office in St. Louis, and another one in Austin.",
    noBreak: [
      { pair: ["an", "office"], basis: B.det },
      { pair: ["in", "st"], basis: B.prep },
      { pair: ["st", "louis"], basis: B.name },
      { pair: ["another", "one"], basis: B.det },
      { pair: ["in#2", "austin"], basis: B.prep },
    ],
    notNucleus: [{ group: "st", words: ["st"], basis: B.titleWeak }],
  },
  {
    id: "title-3",
    category: "titles-names",
    split: "holdout",
    preset: "executive",
    text: "I'm Wei Zhang, a product manager at Northwind Labs, and this is Ms. Ortega, our head of design.",
    noBreak: [
      { pair: ["wei", "zhang"], basis: B.name },
      { pair: ["at", "northwind"], basis: B.prep },
      { pair: ["northwind", "labs"], basis: B.name },
      { pair: ["this", "is"], basis: B.subjVerb },
      { pair: ["ms", "ortega"], basis: B.title },
      { pair: ["our", "head"], basis: B.det },
      { pair: ["head", "of"], basis: B.prep },
      { pair: ["of", "design"], basis: B.prep },
    ],
    notNucleus: [{ group: "ms", words: ["ms"], basis: B.titleWeak }],
  },

  // ---- numbers-units ----
  {
    id: "num-1",
    category: "numbers-units",
    split: "dev",
    preset: "natural",
    text: "The update takes about forty minutes, so start it at 3:30 p.m. today.",
    noBreak: [
      { pair: ["about", "forty"], basis: B.num },
      { pair: ["forty", "minutes"], basis: B.num },
      { pair: ["start", "it"], basis: B.verbObj },
      { pair: ["at", "3:30"], basis: B.prep },
      { pair: ["3:30", "p.m"], basis: B.num },
    ],
  },
  {
    id: "num-2",
    category: "numbers-units",
    split: "dev",
    preset: "executive",
    text: "Revenue grew 12 percent to $4.5 million in the third quarter.",
    noBreak: [
      { pair: ["12", "percent"], basis: B.num },
      { pair: ["to", "4.5"], basis: B.prep },
      { pair: ["4.5", "million"], basis: B.num },
      { pair: ["in", "the"], basis: B.prep },
      { pair: ["the", "third"], basis: B.det },
      { pair: ["third", "quarter"], basis: B.det },
    ],
  },
  {
    id: "num-3",
    category: "numbers-units",
    split: "holdout",
    preset: "natural",
    text: "The workshop runs from June 3rd to June 7th, and costs 200 dollars per person.",
    noBreak: [
      { pair: ["from", "june"], basis: B.prep },
      { pair: ["june", "3rd"], basis: B.date },
      { pair: ["to", "june#2"], basis: B.prep },
      { pair: ["june#2", "7th"], basis: B.date },
      { pair: ["200", "dollars"], basis: B.num },
      { pair: ["per", "person"], basis: B.prep },
    ],
  },

  // ---- questions ----
  {
    id: "question-1",
    category: "questions",
    split: "dev",
    preset: "natural",
    text: "Do you have a minute to talk about the schedule? I think we need to move it.",
    noBreak: [
      { pair: ["do", "you"], basis: B.aux },
      { pair: ["you", "have"], basis: B.subjVerb },
      { pair: ["a", "minute"], basis: B.det },
      { pair: ["to", "talk"], basis: B.infinitive },
      { pair: ["talk", "about"], basis: B.verbComp },
      { pair: ["about", "the"], basis: B.prep },
      { pair: ["the", "schedule"], basis: B.det },
      { pair: ["need", "to#2"], basis: B.infinitive },
      { pair: ["to#2", "move"], basis: B.infinitive },
      { pair: ["move", "it"], basis: B.verbObj },
    ],
    tone: [{ group: "schedule", oneOf: ["rise"], strength: "preferred", basis: B.yesNo }],
  },
  {
    id: "question-2",
    category: "questions",
    split: "dev",
    preset: "clear",
    text: "Where should we put the new printer? Is the second floor free?",
    noBreak: [
      { pair: ["where", "should"], basis: B.aux },
      { pair: ["should", "we"], basis: B.aux },
      { pair: ["put", "the"], basis: B.verbComp },
      { pair: ["the", "new"], basis: B.det },
      { pair: ["new", "printer"], basis: B.det },
      { pair: ["is", "the#2"], basis: B.aux },
      { pair: ["second", "floor"], basis: B.det },
    ],
    tone: [
      { group: "printer", oneOf: ["fall"], strength: "preferred", basis: B.whTone },
      { group: "free", oneOf: ["rise"], strength: "preferred", basis: B.yesNo },
    ],
  },
  {
    id: "question-3",
    category: "questions",
    split: "holdout",
    preset: "story",
    text: "Can you hear that? Listen closely. It's the sound of an empty room.",
    noBreak: [
      { pair: ["can", "you"], basis: B.aux },
      { pair: ["you", "hear"], basis: B.subjVerb },
      { pair: ["hear", "that"], basis: B.verbObj },
      { pair: ["the", "sound"], basis: B.det },
      { pair: ["of", "an"], basis: B.prep },
      { pair: ["an", "empty"], basis: B.det },
      { pair: ["empty", "room"], basis: B.det },
    ],
    tone: [{ group: "hear", oneOf: ["rise"], strength: "preferred", basis: B.yesNo }],
  },

  // ---- reported-speech ----
  {
    id: "report-1",
    category: "reported-speech",
    split: "dev",
    preset: "natural",
    text: '"We are running late," she said, "so please start without us."',
    noBreak: [
      { pair: ["we", "are"], basis: B.subjVerb },
      { pair: ["are", "running"], basis: B.aux },
      { pair: ["she", "said"], basis: B.reporting },
      { pair: ["start", "without"], basis: B.verbComp },
      { pair: ["without", "us"], basis: B.prep },
    ],
    nucleus: [
      { group: "late", word: "late", basis: B.quoteNucleus },
      { group: "start", word: "start", basis: B.quoteNucleus },
    ],
    notNucleus: [{ group: "late", words: ["said"], basis: B.reporting }],
  },
  {
    id: "report-2",
    category: "reported-speech",
    split: "dev",
    preset: "executive",
    text: "He told me that the client had already signed, and that was the end of it.",
    noBreak: [
      { pair: ["that", "the"], basis: B.verbComp },
      { pair: ["the", "client"], basis: B.det },
      { pair: ["had", "already"], basis: B.aux },
      { pair: ["already", "signed"], basis: B.aux },
      { pair: ["the#2", "end"], basis: B.det },
      { pair: ["end", "of"], basis: B.prep },
      { pair: ["of", "it"], basis: B.prep },
    ],
    nucleus: [{ group: "end", word: "end", basis: B.nucleusLast }],
  },
  {
    id: "report-3",
    category: "reported-speech",
    split: "holdout",
    preset: "clear",
    text: "Our CEO said we must grow faster, and then she added that nobody should panic.",
    noBreak: [
      { pair: ["our", "ceo"], basis: B.det },
      { pair: ["must", "grow"], basis: B.aux },
      { pair: ["and", "then"], basis: B.conj },
      { pair: ["she", "added"], basis: B.subjVerb },
      { pair: ["added", "that"], basis: B.verbComp },
      { pair: ["that", "nobody"], basis: B.verbComp },
      { pair: ["nobody", "should"], basis: B.subjVerb },
      { pair: ["should", "panic"], basis: B.aux },
    ],
    nucleus: [{ group: "panic", word: "panic", basis: B.quoteNucleus }],
    notNucleus: [{ group: "added", words: ["added"], basis: B.reporting }],
  },

  // ---- long-clauses ----
  {
    id: "long-1",
    category: "long-clauses",
    split: "dev",
    preset: "natural",
    variance: true,
    openItem: true,
    text: "When the team finally shipped the feature that we had been arguing about for six weeks, nobody celebrated, because everyone was already thinking about the next deadline.",
    noBreak: [
      { pair: ["the", "team"], basis: B.det },
      { pair: ["finally", "shipped"], basis: B.aux },
      { pair: ["the#2", "feature"], basis: B.det },
      { pair: ["had", "been"], basis: B.aux },
      { pair: ["been", "arguing"], basis: B.aux },
      { pair: ["arguing", "about"], basis: B.verbComp },
      { pair: ["for", "six"], basis: B.prep },
      { pair: ["six", "weeks"], basis: B.num },
      { pair: ["was", "already"], basis: B.aux },
      { pair: ["already", "thinking"], basis: B.aux },
      { pair: ["thinking", "about#2"], basis: B.verbComp },
      { pair: ["the#3", "next"], basis: B.det },
      { pair: ["next", "deadline"], basis: B.det },
    ],
  },
  {
    id: "long-2",
    category: "long-clauses",
    split: "dev",
    preset: "executive",
    text: "If you want people to remember your message, you have to say one clear thing, and you have to say it more than once.",
    noBreak: [
      { pair: ["people", "to"], basis: B.infinitive },
      { pair: ["to", "remember"], basis: B.infinitive },
      { pair: ["your", "message"], basis: B.det },
      { pair: ["have", "to#2"], basis: B.infinitive },
      { pair: ["to#2", "say"], basis: B.infinitive },
      { pair: ["clear", "thing"], basis: B.det },
      { pair: ["have#2", "to#3"], basis: B.infinitive },
      { pair: ["to#3", "say#2"], basis: B.infinitive },
      { pair: ["say#2", "it"], basis: B.verbObj },
      { pair: ["more", "than"], basis: B.aux },
      { pair: ["than", "once"], basis: B.aux },
    ],
  },
  {
    id: "long-3",
    category: "long-clauses",
    split: "holdout",
    preset: "story",
    text: "After the storm had finally passed, the village woke up to find that the river had moved half a mile to the east.",
    noBreak: [
      { pair: ["the", "storm"], basis: B.det },
      { pair: ["had", "finally"], basis: B.aux },
      { pair: ["finally", "passed"], basis: B.aux },
      { pair: ["woke", "up"], basis: B.phrasal },
      { pair: ["to", "find"], basis: B.infinitive },
      { pair: ["find", "that"], basis: B.verbComp },
      { pair: ["that", "the#3"], basis: B.verbComp },
      { pair: ["had#2", "moved"], basis: B.aux },
      { pair: ["half", "a"], basis: B.num },
      { pair: ["a", "mile"], basis: B.num },
      { pair: ["to#2", "the#4"], basis: B.prep },
      { pair: ["the#4", "east"], basis: B.det },
    ],
  },

  // ---- dashes-parentheticals ----
  {
    id: "dash-1",
    category: "dashes-parentheticals",
    split: "dev",
    preset: "natural",
    text: "The plan — which took us three months to write — fits on one page.",
    noBreak: [
      { pair: ["the", "plan"], basis: B.det },
      { pair: ["took", "us"], basis: B.verbObj },
      { pair: ["three", "months"], basis: B.num },
      { pair: ["to", "write"], basis: B.infinitive },
      { pair: ["fits", "on"], basis: B.verbComp },
      { pair: ["on", "one"], basis: B.prep },
      { pair: ["one", "page"], basis: B.num },
    ],
  },
  {
    id: "dash-2",
    category: "dashes-parentheticals",
    split: "dev",
    preset: "clear",
    text: "Our new pricing (the one we announced in May) starts next month.",
    noBreak: [
      { pair: ["our", "new"], basis: B.det },
      { pair: ["new", "pricing"], basis: B.det },
      { pair: ["the", "one"], basis: B.det },
      { pair: ["we", "announced"], basis: B.subjVerb },
      { pair: ["in", "may"], basis: B.prep },
      { pair: ["next", "month"], basis: B.det },
    ],
  },
  {
    id: "dash-3",
    category: "dashes-parentheticals",
    split: "holdout",
    preset: "executive",
    text: "Look — and I say this with respect — the schedule is not realistic.",
    noBreak: [
      { pair: ["i", "say"], basis: B.subjVerb },
      { pair: ["say", "this"], basis: B.verbObj },
      { pair: ["with", "respect"], basis: B.prep },
      { pair: ["the", "schedule"], basis: B.det },
      { pair: ["is", "not"], basis: B.neg },
      { pair: ["not", "realistic"], basis: B.neg },
    ],
  },

  // ---- contractions-negation ----
  {
    id: "neg-1",
    category: "contractions-negation",
    split: "dev",
    preset: "natural",
    text: "I can't promise anything, but I won't stop trying.",
    noBreak: [
      { pair: ["i", "can't"], basis: B.neg },
      { pair: ["can't", "promise"], basis: B.neg },
      { pair: ["promise", "anything"], basis: B.verbObj },
      { pair: ["but", "i#2"], basis: B.conj },
      { pair: ["i#2", "won't"], basis: B.neg },
      { pair: ["won't", "stop"], basis: B.neg },
      { pair: ["stop", "trying"], basis: B.verbComp },
    ],
  },
  {
    id: "neg-2",
    category: "contractions-negation",
    split: "dev",
    preset: "clear",
    text: "That's not what I meant. I don't want a longer meeting, I want a shorter one.",
    noBreak: [
      { pair: ["that's", "not"], basis: B.neg },
      { pair: ["i#2", "don't"], basis: B.neg },
      { pair: ["don't", "want"], basis: B.neg },
      { pair: ["a", "longer"], basis: B.det },
      { pair: ["longer", "meeting"], basis: B.det },
      { pair: ["a#2", "shorter"], basis: B.det },
      { pair: ["shorter", "one"], basis: B.det },
    ],
    nucleus: [
      { group: "longer", word: "longer", basis: B.contrast },
      { group: "shorter", word: "shorter", basis: B.contrast },
    ],
    notNucleus: [
      { group: "longer", words: ["meeting"], basis: B.contrast },
      { group: "shorter", words: ["one"], basis: B.contrastPro },
    ],
  },
  {
    id: "neg-3",
    category: "contractions-negation",
    split: "holdout",
    preset: "natural",
    text: "I haven't seen the results yet, and I wouldn't trust them if I had.",
    noBreak: [
      { pair: ["haven't", "seen"], basis: B.neg },
      { pair: ["seen", "the"], basis: B.verbComp },
      { pair: ["the", "results"], basis: B.det },
      { pair: ["i#2", "wouldn't"], basis: B.neg },
      { pair: ["wouldn't", "trust"], basis: B.neg },
      { pair: ["trust", "them"], basis: B.verbObj },
      { pair: ["if", "i#3"], basis: B.conj },
    ],
  },

  // ---- preset twins: the same passage under `clear`, to compare presets ----
  { id: "vcomp-3~clear", twinOf: "vcomp-3", category: "verb-complement", split: "holdout", preset: "clear", text: "" },
  { id: "report-1~clear", twinOf: "report-1", category: "reported-speech", split: "dev", preset: "clear", text: "" },
  { id: "long-1~clear", twinOf: "long-1", category: "long-clauses", split: "dev", preset: "clear", text: "" },
  { id: "dash-1~clear", twinOf: "dash-1", category: "dashes-parentheticals", split: "dev", preset: "clear", text: "" },
];

export const SPLIT_POLICY =
  "Split by category: each category has three cases, two `dev` and one `holdout`. Cases already named in " +
  "docs/evaluation/expert-prosody-review.md (`openItem`) are always `dev`, because the holdout must stay unseen " +
  "and these failures are public. The holdout is not to be read while tuning; only its aggregate numbers are reported.";
