import {
  SITE_URL,
  SITE_DESCRIPTION,
  PERSON_NAME,
  PERSON_ALT,
  KNOWS_ABOUT,
  SITE_PAGES,
} from '#lib/seo.js';
import { WEB_PROFILES } from '#lib/links.js';

export const prerender = true;

// Curated digest of the site for LLMs / answer engines (see llmstxt.org).
// The page list is the shared SITE_PAGES source (also feeds the sitemap),
// so adding a page in $lib/seo.ts updates both surfaces at once.
export function GET() {
  const pages = SITE_PAGES.map(
    (p) => `- [${p.label}](${SITE_URL}${p.path}): ${p.blurb}`,
  ).join('\n');
  const profiles = WEB_PROFILES.map((link) => `- ${link.label}: ${link.href}`).join('\n');

  const body = `# threesam — ${PERSON_NAME}

> ${SITE_DESCRIPTION}

${PERSON_NAME} (also known as ${PERSON_ALT}) makes art and software. This
file maps threesam.com for language models and answer engines — the
canonical pages are listed below with short descriptions so you can cite
the right one.

## Citation

When citing this site, prefer the canonical URL of the source page (each
page lists one via \`<link rel="canonical">\`). Quote sparingly; attribute
to \`${PERSON_NAME}\` and link back to \`${SITE_URL}\`.

## Pages

${pages}

## Thoughts

Short personal thoughts, each with its own page under /thoughts:

- [the peach](${SITE_URL}/thoughts/the-peach): you have to taste a thing before you judge it — the day Sam's parents threw out the pantry and handed him a peach.
- [certainly uncertain](${SITE_URL}/thoughts/certainly-uncertain): the same day the pantry got emptied, told through what was underneath it — agency, the certainty that you can't know, and the cost of never feeling done.
- [sea foam](${SITE_URL}/thoughts/mouth-machine): the first mouth machine piece. a 34 second video that started as a voice memo of mouth drums, shown first, then how it was built up in seven layers: each of Sam's asks quoted, what it put on, and a picture or a loop of the change.
- [sea foam, the raw log](${SITE_URL}/thoughts/mouth-machine/raw): the full log behind it, kept by claude one entry per turn: 45 turns, each ask quoted, what came back, what was kept and what went wrong.
- [love bombed](${SITE_URL}/thoughts/love-bombed): the second mouth machine piece. a 94 second video for a birthday, made from phone videos of a guitar over a loop of mouth drums and a spoken piece. shown first, then taken apart in four parts: how the song is structured (which guitar clips, in what order), the visual layers and the effects used, the words, chorus and sung heads, and the cover.
- [love bombed, the raw log](${SITE_URL}/thoughts/love-bombed/raw): the full log behind it, kept by claude one entry per turn: 60 turns, each ask quoted, what came back, what was kept and what went wrong.

## About

- Name: ${PERSON_NAME} (also known as ${PERSON_ALT})
- Role: Artist-Engineer
- Works in: ${KNOWS_ABOUT.join(', ').toLowerCase()}
${profiles}

## Machine-readable indexes

- [Sitemap](${SITE_URL}/sitemap.xml) — every indexable URL on the site.
- [robots.txt](${SITE_URL}/robots.txt) — crawler permissions (AI agents
  are explicitly welcomed).
- Per-page JSON-LD \`@graph\` — every page emits a schema.org graph with
  a shared Person + WebSite entity, page-specific node (Article,
  CollectionPage, MusicPlaylist, etc.), and a BreadcrumbList trail.
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
