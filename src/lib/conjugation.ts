import type { NewCard } from "./cards";

/** base, past simple, past participle, French. "a|b" lists accepted variants. */
const IRREGULAR = `
be,was,been,être
become,became,become,devenir
begin,began,begun,commencer
break,broke,broken,casser
bring,brought,brought,apporter
build,built,built,construire
buy,bought,bought,acheter
catch,caught,caught,attraper
choose,chose,chosen,choisir
come,came,come,venir
cut,cut,cut,couper
deal,dealt,dealt,traiter
do,did,done,faire
draw,drew,drawn,dessiner
drive,drove,driven,conduire
eat,ate,eaten,manger
fall,fell,fallen,tomber
feel,felt,felt,ressentir
fight,fought,fought,se battre
find,found,found,trouver
fly,flew,flown,voler (en avion)
forget,forgot,forgotten,oublier
get,got,got|gotten,obtenir
give,gave,given,donner
go,went,gone,aller
grow,grew,grown,grandir
have,had,had,avoir
hear,heard,heard,entendre
hide,hid,hidden,cacher
hold,held,held,tenir
keep,kept,kept,garder
know,knew,known,savoir
lead,led,led,mener
learn,learned|learnt,learned|learnt,apprendre
leave,left,left,partir
lend,lent,lent,prêter
lose,lost,lost,perdre
make,made,made,fabriquer
mean,meant,meant,signifier
meet,met,met,rencontrer
pay,paid,paid,payer
put,put,put,mettre
read,read,read,lire
rise,rose,risen,augmenter
run,ran,run,courir
say,said,said,dire
see,saw,seen,voir
sell,sold,sold,vendre
send,sent,sent,envoyer
set,set,set,fixer
show,showed,shown|showed,montrer
sleep,slept,slept,dormir
speak,spoke,spoken,parler
spend,spent,spent,dépenser
stand,stood,stood,être debout
take,took,taken,prendre
teach,taught,taught,enseigner
tell,told,told,raconter
think,thought,thought,penser
understand,understood,understood,comprendre
win,won,won,gagner
write,wrote,written,écrire
carry,carried,carried,porter
study,studied,studied,étudier
plan,planned,planned,planifier
stop,stopped,stopped,arrêter
try,tried,tried,essayer
increase,increased,increased,augmenter
`.trim().split("\n").map((line) => {
  const [base, past, participle, french] = line.split(",");
  return { base, past: past.split("|"), participle: participle.split("|"), french };
});

type Verb = (typeof IRREGULAR)[number];

const PERSONS = [
  { pronoun: "I", be: "am", was: "was", singular: false },
  { pronoun: "you", be: "are", was: "were", singular: false },
  { pronoun: "she", be: "is", was: "was", singular: true },
  { pronoun: "they", be: "are", was: "were", singular: false },
];
type Person = (typeof PERSONS)[number];

const DOUBLED = new Set(["begin", "cut", "forget", "get", "put", "run", "set", "win", "plan", "stop"]);

/** Verbs of state, not used in continuous tenses. */
const STATIVE = new Set(["be", "have", "know", "mean", "understand"]);

function ing(base: string) {
  if (DOUBLED.has(base)) return `${base}${base.at(-1)}ing`;
  return /[^eo]e$/.test(base) && base !== "be" ? `${base.slice(0, -1)}ing` : `${base}ing`;
}

function thirdPerson(base: string) {
  if (base === "have") return "has";
  if (/(?:s|x|ch|sh|o)$/.test(base)) return `${base}es`;
  return /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ies` : `${base}s`;
}

const CONTRACTIONS: Record<string, string> = { am: "'m", are: "'re", is: "'s", have: "'ve", has: "'s", had: "'d", will: "'ll", would: "'d" };

const TENSES: { name: string; use: string; forms: (verb: Verb, person: Person) => string[] }[] = [
  {
    name: "present simple", use: "habits and facts",
    forms: (v, p) => [v.base === "be" ? p.be : p.singular ? thirdPerson(v.base) : v.base],
  },
  { name: "present continuous", use: "what is happening now", forms: (v, p) => [`${p.be} ${ing(v.base)}`] },
  { name: "past simple", use: "a finished action at a past time", forms: (v, p) => (v.base === "be" ? [p.was] : v.past) },
  { name: "past continuous", use: "an action in progress in the past", forms: (v, p) => [`${p.was} ${ing(v.base)}`] },
  { name: "present perfect", use: "a past action linked to the present", forms: (v, p) => v.participle.map((f) => `${p.singular ? "has" : "have"} ${f}`) },
  { name: "past perfect", use: "an action before another past action", forms: (v) => v.participle.map((f) => `had ${f}`) },
  { name: "future with will", use: "a prediction or a decision", forms: (v) => [`will ${v.base}`] },
  { name: "conditional with would", use: "an imagined situation", forms: (v) => [`would ${v.base}`] },
  { name: "conditional perfect", use: "something that could have happened but did not", forms: (v) => v.participle.map((f) => `would have ${f}`) },
];

/** Every verb, tense and person: always available, and free. */
export const CONJUGATION_CARDS: NewCard[] = IRREGULAR.flatMap((verb) =>
  TENSES.filter((tense) => !(STATIVE.has(verb.base) && tense.name.endsWith("continuous"))).flatMap((tense) =>
    PERSONS.map((person) => {
      const forms = tense.forms(verb, person);
      const answers = forms.flatMap((form) => {
        const [first, ...rest] = form.split(" ");
        const short = rest.length || verb.base === "be" ? CONTRACTIONS[first] : undefined;
        const tail = rest.length ? ` ${rest.join(" ")}` : "";
        return [form, `${person.pronoun} ${form}`, ...(short ? [`${person.pronoun}${short}${tail}`, `${short}${tail}`] : [])];
      });
      return {
        id: `verb:${verb.base}:${tense.name}:${person.pronoun}`, deck: "conjugation" as const, group: `verb:${verb.base}`,
        instruction: `Put the verb in the ${tense.name}`, prompt: `${person.pronoun} … (${verb.base})`, hint: verb.french, answers,
        explanation: `${tense.name[0].toUpperCase()}${tense.name.slice(1)}: ${tense.use}. Forms of the verb: ${verb.base}, ${verb.past.join(" or ")}${verb.base === "be" ? " or were" : ""}, ${verb.participle.join(" or ")}.`,
      };
    }),
  ),
);
