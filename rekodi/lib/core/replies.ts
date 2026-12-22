import { pageLink, VERDICT, type LiveCheck } from "./verdicts";

export type Lang = "en" | "sw";

export interface Button { id: string; title: string } // WhatsApp: at most 3, titles up to 20 characters
export interface Reply { text: string; buttons?: Button[]; image?: string }

export interface RecordHit {
  documentId: string;
  title: string;
  url: string;
  page: number;
  date: string | null;
  source: string;
  speaker: string | null;
  constituency: string | null;
  party: string | null;
  quote: string;
}

const pick = (lang: Lang, en: string, sw: string) => (lang === "sw" ? sw : en);
export const button = {
  human: (l: Lang): Button => ({ id: "human", title: pick(l, "Talk to a person", "Ongea na mtu") }),
  source: (l: Lang, checkId: string): Button => ({ id: `source:${checkId}`, title: pick(l, "See the source", "Ona chanzo") }),
  notify: (l: Lang, claimId: string): Button => ({ id: `notify:${claimId}`, title: pick(l, "Tell me the result", "Niambie matokeo") }),
  yes: (l: Lang, messageId: string): Button => ({ id: `heard:${messageId}`, title: pick(l, "Yes, check it", "Ndiyo, angalia") }),
  no: (l: Lang, messageId: string): Button => ({ id: `misheard:${messageId}`, title: pick(l, "No, that's wrong", "Hapana, si hivyo") }),
};

export function welcome(l: Lang): Reply {
  return {
    text: pick(l,
      "*Rekodi* checks political claims in Kenya against the official record.\n\nForward a text, screenshot, voice note or video. You get a published check, or what the record says, with the page.\n\nPeople decide every verdict. We never share your number. Send *delete my data* at any time.\n\nKiswahili: tuma *SW*",
      "*Rekodi* hulinganisha madai ya kisiasa nchini Kenya na rekodi rasmi.\n\nTuma ujumbe, picha, sauti au video. Utapata jibu lililochapishwa, au kile rekodi inasema, pamoja na ukurasa.\n\nWatu ndio huamua kila jibu. Hatutoi namba yako kwa mtu yeyote. Tuma *futa data yangu* wakati wowote.\n\nEnglish: send *EN*"),
    buttons: [button.human(l)],
  };
}

export const privacyLine = (l: Lang) => pick(l,
  "_Rekodi checks political claims. People decide every verdict. Send *delete my data* at any time._",
  "_Rekodi huangalia madai ya kisiasa. Watu ndio huamua kila jibu. Tuma *futa data yangu* wakati wowote._");

export function checked(l: Lang, c: LiveCheck, appUrl: string): Reply {
  const v = VERDICT[c.verdict];
  const link = `${appUrl}/checks/${c.slug}`;
  return {
    text: [
      `*${pick(l, v.en, v.sw).toUpperCase()}*`,
      `${pick(l, "Claim", "Dai")}: ${c.claim_text}`,
      l === "sw" ? c.summary_sw : c.summary_en,
      c.correction_note ? `${pick(l, "Corrected", "Imesahihishwa")}: ${c.correction_note}` : "",
      link,
    ].filter(Boolean).join("\n\n"),
    buttons: [button.source(l, c.check_id), button.human(l)],
    image: `${link}/card`,
  };
}

export function sourceOf(l: Lang, c: LiveCheck): Reply {
  const lines = c.evidence.slice(0, 3).map((e) =>
    `"${e.quote}"\n${[e.speaker, e.title, e.page ? `${pick(l, "page", "ukurasa")} ${e.page}` : null].filter(Boolean).join(", ")}\n${pageLink(e.url, e.page)}`);
  return { text: lines.join("\n\n"), buttons: [button.human(l)] };
}

export function cite(l: Lang, h: RecordHit): string {
  const who = h.speaker
    ? h.speaker + (h.constituency ? ` (${[h.constituency, h.party].filter(Boolean).join(", ")})` : "")
    : null;
  return [who, h.title, `${pick(l, "page", "ukurasa")} ${h.page}`].filter(Boolean).join(", ");
}

/** Shows the record without judging the claim. The caveat is part of the message, not a footnote. */
export function onRecord(l: Lang, hits: RecordHit[], claimId: string): Reply {
  return {
    text: [
      pick(l,
        "*NOT CHECKED YET.* Nobody has published a verdict on this. The official record has something related:",
        "*BADO HAIJAKAGULIWA.* Hakuna jibu lililochapishwa kuhusu hili. Rekodi rasmi ina jambo linalohusiana:"),
      ...hits.map((h) => `"${h.quote}"\n${cite(l, h)}\n${pageLink(h.url, h.page)}`),
      pick(l,
        "This shows what was said or recorded. It does not prove the claim true or false.",
        "Hii inaonyesha kilichosemwa au kurekodiwa. Haithibitishi kuwa dai ni kweli au si kweli."),
    ].join("\n\n"),
    buttons: [button.notify(l, claimId), button.human(l)],
  };
}

export function notChecked(l: Lang, claimId: string, askers: number): Reply {
  const others = askers > 1
    ? pick(l, ` ${askers} people have asked about it.`, ` Watu ${askers} wameuliza kulihusu.`) : "";
  return {
    text: pick(l,
      `*NOT CHECKED YET.* We found nothing on this in published checks or in the official documents we hold. That does not make it true or false.${others}\n\nIt is now in our checkers' queue. Please hold off sharing it.`,
      `*BADO HAIJAKAGULIWA.* Hatukupata chochote kuhusu hili katika majibu yaliyochapishwa au hati rasmi tulizonazo. Hiyo haimaanishi ni kweli au si kweli.${others}\n\nLiko kwenye foleni ya wakaguzi wetu. Tafadhali usilisambaze kwa sasa.`),
    buttons: [button.notify(l, claimId), button.human(l)],
  };
}

export const notCheckable = (l: Lang, kind: "opinion" | "prediction"): Reply => ({
  text: kind === "opinion"
    ? pick(l,
        "This looks like an opinion, so there is no fact to check. If someone claimed something specific, send us those words.",
        "Haya yanaonekana kuwa maoni, kwa hivyo hakuna ukweli wa kuangalia. Kama kuna dai mahususi, tutumie maneno hayo.")
    : pick(l,
        "This is a prediction. Nobody can check the future, and we never forecast elections. Send us a claim about something that has happened.",
        "Huu ni utabiri. Hakuna anayeweza kuthibitisha yajayo, na hatutabiri uchaguzi. Tutumie dai kuhusu jambo lililotokea."),
  buttons: [button.human(l)],
});

export const heard = (l: Lang, transcript: string, messageId: string): Reply => ({
  text: pick(l,
    `We heard:\n\n"${transcript}"\n\nIs that right? Machines often mishear mixed Swahili and English. We cannot confirm whose voice it is.`,
    `Tulisikia:\n\n"${transcript}"\n\nNi sahihi? Mashine mara nyingi husikia vibaya Kiswahili kilichochanganywa na Kiingereza. Hatuwezi kuthibitisha sauti ni ya nani.`),
  buttons: [button.yes(l, messageId), button.no(l, messageId)],
});

export const toHuman = (l: Lang, why: "asked" | "asked_web" | "unreadable" | "misheard" | "no_words"): Reply => ({
  text: {
    asked: pick(l, "A person will read this and reply here. If you can, tell us where you saw it.", "Mtu ataisoma na kukujibu hapa. Ukiweza, tuambie uliiona wapi."),
    asked_web: pick(l, "A person will read this. We cannot write back to you on the website, so include everything we need to know.", "Mtu ataisoma. Hatuwezi kukujibu kupitia tovuti, kwa hivyo tuandikie kila kitu tunachohitaji kujua."),
    unreadable: pick(l, "We could not read this automatically, so a person will look at it. If you can, type the claim in one sentence.", "Hatukuweza kusoma hii moja kwa moja, kwa hivyo mtu ataiangalia. Ukiweza, andika dai kwa sentensi moja."),
    misheard: pick(l, "Thanks. A person will listen to it. You can also type the claim.", "Asante. Mtu ataisikiliza. Unaweza pia kuandika dai."),
    no_words: pick(l, "There are no words to check in this picture, so a person will look into where it came from. What does the post say about it?", "Picha hii haina maneno ya kuangalia, kwa hivyo mtu atachunguza ilikotoka. Chapisho linasema nini kuihusu?"),
  }[why],
});

export const deleted = (l: Lang): Reply => ({
  text: pick(l,
    "Done. Your number, your messages and your requests are deleted. Published checks stay, and never contained your details.",
    "Tayari. Namba yako, ujumbe wako na maombi yako yamefutwa. Majibu yaliyochapishwa yanabaki, na hayakuwahi kuwa na taarifa zako."),
});

export const willNotify = (l: Lang, channel: "whatsapp" | "web"): Reply => ({
  text: channel === "web"
    ? pick(l,
        "Noted. Come back to this page in the same browser and say hi. If the check is published, you will get it here.",
        "Tumenakili. Rudi kwenye ukurasa huu kwa kivinjari hiki hiki useme jambo. Jibu likichapishwa, utalipata hapa.")
    : pick(l,
        "We will message you here when a check is published. WhatsApp only lets us write within 24 hours of your last message. If it takes longer, say hi and you will get the result.",
        "Tutakutumia ujumbe hapa jibu likichapishwa. WhatsApp inaturuhusu kuandika ndani ya saa 24 tu tangu ujumbe wako wa mwisho. Ikichukua muda zaidi, tuma jambo na utapata jibu."),
});

export const slowDown = (l: Lang): Reply => ({
  text: pick(l, "You have sent a lot in the last hour. Please try again a little later.", "Umetuma mengi katika saa iliyopita. Tafadhali jaribu tena baadaye kidogo."),
});

export const languageSet = (l: Lang): Reply => ({ text: pick(l, "We will reply in English.", "Tutajibu kwa Kiswahili.") });

export function resultIn(l: Lang, c: LiveCheck, appUrl: string, correction: boolean): Reply {
  const r = checked(l, c, appUrl);
  return { ...r, text: `${correction
    ? pick(l, "We corrected an answer we gave you.", "Tumesahihisha jibu tulilokupa.")
    : pick(l, "You asked us to check this. Here is the result.", "Ulituomba tuangalie hili. Hili hapa jibu.")}\n\n${r.text}` };
}
