import { squash } from "./text";

export interface Passage {
  page: number;
  ord: number;
  speaker: string | null;
  constituency: string | null;
  party: string | null;
  text: string;
}

const TITLE = "(?:Hon|Sen|Dr|Prof|Mr|Mrs|Ms|Eng|Amb|The)";
// "Hon. Nelson Koech (Belgut, UDA):", "Hon. Speaker:", "The Temporary Speaker (Hon. X):"
const SPEAKER = new RegExp(
  `^(${TITLE}\\.?\\s[^:()]{2,60}?)(?:\\s*\\(([^():]{2,80})\\))?\\s*:\\s*(.*)$`
);
const CHAIR = /^(?:Hon\.? |The )?(?:Temporary |Deputy )*(?:Speaker|Chair(?:man|person|lady)?|Clerk|Senate (?:Majority|Minority) Leader)$/i;
const CROWD = /^(?:Several |An? |Some )?(?:Hon\.? |Sen\.? )?(?:Members?|Senators?)$/i;
const RUNNING_HEAD = /^\d{1,2}(?:st|nd|rd|th)?\s+\w+,?\s+\d{4}\b.*\bDebates\b.*$|^\w+\s+\d{1,2},\s+\d{4}\b.*\bDebates\b.*$|^Disclaimer:|electronic version of the (?:Official|Senate) (?:Report|Hansard)|certified version of this (?:Report|Hansard)|obtained from the .{0,20}Hansard Editor/i;
const STAGE = /^\((?:Applause|Laughter|Loud consultations|Hon\. .* (?:spoke|walked)|Question|Several hon).*\)$/i;

/**
 * Splits a sitting into passages: one speaker, one page. Breaking at page
 * boundaries means every passage can be cited to exactly one page.
 */
export function parseHansard(pages: string[]): Passage[] {
  const out: Passage[] = [];
  let who: Pick<Passage, "speaker" | "constituency" | "party"> = { speaker: null, constituency: null, party: null };

  pages.forEach((pageText, index) => {
    let buffer: string[] = [];
    const flush = () => {
      const text = squash(buffer.join(" "));
      buffer = [];
      if (text.length >= 25) out.push({ page: index + 1, ord: out.length, ...who, text });
    };

    for (const line of joinSplitNames(pageText.split("\n").map(squash))) {
      if (!line || RUNNING_HEAD.test(line) || STAGE.test(line)) continue;

      const m = SPEAKER.exec(line);
      if (m) {
        flush();
        who = identify(m[1]!, m[2]);
        // Not a known form of address: keep the words, but claim no speaker.
        buffer.push(who.speaker ? m[3]! : line);
      } else if (isHeading(line)) {
        flush();
        who = { speaker: null, constituency: null, party: null };
      } else {
        buffer.push(line);
        if (buffer.join(" ").length > 900 && /[.!?]$/.test(line)) flush();
      }
    }
    flush();
  });
  return out;
}

function identify(name: string, brackets: string | undefined): Pick<Passage, "speaker" | "constituency" | "party"> {
  const speaker = squash(name);
  if (!brackets) {
    // Members are always introduced with a constituency. Anything else ending
    // in a colon ("Hon. Speaker, I beg to move:") is speech, not a name.
    const known = CHAIR.test(speaker) || CROWD.test(speaker);
    return { speaker: known ? speaker : null, constituency: null, party: null };
  }
  // The chair's brackets hold the person's name, a member's hold constituency and party.
  if (CHAIR.test(speaker) || /^(?:Hon|Sen)\b/.test(brackets)) {
    return { speaker: `${speaker} (${squash(brackets)})`, constituency: null, party: null };
  }
  const parts = brackets.split(",").map(squash).filter(Boolean);
  const party = parts.length > 1 ? parts.at(-1)! : null;
  return { speaker, constituency: (party ? parts.slice(0, -1) : parts).join(", ") || null, party };
}

/** "Hon. Emmanuel Wangwe (Navakholo," + "ODM): Thank you" is one introduction wrapped over two lines. */
function joinSplitNames(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const previous = out.at(-1);
    if (previous && new RegExp(`^${TITLE}\\.?\\s[^:()]{2,60}\\([^():]*$`).test(previous) && /^[^():]*\)\s*:/.test(line)) {
      out[out.length - 1] = `${previous} ${line}`;
    } else {
      out.push(line);
    }
  }
  return out;
}

function isHeading(line: string): boolean {
  const letters = line.replace(/[^A-Za-z]/g, "");
  return letters.length >= 8 && letters === letters.toUpperCase() && !/[.!?]$/.test(line);
}

/** Reports have no speakers; a passage is a paragraph-sized block on one page. */
export function parseReport(pages: string[]): Passage[] {
  const out: Passage[] = [];
  pages.forEach((pageText, index) => {
    let buffer = "";
    const flush = () => {
      const text = squash(buffer);
      buffer = "";
      if (text.length >= 40) {
        out.push({ page: index + 1, ord: out.length, speaker: null, constituency: null, party: null, text });
      }
    };
    for (const line of pageText.split("\n")) {
      buffer += ` ${line}`;
      if (buffer.length > 600 && /[.:;]\s*$/.test(line)) flush();
      if (buffer.length > 1500) flush();
    }
    flush();
  });
  return out;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** "Thursday, 3 December 2026 (P).pdf" → 2026-12-03 */
export function parseSittingDate(s: string): string | null {
  const m = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(20\d{2})/.exec(decode(s));
  const month = MONTHS.indexOf(m?.[2]?.toLowerCase() ?? "");
  const day = Number(m?.[1]);
  if (!m || month < 0 || day < 1 || day > 31) return null;
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** PDF links on a listing page that are Hansard, not order papers or votes. */
export function hansardLinks(html: string, base: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/href="([^"]+\.pdf)"/gi)) {
    const href = m[1]!.replace(/&amp;/g, "&");
    if (/hansard/i.test(decode(href)) && URL.canParse(href, base)) out.add(new URL(href, base).href);
  }
  return [...out];
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
