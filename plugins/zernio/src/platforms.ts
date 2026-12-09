/**
 * Channels Zernio can publish to, from https://docs.zernio.com/platforms (checked 2026-10-13).
 * `key` is the `{platform}` segment of GET /v1/connect/{platform} and the `platform` value on posts.
 * Order is the order shown in the CMS: Google Business Profile first for local SEO.
 */
export type ZernioConnectKind = "oauth" | "credentials" | "unavailable";

export type ZernioPlatformInfo = {
  key: string;
  label: string;
  connect: ZernioConnectKind;
  /** What the channel can publish. */
  formats: string;
  note?: string;
};

export const ZERNIO_PLATFORMS: readonly ZernioPlatformInfo[] = [
  {
    key: "googlebusiness",
    label: "Google Business Profile",
    connect: "oauth",
    formats: "Updates, photos, events, offers, call-to-action buttons",
    note: "After Google sign-in Zernio asks which business location to connect.",
  },
  { key: "instagram", label: "Instagram", connect: "oauth", formats: "Feed, Stories, Reels, carousels" },
  {
    key: "linkedin",
    label: "LinkedIn (company page or personal profile)",
    connect: "oauth",
    formats: "Text, images, video, documents",
    note: "After LinkedIn sign-in Zernio asks whether to post as you or as a company page you administer. Connect twice to get both.",
  },
  { key: "facebook", label: "Facebook Page", connect: "oauth", formats: "Text, images, video, Reels", note: "Zernio asks which Page to connect." },
  { key: "youtube", label: "YouTube", connect: "oauth", formats: "Videos, Shorts (video required)" },
  { key: "twitter", label: "X (Twitter)", connect: "oauth", formats: "Text, images, video, threads" },
  { key: "tiktok", label: "TikTok", connect: "oauth", formats: "Videos, photo carousels (media required)" },
  { key: "pinterest", label: "Pinterest", connect: "oauth", formats: "Image and video pins", note: "Zernio asks which board to use." },
  { key: "threads", label: "Threads", connect: "oauth", formats: "Text, images, video" },
  { key: "reddit", label: "Reddit", connect: "oauth", formats: "Text, link, image, video posts to a subreddit" },
  { key: "discord", label: "Discord", connect: "oauth", formats: "Channel messages, embeds, polls" },
  { key: "slack", label: "Slack", connect: "oauth", formats: "Channel messages" },
  { key: "whatsapp", label: "WhatsApp Business", connect: "oauth", formats: "Template messages and broadcasts", note: "Meta signup flow; not a public feed." },
  { key: "bluesky", label: "Bluesky", connect: "credentials", formats: "Text, images, video", note: "Connects with an app password. Add it in the Zernio dashboard, then press Refresh." },
  { key: "telegram", label: "Telegram", connect: "credentials", formats: "Text, photos, video, albums", note: "Connects with a bot token. Add it in the Zernio dashboard, then press Refresh." },
  { key: "snapchat", label: "Snapchat", connect: "unavailable", formats: "Stories, Spotlight", note: "Closed beta at Zernio; new connections are refused for now." },
] as const;

const BY_KEY = new Map(ZERNIO_PLATFORMS.map((p) => [p.key, p]));

export function zernioPlatform(key: string): ZernioPlatformInfo | undefined {
  return BY_KEY.get(key.toLowerCase());
}

export function isOAuthConnectPlatform(key: string): boolean {
  return zernioPlatform(key)?.connect === "oauth";
}

export function zernioPlatformLabel(key: string): string {
  return zernioPlatform(key)?.label ?? key;
}

/** Channels that cannot publish without an image or video. */
export const MEDIA_REQUIRED_PLATFORMS = new Set(["instagram", "tiktok", "youtube", "pinterest", "snapchat"]);
