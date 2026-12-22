import { describe, expect, it } from "vitest";
import { settle, type Draft, type ReadingSource } from "@/lib/core/reading";
import * as say from "@/lib/core/replies";

const text = "The Committee approved KSh 40 million for the Kibera clinic on Tuesday, 4th March 2025.";
const source = (over: Partial<ReadingSource> = {}): ReadingSource => ({
  id: "S1", title: "National Assembly Hansard", url: "https://parliament.go.ke/a.pdf", page: 7, documentId: null, speaker: "Hon. Example",
  date: "2025-03-04", proves: "What was said", official: true, text, full: text.replace(/ /g, "\n"), ...over,
});
const claim = "The Committee gave 40 million to Kibera clinic";
const both = (en: string, sw = en) => ({ en, sw });
const draft = (over: Partial<Draft> = {}): Draft => ({
  kind: "fact", accuses: false, finding: "supported",
  answer: both("The Committee approved KSh 40 million.", "Kamati iliidhinisha KSh milioni 40."),
  context: both("It was in March 2025.", "Ilikuwa Machi 2025."), missing: both(""),
  quotes: [{ source: "S1", quote: "The Committee approved KSh 40 million for the Kibera clinic" }], ...over,
});
const problems = (d: Partial<Draft>, sources = [source()], c = claim) => settle(c, draft(d), sources).problems;

describe("an AI answer is refused when", () => {
  it("nothing is wrong: it passes, with the page kept", () => {
    const { reading, problems } = settle(claim, draft(), [source()]);
    expect(problems).toEqual([]);
    expect(reading.evidence).toMatchObject([{ page: 7, speaker: "Hon. Example" }]);
  });
  it("a quote is altered by one word", () => {
    const { reading, problems } = settle(claim, draft({ quotes: [{ source: "S1", quote: "The Committee rejected KSh 40 million for the Kibera clinic" }] }), [source()]);
    expect(problems.join()).toContain("not word for word");
    expect(reading.evidence).toEqual([]);
  });
  it("a quote names a source that was never read", () => expect(problems({ quotes: [{ source: "S9", quote: text }] }).join()).toContain("no source S9"));
  it("it takes a side without a quote", () => expect(problems({ quotes: [] })).toHaveLength(1));
  it("it takes a side on an unofficial source alone", () => expect(problems({}, [source({ official: false })])).toHaveLength(1));
  it("a figure is in no source, in either language", () => {
    expect(problems({ context: both("That is 12% of the budget.", "Ni sehemu ya bajeti.") }).join()).toContain("12");
    expect(problems({ answer: both("The Committee approved KSh 40 million.", "Kamati iliidhinisha KSh milioni 400.") }).join()).toContain("400000000");
  });
  it("it rules on an opinion or a prediction", () => {
    expect(problems({ kind: "opinion" })).toHaveLength(1);
    expect(problems({ kind: "prediction", finding: "contradicted" })).toHaveLength(1);
    expect(problems({ kind: "prediction", finding: "unsettled" })).toEqual([]);
  });
  it("it backs an accusation without a court ruling, whoever is accused", () => {
    expect(problems({ accuses: true }).join()).toContain("no court ruling");
    expect(problems({ accuses: true }, [source({ url: "https://new.kenyalaw.org/judgment/1" })])).toEqual([]);
    expect(problems({ accuses: true }, [source({ url: "https://notkenyalaw.org/judgment/1" })])).toHaveLength(1);
  });
  it("one language is missing", () => expect(problems({ answer: both("The Committee approved KSh 40 million.", "") })).toHaveLength(1));
});

it("every reply says AI wrote it, keeps the context, and never looks like a published verdict", () => {
  for (const finding of ["supported", "contradicted", "partly", "unsettled"] as const) {
    const { reading } = settle(claim, draft({ finding }), [source()]);
    for (const l of ["en", "sw"] as const) {
      const out = say.reading(l, claim, reading, "id").text;
      expect(out).toContain("_AI ");
      expect(out).toContain(reading.context[l]);
      expect(out).toContain("https://parliament.go.ke/a.pdf#page=7");
      expect(out).not.toMatch(/\*(TRUE|FALSE|KWELI|SI KWELI)\*/);
      expect(out.length).toBeLessThan(4096);
    }
  }
});
