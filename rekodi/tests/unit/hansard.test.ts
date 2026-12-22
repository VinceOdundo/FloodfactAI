import { describe, expect, it } from "vitest";
import { hansardLinks, parseHansard, parseSittingDate } from "@/lib/core/hansard";

// Layout copied from the National Assembly Hansard; the speeches are invented.
const page = `24th February 2026 National Assembly Debates 5
Disclaimer: The electronic version of the Official Hansard Report is for information
purposes only. A certified copy of this Report can be obtained from the Hansard Editor.
Hon. Speaker: Next Order. Proceed, Member for the constituency.
Hon. Asha Example (Test North, ABC): Thank you, Hon. Speaker. The road in my constituency
was finished last year. I say this:
Hon. Speaker, I beg to move:
THAT, this House adopts the report on the matter of the roads.
(Applause)
The Temporary Speaker (Hon. Ben Sample): What is it, Hon. Member? Take your seat.
Hon. Carol Placeholder (Test County,
XYZ): I support the Motion and thank the Committee.
NOTICES OF MOTIONS
There was an entry here that belongs to nobody in particular.`;

describe("parseHansard", () => {
  const p = parseHansard(["", page]);
  const by = (name: string) => p.filter((x) => x.speaker?.includes(name));

  it("records speaker, constituency, party and page", () =>
    expect(by("Asha")[0]).toMatchObject({ speaker: "Hon. Asha Example", constituency: "Test North", party: "ABC", page: 2 }));
  it("names the person in the chair", () => expect(by("Ben Sample")[0]?.speaker).toBe("The Temporary Speaker (Hon. Ben Sample)"));
  it("joins an introduction split over two lines", () => expect(by("Carol")[0]).toMatchObject({ party: "XYZ", constituency: "Test County" }));
  it("does not mistake speech for a speaker", () => {
    expect(p.some((x) => x.speaker?.includes("beg to move"))).toBe(false);
    expect(p.find((x) => x.text.includes("I beg to move"))?.speaker).toBeNull();
  });
  it("drops page furniture and stage notes", () => expect(p.map((x) => x.text).join()).not.toMatch(/Disclaimer|Debates|Applause/));
  it("does not credit text under a new heading to the last speaker", () =>
    expect(p.find((x) => x.text.includes("nobody in particular"))?.speaker).toBeNull());
});

it("reads sitting dates from file names", () => {
  expect(parseSittingDate("Hansard%20Report%20-%20Thursday%2C%203%20December%202026%20%28P%29.pdf")).toBe("2026-12-03");
  expect(parseSittingDate("no date.pdf")).toBeNull();
  expect(parseSittingDate("100% 3 December 2026")).toBe("2026-12-03");
});

it("picks only Hansard PDFs", () =>
  expect(hansardLinks('<a href="/f/Hansard%201.pdf"></a><a href="/f/Order.pdf"></a><a href="/f/Hansard%201.pdf">', "https://parliament.go.ke/x")).toEqual([
    "https://parliament.go.ke/f/Hansard%201.pdf",
  ]));
