import { describe, expect, it } from "vitest";
import { bestExcerpt, claimKind, contentTerms, guessLanguage, negated, numbers, sentences } from "@/lib/core/text";

describe("numbers", () => {
  it.each([
    ["KSh 2.3 billion", [2.3e9]], ["2,300,000,000", [2.3e9]], ["bilioni 2.3", [2.3e9]], ["2.3bn", [2.3e9]],
    ["In 2027 he got 45%", [45, 2027]], ["no figures", []], ["paid Ksh36,600", [36600]],
  ])("%s", (text, want) => expect(numbers(text)).toEqual(want));
});

describe("negated", () => {
  it.each([
    ["The Bill was not passed", true], ["The Bill was passed", false], ["Rais hajajiuzulu", true],
    ["Mswada haukupitishwa", true], ["Mswada umepitishwa", false], ["Hakuna pesa zilizopotea", true],
    ["He didn't deny it", true], ["Hatua ya pili", false], ["Hatari kubwa", false], ["Hawatalipa kodi", true], ["Hata wewe", false],
  ])("%s → %s", (text, want) => expect(negated(text)).toBe(want));
});

describe("language and kind", () => {
  it("guesses only when there is something to go on", () => {
    expect(guessLanguage("Je, serikali imeongeza kodi ya nyumba?")).toBe("sw");
    expect(guessLanguage("The government has raised the housing levy")).toBe("en");
    expect(guessLanguage("Ruto")).toBeNull();
  });
  it("separates opinions and predictions from facts", () => {
    expect(claimKind("He is the best governor in Kenya")).toBe("opinion");
    expect(claimKind("The senator said he is the best governor")).toBe("fact");
    expect(claimKind("Party X will win the election")).toBe("prediction");
    expect(claimKind("Parliament approved the Finance Bill")).toBe("fact");
  });
});

it("does not split on titles", () =>
  expect(sentences("Hon. Baya spoke. Dr. Oundo replied.")).toEqual(["Hon. Baya spoke.", "Dr. Oundo replied."]));

it("always quotes an exact part of the passage", () => {
  const passage = "Hon. Speaker, I rise to support. The county received KSh 400 million for roads. " + "More words follow here. ".repeat(40);
  const quote = bestExcerpt(passage, contentTerms("county roads 400 million"));
  expect(passage).toContain(quote);
  expect(quote).toContain("400 million for roads");
  expect(quote.length).toBeLessThanOrEqual(320);
});
