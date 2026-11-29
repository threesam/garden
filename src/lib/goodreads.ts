import shelf from "./data/shelf.json";

// Goodreads retired its shelf RSS feeds in October 2026, so the shelf is a
// committed file now. `pnpm shelf:refresh` merges the public widget into it.
export interface Book {
  id: string;
  title: string;
  cleanTitle: string;
  author: string;
  rating: number;
  averageRating: number;
  published: number;
  pages: number;
  coverUrl: string;
  description: string;
  readAt: Date | null;
  addedAt: Date;
  series: string | null;
  seriesNumber: number | null;
  shelves: string[];
  /** Real cover dimensions, probed at build time. Undefined if probing failed. */
  coverW?: number;
  coverH?: number;
}

/** A book as saved in shelf.json: dates are ISO strings, probed fields are absent. */
export type StoredBook = Omit<Book, "readAt" | "addedAt" | "coverW" | "coverH"> & {
  readAt: string | null;
  addedAt: string;
};

const hydrate = (b: StoredBook): Book => ({
  ...b,
  readAt: b.readAt ? new Date(b.readAt) : null,
  addedAt: new Date(b.addedAt),
});

export function getBooks(which: "read" | "currently-reading" = "read"): Book[] {
  // A shelf that empties out ships a blank page, so fail the build instead.
  if (shelf.read.length === 0) throw new Error("src/lib/data/shelf.json has no read books");
  const books = which === "read" ? shelf.read : shelf.currentlyReading;
  return (books as StoredBook[]).map(hydrate);
}
