import { describe, expect, it } from "vitest";
import { bestMatch, matchScore, sameClaim } from "@/lib/core/match";

const check = {
  claim_text: "The Senate approved KSh 2.3 billion for the Mombasa hospital",
  aliases: ["Seneti imeidhinisha bilioni 2.3 za hospitali ya Mombasa"],
  required_terms: ["senate|seneti", "mombasa", "hospital|hospitali"],
};

describe("matching a message to a published check", () => {
  it.each([
    ["the claim itself", "The Senate approved KSh 2.3 billion for the Mombasa hospital"],
    ["a reworded forward", "BREAKING!! Senate approved 2.3bn for Mombasa hospital 😱 share widely"],
    ["Kiswahili wording", "Seneti imeidhinisha bilioni 2.3 za hospitali ya Mombasa"],
    ["the claim inside a long forward", "Good morning family. The Senate approved 2.3 billion for the Mombasa hospital. Please pray for our country and forward to ten people."],
  ])("accepts %s", (_, text) => expect(bestMatch(text, [check])?.check).toBe(check));

  it.each([
    ["a different figure", "The Senate approved KSh 3.2 billion for the Mombasa hospital"],
    ["the opposite claim", "The Senate has not approved KSh 2.3 billion for the Mombasa hospital"],
    ["a different place", "The Senate approved KSh 2.3 billion for the Kisumu hospital"],
    ["a different body", "The National Assembly approved KSh 2.3 billion for the Mombasa hospital"],
    ["an extra figure", "The Senate approved KSh 2.3 billion for the Mombasa hospital in 2019"],
    ["the same words about something else", "Senate team visits Mombasa hospital"],
  ])("rejects %s", (_, text) => expect(bestMatch(text, [check])).toBeNull());

  it("never matches a check without essential words", () =>
    expect(matchScore(check.claim_text, { ...check, required_terms: [] })).toBe(0));
});

it("groups the same question but not opposite ones", () => {
  expect(sameClaim("Governor resigned on Monday", "The governor has resigned on Monday!")).toBe(true);
  expect(sameClaim("Governor resigned on Monday", "Governor has not resigned on Monday")).toBe(false);
});
