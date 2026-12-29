// The threesam wordmark as a dot grid.
//
// Michroma letterforms resolved onto a 171x24 grid, dilated so the
// stems land 3-4 dots thick, then hand-corrected dot by dot. This is the same
// geometry as static/assets/threesam-wordmark.svg — that file is this data
// flattened to circles for the OG card and any static use.
//
// Split per letter so the wordmark keeps one span per glyph: the snake easter
// egg collapses letters individually, which a single image could not do. `x0`
// is the letter's column in the full grid, so a field sampled in grid space
// stays continuous across the whole word instead of restarting per letter.

export interface WordmarkLetter {
  readonly ch: string;
  /** Column of this letter's left edge within the full `COLS`-wide grid. */
  readonly x0: number;
  /**
   * Empty grid columns between this letter's right edge and the next letter's
   * left edge. Cropping each glyph to its ink box discards the wordmark's own
   * letter-spacing, so it is carried here and re-applied as a trailing margin.
   */
  readonly gap: number;
  /** One string per row, '1' where a dot sits. */
  readonly rows: readonly string[];
}

export const COLS = 171;
export const ROWS = 24;
/** Dot diameter as a fraction of the grid pitch. */
export const FILL = 0.86;

/**
 * Exactly eight letters. Declared as a tuple, not an array, so call sites can
 * index a specific glyph without `noUncheckedIndexedAccess` widening it to
 * `| undefined` — the count is a fact about the word, not a runtime unknown.
 */
export type WordmarkLetters = readonly [
  WordmarkLetter,
  WordmarkLetter,
  WordmarkLetter,
  WordmarkLetter,
  WordmarkLetter,
  WordmarkLetter,
  WordmarkLetter,
  WordmarkLetter,
];

export const LETTERS: WordmarkLetters = [
  { ch: "t", x0: 1, gap: 3, rows: [
      "00000000000000",
      "00000000000000",
      "00000000000000",
      "11110000000000",
      "11110000000000",
      "11110000000000",
      "11111111111110",
      "11111111111110",
      "11111111111110",
      "11110000000000",
      "11110000000000",
      "11110000000000",
      "11110000000000",
      "11110000000000",
      "11110000000000",
      "11110000000000",
      "11110000000000",
      "11110000000111",
      "11110000001111",
      "11111000011111",
      "11111111111111",
      "01111111111110",
      "00111111111100",
      "00000000000000",
    ] },
  { ch: "h", x0: 18, gap: 3, rows: [
      "0000000000000000000",
      "0000000000000000000",
      "1111000000000000000",
      "1111000000000000000",
      "1111000000000000000",
      "1111000000000000000",
      "1111111111111111000",
      "1111111111111111100",
      "1111111111111111110",
      "1111000000000111111",
      "1111000000000011111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "0000000000000000000",
    ] },
  { ch: "r", x0: 40, gap: 2, rows: [
      "00000000000",
      "00000000000",
      "00000000000",
      "00000000000",
      "00000000000",
      "00000000000",
      "00011111111",
      "00111111111",
      "01111111111",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "11110000000",
      "00000000000",
    ] },
  { ch: "e", x0: 53, gap: 2, rows: [
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0001111111111111000",
      "0011111111111111100",
      "0111111111111111110",
      "1111100000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111111111111111111",
      "1111111111111111111",
      "1111111111111111111",
      "1111111111111111110",
      "1111000000000000000",
      "1111000000000000111",
      "1111000000000001111",
      "1111100000000011111",
      "0111111111111111111",
      "0011111111111111110",
      "0001111111111111100",
      "0000000000000000000",
    ] },
  { ch: "e", x0: 74, gap: 2, rows: [
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0001111111111111000",
      "0011111111111111100",
      "0111111111111111110",
      "1111100000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111111111111111111",
      "1111111111111111111",
      "1111111111111111111",
      "1111111111111111110",
      "1111000000000000000",
      "1111000000000000111",
      "1111000000000001111",
      "1111100000000011111",
      "0111111111111111111",
      "0011111111111111110",
      "0001111111111111100",
      "0000000000000000000",
    ] },
  { ch: "s", x0: 95, gap: 2, rows: [
      "00000000000000000000",
      "00000000000000000000",
      "00000000000000000000",
      "00000000000000000000",
      "00000000000000000000",
      "00000000000000000000",
      "00011111111111111000",
      "00111111111111111100",
      "01111111111111111110",
      "11110000000000011110",
      "11110000000000001110",
      "11110000000000000000",
      "11111111111111111000",
      "11111111111111111100",
      "01111111111111111110",
      "00111111111111111111",
      "00000000000000001111",
      "11100000000000001111",
      "11110000000000001111",
      "11111000000000011111",
      "11111111111111111111",
      "01111111111111111110",
      "00111111111111111100",
      "00000000000000000000",
    ] },
  { ch: "a", x0: 117, gap: 2, rows: [
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0000000000000000000",
      "0001111111111111000",
      "0011111111111111100",
      "0111111111111111110",
      "0111100000000001111",
      "0111000000000001111",
      "0000000000000001111",
      "0001111111111111111",
      "0011111111111111111",
      "0111111111111111111",
      "1111111111111111111",
      "1111000000000001111",
      "1111000000000001111",
      "1111000000000001111",
      "1111100000000011111",
      "1111111111111111111",
      "0111111111111111110",
      "0011111111111111100",
      "0000000000000000000",
    ] },
  { ch: "m", x0: 138, gap: 0, rows: [
      "00000000000000000000000000000000",
      "00000000000000000000000000000000",
      "00000000000000000000000000000000",
      "00000000000000000000000000000000",
      "00000000000000000000000000000000",
      "00000000000000000000000000000000",
      "00011111111111000011111111111000",
      "00111111111111100111111111111100",
      "01111111111111111111111111111110",
      "11110000000001111100000000111111",
      "11110000000000111100000000011111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "11110000000000111100000000001111",
      "00000000000000000000000000000000",
    ] },
];

// The grid was rasterised with padding around the word so the dilated stems
// wouldn't clip, which leaves empty rows top and bottom. Rendering the full
// ROWS box would therefore hang invisible space below every glyph and read as
// too much bottom padding. Derived, not hard-coded, so regenerating the data
// can't silently desync these.
const inkRows = LETTERS.flatMap((l) => l.rows.map((row, y) => (row.includes('1') ? y : -1))).filter(
  (y) => y >= 0,
);

/** First grid row containing ink. */
export const INK_TOP = Math.min(...inkRows);
/** Number of grid rows the letterforms actually occupy. */
export const INK_ROWS = Math.max(...inkRows) - INK_TOP + 1;

/** Michroma reports the word's ink height as this fraction of its font-size. */
export const INK_EM = 0.761;
/** One grid cell, in em. */
export const PITCH_EM = INK_EM / INK_ROWS;

/**
 * A letter's full advance in em — its ink columns PLUS the gutter that follows.
 *
 * Two things depend on this. The glyphs are not all one em wide ("m" is 32
 * columns / 1.16em where "r" is 11 / 0.4em), so a box at a flat 1em clips the
 * wide ones. And the gutter rides as a trailing margin on the glyph, so a box
 * sized to the ink alone clips the spacing off instead, leaving the letters
 * touching. The advance covers both.
 */
export function letterAdvanceEm(letter: WordmarkLetter): number {
  return ((letter.rows[0]?.length ?? 0) + letter.gap) * PITCH_EM;
}

/** Grid coordinates of every dot in a letter, as [x, y] pairs. */
export function letterCells(letter: WordmarkLetter): [number, number][] {
  const cells: [number, number][] = [];
  letter.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '1') cells.push([x, y]);
    }
  });
  return cells;
}

/** Each zero-length subpath becomes a dot when stroked with a round cap. */
export function letterDotPath(letter: WordmarkLetter): string {
  return letterCells(letter).map(([x, y]) => `M${x + 0.5} ${y + 0.5}h0`).join('');
}
