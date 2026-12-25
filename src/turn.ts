import { compose, type Measure, type Passage, type Spread } from './page';
import { type Mark, onward, type Parts, type Spot } from './places';

/*
 * Turns the leaves of a book. How much stands on two pages is only known once they are set:
 * the next ones begin with the first character that found no room, and the ones before are
 * looked for until they end where these begin. Nothing is left out, and nothing comes twice.
 */

const before = (a: Spot, b: Spot) => a.part < b.part || (a.part === b.part && a.at < b.at);

/** Where the pages after these begin, or null if these are the last. */
export function after(p: Passage, { end = p.stop }: Pick<Spread, 'end'>): Spot | null {
  return end ? spotOf(p, end) : null;
}
/** Marks may have been put in front of a line that is cut; they are not in the book. */
function spotOf({ from, spots }: Passage, { line, at }: Mark): Spot {
  const spot = { part: spots[line].part, at: spots[line].at + at };
  return before(spot, from) ? from : spot;
}

/** Whether these are the first pages of a book. */
export const isFirst = ({ from }: Passage) => !from.part && !from.at;

/** Where to begin, to come to the end of two pages just before these; the beginning of the book if less than that is left. */
function backward(p: Passage, parts: Parts, measure: Measure, scale: number): Spot {
  const set = (from: Spot) => {
    const place = { ...p, stop: undefined, ...onward(p, parts, from, p.from) };
    return { place, spread: compose(place, measure, scale) };
  };
  for (let far = p.lang === 'en' ? 4000 : 1500; ; far *= 2) {
    // From a line that is certainly further back, page after page up to here: every line of them might be the first.
    let { part, at } = p.from;
    at -= far;
    if (at < 0 && part) at += parts[--part]!.length;
    at = at > 0 ? parts[part]!.lastIndexOf('\n', at - 1) + 1 : 0;
    const starts: Spot[] = [];
    for (let from: Spot | null = { part, at }; from && before(from, p.from);) {
      const { place, spread } = set(from);
      for (const s of spread.starts) starts.push(spotOf(place, s));
      from = after(place, spread);
    }
    // The first of those from which everything up to here finds room.
    let [no, yes] = [-1, starts.length - 1];
    while (yes - no > 1) {
      const middle = (no + yes) >> 1;
      if (set(starts[middle]).spread.end) no = middle;
      else yes = middle;
    }
    if (yes || !(part || at)) return yes ? starts[yes] : { part: 0, at: 0 };
  }
}

/** The pages after these (1) or before them (-1), or null where there are none. */
export function turn(by: 1 | -1, p: Passage, parts: Parts, measure: Measure, scale: number): Passage | null {
  const known = by > 0 ? p.next : p.prev;
  if (known) return known;
  const { id, lang, book, author } = p;
  const lay = (from: Spot, page: number, until?: Spot): Passage => ({ id, lang, book, author, ...onward(p, parts, from, until), page, scale });
  if (by > 0) {
    const from = after(p, compose(p, measure, scale));
    if (!from) return null;
    const next = lay(from, p.page + 2);
    next.prev = p;
    return (p.next = next);
  }
  if (isFirst(p)) return null;
  const from = backward(p, parts, measure, scale);
  // The first pages of a book are always full: what stands on them may go on past here, and is then divided anew.
  if (!from.part && !from.at) return lay(from, 2);
  // Should the numbers run out before the text does, the rest have none, as at the front of a printed book.
  const prev = lay(from, p.page === 4 ? 0 : p.page - 2, p.from);
  prev.next = p;
  return (p.prev = prev);
}

/** How much more pages a book has in type of another size. */
const more = (scale: number) => Math.max(1, scale * scale * 0.88);

/** Pages divided in type of one size are not those of another. Only the number a reader has seen stays. */
export function fit(p: Passage, scale: number): void {
  if (p.scale === scale || !p.spots.length) return;
  if (p.scale === undefined) p.page = 2 * Math.round((p.page / 2 - 1) * more(scale)) + 2;
  delete p.prev;
  delete p.next;
  delete p.stop;
  p.scale = scale;
}
