import { useMemo } from "react";

import { useLanguage } from "./index";

/** Strings for the Report Safety Check page (route /chain-integrity) and
 * its guided demo. Written for people who aren't analysts: a "seal" stands
 * in for a hash, and every status says what it means and what to do. Kept
 * apart from the app-wide dictionaries like lib/i18n/simulations.ts; `sw`
 * must have every key (checked by chain.test.ts). */
const en = {
  "page.title": "Report Safety Check",
  "page.subtitle":
    "Every case report gets a digital seal the moment it's sent. If anyone changes a report afterwards, its seal breaks. This page checks every seal.",
  "page.checkAgain": "Check again",
  "page.checking": "Checking…",
  "page.loadFailed": "Couldn't reach the server to run the check: {{error}}",

  "status.safeTitle": "All reports are safe",
  "status.safeBody": "All {{total}} reports still match their seals. None have been changed since they were sent.",
  "status.problemTitle": "Some reports need checking",
  "status.problemBody": "{{count}} of {{total}} reports no longer match their seals. Start with the cards below.",
  "status.checkedAt": "Checked at {{time}}",
  "status.chipSafe": "{{count}} safe",
  "status.chipCorrected": "{{count}} corrected properly",
  "status.chipProblem": "{{count}} need checking",

  "kind.safe": "Safe",
  "kind.changed": "Changed after it was sent",
  "kind.moved": "Out of order",
  "kind.correction": "Correction of #{{id}}",
  "kind.corrected": "Corrected — replaced by a newer report",

  "action.heading": "What needs your attention",
  "action.changedWhat": "The numbers in this report were changed after it was sent.",
  "action.movedWhat": "A report before this one was removed, or the reports were put out of order.",
  "action.impact": "Forecasts and vaccine allocations for {{county}} may be using wrong numbers.",
  "action.stepsTitle": "What to do",
  "action.step1": "Compare this report with the facility's paper register.",
  "action.step2": "Contact {{facility}} to confirm the real figures.",
  "action.step3": "Send a correction with the confirmed figures. The original stays in the history.",
  "action.compare": "Compare seals",
  "action.viewReport": "View in Case Reports",
  "action.correct": "Send a correction",

  "demo.title": "How does this work? (1-minute demo)",
  "demo.intro": "Practice here. These 4 reports are made up and nothing you change affects real data.",
  "demo.step1": "Each clinic report below was sealed when it was sent. The seal is made from its numbers.",
  "demo.step2": "Now change Tuesday's cases, for example from 8 to 80.",
  "demo.step3": "Only that report's seal breaks. We know exactly which report was changed, and the others stay safe.",
  "demo.cases": "Confirmed cases",
  "demo.day.mon": "Monday",
  "demo.day.tue": "Tuesday",
  "demo.day.wed": "Wednesday",
  "demo.day.thu": "Thursday",
  "demo.sealOk": "Seal intact",
  "demo.sealBroken": "Seal broken",
  "demo.sealCode": "Seal code",
  "demo.allGood": "Every seal still matches. Try changing a number.",
  "demo.caught": "Caught it. The changed report's seal no longer matches the one made when it was sent.",
  "demo.reset": "Reset demo",
  "demo.computing": "Preparing the demo…",

  "list.title": "All reports",
  "list.subtitle": "Oldest to newest. Select a report to see its seal.",
  "list.filter": "Show",
  "list.filterAll": "All",
  "list.filterProblems": "Need checking",
  "list.filterCorrections": "Corrections",
  "list.empty": "No reports match this filter.",
  "list.month": "{{month}} · {{count}} reports",
  "list.cases": "{{count}} cases",
  "list.notFound": "Report #{{id}} isn't in the list.",

  "detail.title": "Report #{{id}}",
  "detail.position": "{{n}} of {{total}}",
  "detail.prev": "Previous report",
  "detail.next": "Next report",
  "detail.date": "Report date",
  "detail.county": "County",
  "detail.facility": "Facility",
  "detail.cases": "Confirmed cases",
  "detail.check1Ok": "The numbers haven't changed since it was sent.",
  "detail.check1Bad": "The numbers were changed after it was sent.",
  "detail.check2Ok": "It's still in its original place, after report #{{prev}}.",
  "detail.check2First": "It's the very first report, so nothing comes before it.",
  "detail.check2Bad": "It no longer lines up with the report before it. A report may have been removed or moved.",

  "compare.title": "Compare the seals",
  "compare.subtitle":
    "A seal is a code made from the report's contents. Same contents always make the same code; change anything and the code changes completely.",
  "compare.contentTitle": "1. Has the report changed?",
  "compare.storedSeal": "Seal made when it was sent",
  "compare.currentSeal": "Seal made from the report as it is now",
  "compare.linkTitle": "2. Is it still in its place?",
  "compare.pointsTo": "Seal of the report before it (as recorded in this report)",
  "compare.prevActual": "Seal of the report before it (actual)",
  "compare.noPrevious": "(none, this is the first report)",
  "compare.match": "Match",
  "compare.mismatch": "Don't match: {{count}} of {{total}} characters differ",
  "compare.legend": "Differences are highlighted.",

  "lookup.title": "Check a seal code",
  "lookup.subtitle":
    "Have a seal code from when a report was sent (shown on the confirmation screen, or noted on paper)? Paste it here to find the report and check it.",
  "lookup.label": "Seal code",
  "lookup.placeholder": "Paste a 64-character seal code",
  "lookup.found": "This seal belongs to report #{{id}}: {{facility}}, {{date}}.",
  "lookup.foundSafe": "That report still matches this seal.",
  "lookup.foundBad": "That report has been changed since it was sealed. See the cards above.",
  "lookup.notFound": "No report has this exact seal.",
  "lookup.closest": "Closest seal is report #{{id}}. Compared below:",
  "lookup.tooShort": "Seal codes are 64 characters. This one has {{count}}.",
  "lookup.yourCode": "Your code",
  "lookup.reportSeal": "Report #{{id}}'s seal",
  "lookup.open": "Open this report",

  "tech.summary": "Technical details (for auditors)",
  "tech.body":
    "Seals are SHA-256 hashes. Each report's seal is calculated from its previous report's seal, county, facility, report date, confirmed, suspected and deaths, the reporting user and the time it was created. The check recalculates every seal on the server and compares it with the stored one, then confirms each report's \"previous seal\" equals the stored seal of the report before it.",
  "tech.recordHash": "Stored record_hash",
  "tech.computedHash": "Recomputed hash",
  "tech.previousHash": "Stored previous_hash",
} as const;

export type ChainKey = keyof typeof en;

const sw: Record<ChainKey, string> = {
  "page.title": "Ukaguzi wa Usalama wa Ripoti",
  "page.subtitle":
    "Kila ripoti ya visa hupewa muhuri wa kidijitali inapotumwa. Mtu akibadilisha ripoti baadaye, muhuri wake huvunjika. Ukurasa huu hukagua kila muhuri.",
  "page.checkAgain": "Kagua tena",
  "page.checking": "Inakagua…",
  "page.loadFailed": "Imeshindwa kufikia seva ili kukagua: {{error}}",

  "status.safeTitle": "Ripoti zote ziko salama",
  "status.safeBody": "Ripoti zote {{total}} bado zinalingana na mihuri yao. Hakuna iliyobadilishwa tangu ilipotumwa.",
  "status.problemTitle": "Baadhi ya ripoti zinahitaji kukaguliwa",
  "status.problemBody": "Ripoti {{count}} kati ya {{total}} hazilingani tena na mihuri yao. Anza na kadi zilizo hapa chini.",
  "status.checkedAt": "Imekaguliwa saa {{time}}",
  "status.chipSafe": "{{count}} salama",
  "status.chipCorrected": "{{count}} zimesahihishwa ipasavyo",
  "status.chipProblem": "{{count}} zinahitaji kukaguliwa",

  "kind.safe": "Salama",
  "kind.changed": "Imebadilishwa baada ya kutumwa",
  "kind.moved": "Haiko kwa mpangilio",
  "kind.correction": "Marekebisho ya #{{id}}",
  "kind.corrected": "Imesahihishwa — imebadilishwa na ripoti mpya",

  "action.heading": "Kinachohitaji umakini wako",
  "action.changedWhat": "Takwimu za ripoti hii zilibadilishwa baada ya kutumwa.",
  "action.movedWhat": "Ripoti iliyotangulia iliondolewa, au ripoti ziliwekwa nje ya mpangilio.",
  "action.impact": "Utabiri na mgao wa chanjo kwa {{county}} huenda unatumia takwimu zisizo sahihi.",
  "action.stepsTitle": "Cha kufanya",
  "action.step1": "Linganisha ripoti hii na daftari la karatasi la kituo.",
  "action.step2": "Wasiliana na {{facility}} kuthibitisha takwimu halisi.",
  "action.step3": "Tuma marekebisho yenye takwimu zilizothibitishwa. Ripoti ya awali inabaki kwenye historia.",
  "action.compare": "Linganisha mihuri",
  "action.viewReport": "Tazama kwenye Ripoti za Visa",
  "action.correct": "Tuma marekebisho",

  "demo.title": "Hii inafanyaje kazi? (onyesho la dakika 1)",
  "demo.intro": "Fanya mazoezi hapa. Ripoti hizi 4 ni za mfano, na chochote utakachobadilisha hakiathiri data halisi.",
  "demo.step1": "Kila ripoti ya kliniki hapa chini ilipigwa muhuri ilipotumwa. Muhuri hutengenezwa kutokana na takwimu zake.",
  "demo.step2": "Sasa badilisha visa vya Jumanne, kwa mfano kutoka 8 hadi 80.",
  "demo.step3": "Muhuri wa ripoti hiyo pekee ndio unavunjika. Tunajua ni ripoti ipi hasa ilibadilishwa, na nyingine zinabaki salama.",
  "demo.cases": "Visa vilivyothibitishwa",
  "demo.day.mon": "Jumatatu",
  "demo.day.tue": "Jumanne",
  "demo.day.wed": "Jumatano",
  "demo.day.thu": "Alhamisi",
  "demo.sealOk": "Muhuri uko sawa",
  "demo.sealBroken": "Muhuri umevunjika",
  "demo.sealCode": "Msimbo wa muhuri",
  "demo.allGood": "Kila muhuri bado unalingana. Jaribu kubadilisha namba.",
  "demo.caught": "Imenaswa. Muhuri wa ripoti iliyobadilishwa haulingani tena na ule uliotengenezwa ilipotumwa.",
  "demo.reset": "Anza upya",
  "demo.computing": "Inaandaa onyesho…",

  "list.title": "Ripoti zote",
  "list.subtitle": "Kuanzia ya zamani hadi mpya. Chagua ripoti kuona muhuri wake.",
  "list.filter": "Onyesha",
  "list.filterAll": "Zote",
  "list.filterProblems": "Zinahitaji kukaguliwa",
  "list.filterCorrections": "Marekebisho",
  "list.empty": "Hakuna ripoti zinazolingana na kichujio hiki.",
  "list.month": "{{month}} · ripoti {{count}}",
  "list.cases": "visa {{count}}",
  "list.notFound": "Ripoti #{{id}} haipo kwenye orodha.",

  "detail.title": "Ripoti #{{id}}",
  "detail.position": "{{n}} kati ya {{total}}",
  "detail.prev": "Ripoti iliyotangulia",
  "detail.next": "Ripoti inayofuata",
  "detail.date": "Tarehe ya ripoti",
  "detail.county": "Kaunti",
  "detail.facility": "Kituo",
  "detail.cases": "Visa vilivyothibitishwa",
  "detail.check1Ok": "Takwimu hazijabadilika tangu ilipotumwa.",
  "detail.check1Bad": "Takwimu zilibadilishwa baada ya kutumwa.",
  "detail.check2Ok": "Bado iko mahali pake pa awali, baada ya ripoti #{{prev}}.",
  "detail.check2First": "Ni ripoti ya kwanza kabisa, hakuna inayoitangulia.",
  "detail.check2Bad": "Hailingani tena na ripoti iliyoitangulia. Huenda ripoti iliondolewa au kuhamishwa.",

  "compare.title": "Linganisha mihuri",
  "compare.subtitle":
    "Muhuri ni msimbo unaotengenezwa kutokana na yaliyomo kwenye ripoti. Yaliyomo yale yale hutoa msimbo ule ule; ukibadilisha chochote, msimbo hubadilika kabisa.",
  "compare.contentTitle": "1. Je, ripoti imebadilika?",
  "compare.storedSeal": "Muhuri uliotengenezwa ilipotumwa",
  "compare.currentSeal": "Muhuri unaotengenezwa kutokana na ripoti ilivyo sasa",
  "compare.linkTitle": "2. Je, bado iko mahali pake?",
  "compare.pointsTo": "Muhuri wa ripoti iliyotangulia (kama ulivyorekodiwa kwenye ripoti hii)",
  "compare.prevActual": "Muhuri wa ripoti iliyotangulia (halisi)",
  "compare.noPrevious": "(hakuna, hii ni ripoti ya kwanza)",
  "compare.match": "Zinalingana",
  "compare.mismatch": "Hazilingani: herufi {{count}} kati ya {{total}} zinatofautiana",
  "compare.legend": "Tofauti zimeangaziwa.",

  "lookup.title": "Kagua msimbo wa muhuri",
  "lookup.subtitle":
    "Una msimbo wa muhuri wa wakati ripoti ilipotumwa (ulioonyeshwa kwenye skrini ya uthibitisho, au ulioandikwa kwenye karatasi)? Ubandike hapa kupata ripoti na kuikagua.",
  "lookup.label": "Msimbo wa muhuri",
  "lookup.placeholder": "Bandika msimbo wa muhuri wenye herufi 64",
  "lookup.found": "Muhuri huu ni wa ripoti #{{id}}: {{facility}}, {{date}}.",
  "lookup.foundSafe": "Ripoti hiyo bado inalingana na muhuri huu.",
  "lookup.foundBad": "Ripoti hiyo imebadilishwa tangu ilipopigwa muhuri. Tazama kadi zilizo juu.",
  "lookup.notFound": "Hakuna ripoti yenye muhuri huu kamili.",
  "lookup.closest": "Muhuri unaokaribiana zaidi ni wa ripoti #{{id}}. Umelinganishwa hapa chini:",
  "lookup.tooShort": "Misimbo ya muhuri ina herufi 64. Huu una {{count}}.",
  "lookup.yourCode": "Msimbo wako",
  "lookup.reportSeal": "Muhuri wa ripoti #{{id}}",
  "lookup.open": "Fungua ripoti hii",

  "tech.summary": "Maelezo ya kiufundi (kwa wakaguzi)",
  "tech.body":
    "Mihuri ni hashi za SHA-256. Muhuri wa kila ripoti hukokotolewa kutokana na muhuri wa ripoti iliyotangulia, kaunti, kituo, tarehe ya ripoti, visa vilivyothibitishwa, vinavyoshukiwa na vifo, mtumiaji aliyeripoti na muda ilipoundwa. Ukaguzi hukokotoa upya kila muhuri kwenye seva na kuulinganisha na uliohifadhiwa, kisha huthibitisha kuwa \"muhuri uliotangulia\" wa kila ripoti ni sawa na muhuri uliohifadhiwa wa ripoti iliyoitangulia.",
  "tech.recordHash": "record_hash iliyohifadhiwa",
  "tech.computedHash": "Hashi iliyokokotolewa upya",
  "tech.previousHash": "previous_hash iliyohifadhiwa",
};

export const CHAIN_DICTIONARIES = { en, sw };

export function useChainText() {
  const { language } = useLanguage();
  return useMemo(() => {
    const dict: Record<ChainKey, string> = language === "sw" ? sw : en;
    return (key: ChainKey, vars?: Record<string, string | number>) => {
      let value: string = dict[key] ?? en[key] ?? key;
      if (vars) for (const [name, v] of Object.entries(vars)) value = value.split(`{{${name}}}`).join(String(v));
      return value;
    };
  }, [language]);
}
