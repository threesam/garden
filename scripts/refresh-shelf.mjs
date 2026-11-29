// Refresh src/lib/data/shelf.json from the public Goodreads shelf widget.
// Goodreads retired the shelf RSS feeds in October 2026; the widget is the one
// unauthenticated source left. Run: pnpm shelf:refresh
import { readFileSync, writeFileSync } from "node:fs";
import { mergeCurrent, mergeRead, parseWidget } from "../src/lib/goodreads-widget.ts";

const USER = "151736867";
const FILE = new URL("../src/lib/data/shelf.json", import.meta.url);

async function widget(shelf) {
  // Goodreads caches a widget by widget_id, so every request takes a fresh one.
  const url = `https://www.goodreads.com/review/custom_widget/${USER}.threesam?shelf=${shelf}&num_books=100&order=d&sort=date_added&show_title=1&show_author=1&show_cover=1&show_rating=1&widget_id=${Date.now()}${shelf.length}`;
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`widget ${shelf}: HTTP ${res.status}`);
  const js = await res.text();
  if (!js.includes(`shelf=${shelf}`)) throw new Error(`widget ${shelf}: answer is for another shelf`);
  return parseWidget(js);
}

const shelf = JSON.parse(readFileSync(FILE, "utf8"));
const [read, current] = [await widget("read"), await widget("currently-reading")];
if (read.length === 0) throw new Error("widget returned no read books; keeping the saved shelf");
const now = new Date();
const before = shelf.read.length;
shelf.read = mergeRead(shelf.read, read, now);
shelf.currentlyReading = mergeCurrent(shelf.currentlyReading, current, now);
writeFileSync(FILE, JSON.stringify(shelf, null, 1) + "\n");
console.log(`shelf: +${shelf.read.length - before} read, ${shelf.currentlyReading.length} reading`);
