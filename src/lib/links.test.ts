import { describe, expect, it } from "vitest";
import { GET } from "../routes/llms.txt/+server";
import { LINKEDIN, PROFILES, PYRE_LINKS, WEB_PROFILES } from "./links";
import { buildGraph } from "./seo";

const all = [LINKEDIN, ...PROFILES, ...PYRE_LINKS];

describe("links", () => {
  it("lists every address once, plain, with no tracking tags", () => {
    const hrefs = all.map((link) => link.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) expect(href).toMatch(/^(https:\/\/|mailto:)[^?#]+$/);
  });

  it("carries over everything Sam's Linktree had", () => {
    const labels = [LINKEDIN, ...PROFILES].map((link) => link.label);
    expect(labels).toEqual(["LinkedIn", "Instagram", "TikTok", "SoundCloud", "GitHub", "email"]);
  });

  it("keeps the mail address out of the profile addresses", () => {
    expect(WEB_PROFILES).toContain(LINKEDIN);
    expect(WEB_PROFILES.map((link) => link.label)).not.toContain("email");
  });
});

describe("the one source", () => {
  it("feeds the Person every page describes", () => {
    const graph = JSON.stringify(buildGraph());
    for (const { href } of WEB_PROFILES) expect(graph).toContain(href);
  });

  it("feeds llms.txt", async () => {
    const text = await GET().text();
    for (const { label, href } of WEB_PROFILES) expect(text).toContain(`- ${label}: ${href}`);
  });
});
