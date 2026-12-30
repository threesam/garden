// Where to find Sam. The one list behind /links, the Person in every page's
// structured data (seo.ts) and llms.txt. Adding, dropping or reordering a link
// is one line here.
import type { PhosphorIcon } from "./phosphor";

export interface SiteLink {
  label: string;
  href: string;
  icon: PhosphorIcon;
}

export const SIXTOM_URL = "https://sixtom.com";
export const PYRE_URL = "https://pyredivers.com";

export const LINKEDIN: SiteLink = {
  label: "LinkedIn",
  href: "https://www.linkedin.com/in/threesam/",
  icon: "linkedin",
};

/** The icon row under the LinkedIn button, left to right. */
export const PROFILES: readonly SiteLink[] = [
  { label: "Instagram", href: "https://www.instagram.com/thr33sam/", icon: "instagram" },
  { label: "TikTok", href: "https://www.tiktok.com/@__threesam", icon: "tiktok" },
  { label: "SoundCloud", href: "https://soundcloud.com/threesam", icon: "soundcloud" },
  { label: "GitHub", href: "https://github.com/threesam", icon: "github" },
  { label: "email", href: "mailto:sam@threesam.com", icon: "envelope-simple" },
];

/** Sam's profiles on other sites, without the mail address. */
export const WEB_PROFILES: readonly SiteLink[] = [LINKEDIN, ...PROFILES].filter((link) =>
  link.href.startsWith("https://"),
);

/** One per stone around the fire, left to right. There are five stones. */
export const PYRE_LINKS: readonly SiteLink[] = [
  {
    label: "Apple Podcasts",
    href: "https://podcasts.apple.com/us/podcast/pyre-divers/id6814542793",
    icon: "apple-podcasts",
  },
  {
    label: "Spotify",
    href: "https://open.spotify.com/show/0x25C9ki9Squ3L7HGFQ6qG",
    icon: "spotify",
  },
  { label: "YouTube", href: "https://www.youtube.com/@pyredivers", icon: "youtube" },
  { label: "Instagram", href: "https://www.instagram.com/pyredivers/", icon: "instagram" },
  { label: "X", href: "https://x.com/pyredivers", icon: "x" },
];
