/** Text on a page with its place, in PDF points from the bottom left. */
export interface Piece { str: string; x: number; y: number; width: number; height: number }
/** A highlighted line, in per cent of the page from the top left. */
export interface Box { left: number; top: number; width: number; height: number }

const plain = (s: string) => s.normalize("NFKD").replace(/[\p{M}\s…]/gu, "").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').toLowerCase();

/** Finds a quote on its page and returns one box per printed line. Empty when the exact words are not all there. */
export function locate(pieces: Piece[], quote: string, page: { width: number; height: number }): Box[] {
  const want = plain(quote);
  if (want.length < 8) return [];
  let all = "";
  const at: Array<{ piece: number; from: number; of: number }> = [];
  pieces.forEach((p, piece) => {
    const s = plain(p.str);
    for (let i = 0; i < s.length; i++) at.push({ piece, from: i, of: s.length });
    all += s;
  });
  const start = all.indexOf(want);
  if (start < 0) return [];

  const lines: Array<{ left: number; right: number; y: number; height: number }> = [];
  for (let i = start; i < start + want.length; ) {
    const { piece, from, of } = at[i]!;
    const take = Math.min(of - from, start + want.length - i);
    const p = pieces[piece]!;
    // Letters differ in width, so a start inside a piece is an estimate. A little slack keeps its first letter covered.
    const left = p.x + (p.width * from) / of - (from ? 4 : 0);
    const right = p.x + (p.width * (from + take)) / of;
    // Superscripts such as "31st" sit a little higher but belong to the same line.
    const line = lines.at(-1);
    if (line && Math.abs(line.y - p.y) < line.height * 0.6) {
      line.left = Math.min(line.left, left);
      line.right = Math.max(line.right, right);
      line.height = Math.max(line.height, p.height);
      line.y = Math.min(line.y, p.y);
    } else lines.push({ left, right, y: p.y, height: p.height });
    i += take;
  }
  const pct = (n: number, of: number) => Math.round((n / of) * 10_000) / 100;
  return lines.map((l) => ({
    left: pct(l.left - 1.5, page.width),
    top: pct(page.height - l.y - l.height * 0.92, page.height),
    width: pct(l.right - l.left + 3, page.width),
    height: pct(l.height * 1.2, page.height),
  }));
}
