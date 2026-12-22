import { describe, expect, it } from "vitest";
import { locate, type Piece } from "@/lib/core/locate";

const A4 = { width: 600, height: 800 };
const line = (str: string, y: number, x = 100): Piece => ({ str, x, y, width: str.length * 5, height: 12 });

describe("locate", () => {
  const page = [line("The Committee approved forty", 700), line("million for the clinic in Kibera.", 686), line("Another matter entirely.", 660)];

  it("draws one box per printed line", () => {
    const boxes = locate(page, "approved forty million for the clinic", A4);
    expect(boxes).toHaveLength(2);
    expect(boxes[0]!.left).toBeGreaterThan(20);
    expect(boxes[1]!.left).toBeCloseTo(16.42, 1);
    expect(boxes[1]!.top).toBeGreaterThan(boxes[0]!.top);
  });

  it("joins pieces on one line, including a raised suffix", () => {
    const pieces = [line("by 31", 700), { ...line("st", 705, 125), height: 8 }, line(" March 2027 at the latest", 700, 135)];
    expect(locate(pieces, "by 31st March 2027", A4)).toHaveLength(1);
  });

  it("ignores curly quotes and spacing, but not different words", () => {
    expect(locate([line("Kenya’s  money", 700)], "Kenya's money", A4)).toHaveLength(1);
    expect(locate(page, "approved fifty million for the clinic", A4)).toEqual([]);
    expect(locate(page, "", A4)).toEqual([]);
  });
});
