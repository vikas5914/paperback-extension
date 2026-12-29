// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { type SortingOption, type Tag } from "@paperback/types";

export const DOMAIN = "https://imhentai.xxx";

export type PageMetadata = {
  page: number;
};

export type SearchMetadata = {
  tags?: string[];
  categories?: string[];
  languages?: string[];
};

export type GalleryQuery = {
  page: number;
  sort: string;
  title?: string;
  filters?: SearchMetadata;
};

export type GalleryCard = {
  mangaId: string;
  title: string;
  imageUrl: string;
  subtitle: string;
};

// Tags that sexualize children. Lists have only the tag IDs, and gallery pages only the names.
export const BLOCKED_TAGS: Record<string, string> = {
  "4": "lolicon",
  "38": "shotacon",
  "138": "low-lolicon",
  "299": "oppai-loli",
  "475": "low-shotacon",
  "17884": "kodomo-doushi",
  "17885": "kodomo-only",
  "17936": "toddlercon",
};

export const BLOCKED_TAG_OPTIONS: Tag[] = Object.entries(BLOCKED_TAGS).map(([id, name]) => ({
  id,
  title: name.replace(/\b\w/g, (letter) => letter.toUpperCase()),
}));

export const ALLOWED_BLOCKED_TAGS_KEY = "allowedBlockedTags";

export function getAllowedBlockedTagIds(): string[] {
  const ids = Application.getState(ALLOWED_BLOCKED_TAGS_KEY);
  return Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === "string" && id in BLOCKED_TAGS)
    : [];
}

export function getActiveBlockedTags(): Record<string, string> {
  const allowed = new Set(getAllowedBlockedTagIds());
  return Object.fromEntries(Object.entries(BLOCKED_TAGS).filter(([id]) => !allowed.has(id)));
}

export const IMAGE_RATE_LIMIT_KEY = "imageRateLimit";
export const DEFAULT_IMAGE_RATE_LIMIT = 3;
export const MAX_IMAGE_RATE_LIMIT = 20;

export const IMAGE_BURST_LIMIT_KEY = "imageBurstLimit";
export const DEFAULT_IMAGE_BURST_LIMIT = 20;
export const MIN_IMAGE_BURST_LIMIT = 5;
export const MAX_IMAGE_BURST_LIMIT = 150;

export function getImageRateLimit(): number {
  const value = Application.getState(IMAGE_RATE_LIMIT_KEY);
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_IMAGE_RATE_LIMIT
    ? value
    : DEFAULT_IMAGE_RATE_LIMIT;
}

export function getImageBurstLimit(): number {
  const value = Application.getState(IMAGE_BURST_LIMIT_KEY);
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_IMAGE_BURST_LIMIT &&
    value <= MAX_IMAGE_BURST_LIMIT
    ? value
    : DEFAULT_IMAGE_BURST_LIMIT;
}

export const SORTING_OPTIONS: SortingOption[] = [
  { id: "pp", label: "Popular" },
  { id: "lt", label: "Latest" },
  { id: "tr", label: "Top Rated" },
  { id: "dl", label: "Most Downloaded" },
];

export const CATEGORIES: Tag[] = [
  { id: "m", title: "Manga" },
  { id: "d", title: "Doujinshi" },
  { id: "w", title: "Western" },
  { id: "i", title: "Image Set" },
  { id: "a", title: "Artist CG" },
  { id: "g", title: "Game CG" },
];

export const LANGUAGES: Tag[] = [
  { id: "en", title: "English" },
  { id: "jp", title: "Japanese" },
  { id: "es", title: "Spanish" },
  { id: "fr", title: "French" },
  { id: "kr", title: "Korean" },
  { id: "de", title: "German" },
  { id: "ru", title: "Russian" },
];

export const LANGUAGE_CODES: Record<string, string> = {
  english: "en",
  japanese: "ja",
  spanish: "es",
  french: "fr",
  korean: "ko",
  german: "de",
  russian: "ru",
  chinese: "zh",
  italian: "it",
  portuguese: "pt",
  thai: "th",
  vietnamese: "vi",
  polish: "pl",
  indonesian: "id",
};

export const IMAGE_EXTENSIONS: Record<string, string> = {
  j: "jpg",
  p: "png",
  b: "bmp",
  g: "gif",
  w: "webp",
};

export const TAGS: Tag[] = [
  "big breasts",
  "comic",
  "dark skin",
  "femdom",
  "full color",
  "furry",
  "futanari",
  "glasses",
  "group",
  "kemonomimi",
  "milf",
  "muscle",
  "netorare",
  "ponytail",
  "stockings",
  "swimsuit",
  "tentacles",
  "uncensored",
  "vanilla",
  "yaoi",
  "yuri",
].map((name) => ({
  id: name.replaceAll(" ", "-"),
  title: name.replace(/\b\w/g, (letter) => letter.toUpperCase()),
}));
