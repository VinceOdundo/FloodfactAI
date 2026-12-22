export const VERDICTS = ["true", "misleading", "false", "altered", "out_of_context", "unproven"] as const;
export type Verdict = (typeof VERDICTS)[number];

export const VERDICT: Record<Verdict, { en: string; sw: string; meaning: string; rating: number | null }> = {
  true: { en: "True", sw: "Kweli", meaning: "The record supports the claim.", rating: 5 },
  misleading: { en: "Misleading", sw: "Inapotosha", meaning: "Contains facts, but leaves people with a wrong idea.", rating: 3 },
  false: { en: "False", sw: "Si kweli", meaning: "The record contradicts the claim.", rating: 1 },
  altered: { en: "Altered", sw: "Imebadilishwa", meaning: "The picture, audio, video or document was changed.", rating: 1 },
  out_of_context: { en: "Old or out of context", sw: "Ya zamani au nje ya muktadha", meaning: "Real, but from another time, place or event.", rating: 2 },
  unproven: { en: "Unproven", sw: "Haijathibitishwa", meaning: "There is not enough evidence either way.", rating: null },
};

export interface EvidenceItem {
  documentId: string | null;
  page: number | null;
  quote: string;
  speaker: string | null;
  url: string;
  title: string;
  isPrimary: boolean;
  sha256: string | null;
}

export interface LiveCheck {
  id: number;
  check_id: string;
  revision: number;
  slug: string;
  claim_text: string;
  aliases: string[];
  required_terms: string[];
  verdict: Verdict;
  summary_en: string;
  summary_sw: string;
  body: string;
  subject_party: string | null;
  evidence: EvidenceItem[];
  correction_note: string | null;
  published_at: Date;
  first_published_at: Date;
}

export const BLOCKER: Record<string, string> = {
  not_found: "This check no longer exists",
  verdict: "Choose a verdict",
  summary_en: "Write the English summary",
  summary_sw: "Write the Kiswahili summary",
  required_terms: "Add at least one essential word, so it only matches the right claim",
  primary_evidence: "Attach a verified quote from an official document",
  changes_requested: "An editor asked for changes",
  two_approvals: "Two editors, not the author, must approve this version",
  senior_approval: "High impact: a senior editor must approve",
  correction_note: "Say what changed and why",
};

/** A link that opens the PDF at the cited page. */
export const pageLink = (url: string, page: number | null) => (page && /\.pdf$/i.test(url) ? `${url}#page=${page}` : url);
