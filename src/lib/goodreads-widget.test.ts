import { describe, expect, it } from "vitest";
import type { StoredBook } from "./goodreads";
import { mergeCurrent, mergeRead, parseWidget } from "./goodreads-widget";

const row = (id: string, title: string, stars: string) =>
  `<div class=\\"gr_custom_each_container_1\\"><a title=\\"${title}\\" href=\\"https:\\/\\/www.goodreads.com\\/review\\/show\\/${id}\\"><img alt=\\"${title}\\" src=\\"https:\\/\\/i.gr-assets.com\\/images\\/S\\/c\\/books\\/178l\\/${id}._SX98_.jpg\\" \\/><\\/a>` +
  `<span class=\\" staticStars\\" title=\\"${stars}\\"><\\/span><div class=\\"gr_custom_author_1\\">by <a href=\\"y\\">Ann Author<\\/a><\\/div><\\/div>`;
const js = `var widget_code = '<div class=\\"gr_custom_container_1\\">${row("20", "New Book (Saga, #2)", "it was amazing")}${row("10", "Old Book", "liked it")}<\\/div>';`;

const stored = (id: string, addedAt: string, rating = 5): StoredBook => ({
  id, title: `T${id}`, cleanTitle: `T${id}`, author: "A", rating, averageRating: 4, published: 2000,
  pages: 1, coverUrl: "c", description: "d", readAt: null, addedAt, series: null, seriesNumber: null, shelves: [],
});

describe("goodreads widget", () => {
  const rows = parseWidget(js);

  it("reads id, title, author, rating and the large cover", () => {
    expect(rows.map(({ id, title, author, rating }) => ({ id, title, author, rating }))).toEqual([
      { id: "20", title: "New Book (Saga, #2)", author: "Ann Author", rating: 5 },
      { id: "10", title: "Old Book", author: "Ann Author", rating: 3 },
    ]);
    expect(rows[0]!.coverUrl.endsWith("/20._SY475_.jpg")).toBe(true);
  });

  it("throws on markup it does not know, so a changed widget fails the refresh", () => {
    expect(() => parseWidget('<div class="gr_custom_each_container_1">nope</div>')).toThrow();
  });

  it("throws on a response with no widget container or an unknown rating", () => {
    expect(() => parseWidget("<html>oops</html>")).toThrow("unrecognised widget response");
    expect(() => parseWidget(js.replace("it was amazing", "five stars"))).toThrow("unknown rating");
    expect(() => parseWidget(js.replaceAll("gr_custom_each_container", "x"))).toThrow("no rows");
    expect(parseWidget("<div class=\\\"gr_custom_container_1\\\"><\\/div>")).toEqual([]);
  });

  it("adds new books at the top, keeps saved ones and updates ratings", () => {
    const merged = mergeRead([stored("10", "2026-08-01T00:00:00.000Z", 4)], rows, new Date("2026-11-29T00:00:00Z"));
    expect(merged.map((b) => b.id)).toEqual(["20", "10"]);
    expect(merged[0]).toMatchObject({ cleanTitle: "New Book", series: "Saga", seriesNumber: 2 });
    expect(merged[1]!.rating).toBe(3);
    expect(merged[1]!.description).toBe("d");
  });

  it("never removes a saved book the widget no longer lists", () => {
    expect(mergeRead([stored("99", "2020-01-01T00:00:00.000Z")], rows, new Date()).map((b) => b.id)).toContain("99");
  });

  it("keeps first-seen dates on the currently-reading shelf", () => {
    const cur = mergeCurrent([stored("10", "2026-09-01T00:00:00.000Z")], rows, new Date("2026-11-29T00:00:00Z"));
    expect(cur.map((b) => b.addedAt)).toEqual(["2026-11-29T00:00:00.000Z", "2026-09-01T00:00:00.000Z"]);
  });
});
