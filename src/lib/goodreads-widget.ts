import type { StoredBook } from "./goodreads";

// The public shelf widget is the one unauthenticated Goodreads source left. It
// lists a shelf's 100 newest books with title, author, cover and rating, and no
// dates, so it only ever adds books and updates ratings; it never removes any.

export interface WidgetRow {
  id: string;
  title: string;
  author: string;
  rating: number;
  coverUrl: string;
}

const STARS: Record<string, number> = {
  "did not like it": 1,
  "it was ok": 2,
  "liked it": 3,
  "really liked it": 4,
  "it was amazing": 5,
};

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** Rows of a widget response, which is a JS file wrapping an HTML string. */
export function parseWidget(js: string): WidgetRow[] {
  const html = js.replace(/\\"/g, '"').replace(/\\\//g, "/").replace(/\\n/g, "\n");
  // An empty shelf still has the container; a changed widget does not.
  if (!html.includes("gr_custom_container")) throw new Error("unrecognised widget response");
  const rows = html.split('<div class="gr_custom_each_container').slice(1);
  // Book links but no rows means the row markup changed, not that the shelf is empty.
  if (!rows.length && html.includes("/review/show/")) throw new Error("widget has books but no rows");
  return rows.map((row) => {
      const title = /<a title="([^"]+)"/.exec(row)?.[1];
      const cover = /<img alt="[^"]*"[^>]* src="([^"]*\/books\/\d+l\/(\d+)\.[^"]+)"/.exec(row);
      const author = /gr_custom_author[^>]*>([\s\S]*?)<\/div>/.exec(row)?.[1];
      const stars = /staticStars[^>]*title="([^"]*)"/.exec(row)?.[1] ?? "";
      if (stars && !(stars in STARS)) throw new Error(`unknown rating text: ${stars}`);
      if (!title || !cover?.[1] || !cover[2] || !author) throw new Error("unrecognised widget row");
      return {
        id: cover[2],
        title: decode(title),
        author: decode(author).replace(/^by /, ""),
        rating: STARS[stars] ?? 0, // no stars = unrated
        // The widget serves a 98px cover; the page wants the large one.
        coverUrl: cover[1].replace(/_S[XY]\d+_/, "_SY475_"),
      };
    });
}

function parseSeries(title: string) {
  const m = /^(.+?)\s*\(([^()]+?),?\s*#([\d.]+)\)\s*$/.exec(title);
  return m
    ? { cleanTitle: m[1]!.trim(), series: m[2]!.trim(), seriesNumber: parseFloat(m[3]!) }
    : { cleanTitle: title, series: null, seriesNumber: null };
}

/**
 * Add the widget's new books and refresh ratings. A new book is dated one
 * second after the next-older book already saved, so the widget's order holds.
 */
export function mergeRead(saved: StoredBook[], rows: WidgetRow[], now: Date): StoredBook[] {
  const byId = new Map(saved.map((b) => [b.id, b]));
  const added: StoredBook[] = [];
  let anchor = now.getTime();
  for (const row of [...rows].reverse()) {
    const have = byId.get(row.id);
    if (have) {
      anchor = new Date(have.addedAt).getTime();
      have.rating = row.rating;
      continue;
    }
    anchor += 1000;
    added.push({
      id: row.id,
      title: row.title,
      ...parseSeries(row.title),
      author: row.author,
      rating: row.rating,
      averageRating: 0,
      published: 0,
      pages: 0,
      coverUrl: row.coverUrl,
      description: "",
      readAt: null,
      addedAt: new Date(anchor).toISOString(),
      shelves: [],
    });
  }
  return [...added, ...saved].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

/** The widget is the whole currently-reading list; keep first-seen dates. */
export function mergeCurrent(saved: StoredBook[], rows: WidgetRow[], now: Date): StoredBook[] {
  const seen = new Map(saved.map((b) => [b.id, b.addedAt]));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    ...parseSeries(row.title),
    author: row.author,
    rating: row.rating,
    averageRating: 0,
    published: 0,
    pages: 0,
    coverUrl: row.coverUrl,
    description: "",
    readAt: null,
    addedAt: seen.get(row.id) ?? now.toISOString(),
    shelves: [],
  }));
}
