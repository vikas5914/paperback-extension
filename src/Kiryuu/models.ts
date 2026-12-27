// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { type Chapter, type SortingOption, type Tag } from "@paperback/types";

export const DEFAULT_DOMAIN = "https://v8.kiryuu.to";

export type PageMetadata = {
  page: number;
};

export type SearchMetadata = {
  genres?: Record<string, "included" | "excluded">;
  genreMode?: "AND" | "OR";
  types?: string[];
  statuses?: string[];
};

export type TitleQuery = {
  page: number;
  orderby: string;
  title?: string;
  projectOnly?: boolean;
  filters?: SearchMetadata;
};

export type TitleCard = {
  mangaId: string;
  title: string;
  imageUrl: string;
  latestChapter?: {
    chapterId: string;
    title: string;
    publishDate: Date | undefined;
  };
};

export type ParsedChapter = Omit<Chapter, "sourceManga">;

export type MangaResponse = {
  link: string;
  title: { rendered: string };
  content: { rendered: string };
  metadata: {
    meta: {
      alternative_title?: string;
      released?: string;
      score?: string;
      thumbnail?: string;
    };
    tax: { taxonomy: string; name: string; slug: string }[];
  };
};

export const SORTING_OPTIONS: SortingOption[] = [
  { id: "popular", label: "Popular" },
  { id: "updated", label: "Latest Update" },
  { id: "rating", label: "Rating" },
  { id: "bookmarked", label: "Most Bookmarked" },
  { id: "title", label: "Title" },
];

export const TYPES: Tag[] = [
  { id: "manga", title: "Manga" },
  { id: "manhwa", title: "Manhwa" },
  { id: "manhua", title: "Manhua" },
  { id: "comic", title: "Comic" },
  { id: "mangatoon", title: "Mangatoon" },
  { id: "novel", title: "Novel" },
];

export const STATUSES: Tag[] = [
  { id: "ongoing", title: "Ongoing" },
  { id: "completed", title: "Completed" },
  { id: "on-hiatus", title: "On Hiatus" },
  { id: "cancelled", title: "Cancelled" },
];

// The site has about 150 genres, many of them typos or used once
export const GENRES: Tag[] = [
  { id: "action", title: "Action" },
  { id: "adaptation", title: "Adaptation" },
  { id: "adult", title: "Adult" },
  { id: "adventure", title: "Adventure" },
  { id: "comedy", title: "Comedy" },
  { id: "cooking", title: "Cooking" },
  { id: "demons", title: "Demons" },
  { id: "drama", title: "Drama" },
  { id: "ecchi", title: "Ecchi" },
  { id: "fantasy", title: "Fantasy" },
  { id: "game", title: "Game" },
  { id: "gender-bender", title: "Gender Bender" },
  { id: "gore", title: "Gore" },
  { id: "harem", title: "Harem" },
  { id: "historical", title: "Historical" },
  { id: "horror", title: "Horror" },
  { id: "isekai", title: "Isekai" },
  { id: "josei", title: "Josei" },
  { id: "magic", title: "Magic" },
  { id: "martial-arts", title: "Martial Arts" },
  { id: "mature", title: "Mature" },
  { id: "mecha", title: "Mecha" },
  { id: "military", title: "Military" },
  { id: "music", title: "Music" },
  { id: "mystery", title: "Mystery" },
  { id: "one-shot", title: "One Shot" },
  { id: "psychological", title: "Psychological" },
  { id: "reincarnation", title: "Reincarnation" },
  { id: "romance", title: "Romance" },
  { id: "school-life", title: "School Life" },
  { id: "sci-fi", title: "Sci-Fi" },
  { id: "seinen", title: "Seinen" },
  { id: "shoujo", title: "Shoujo" },
  { id: "shoujo-ai", title: "Shoujo Ai" },
  { id: "shounen", title: "Shounen" },
  { id: "shounen-ai", title: "Shounen Ai" },
  { id: "slice-of-life", title: "Slice of Life" },
  { id: "smut", title: "Smut" },
  { id: "sports", title: "Sports" },
  { id: "supernatural", title: "Supernatural" },
  { id: "thriller", title: "Thriller" },
  { id: "tragedy", title: "Tragedy" },
  { id: "yaoi", title: "Yaoi" },
  { id: "yuri", title: "Yuri" },
];

export const ADULT_GENRES = ["adult", "smut", "loli", "lolicon", "shotacon"];
export const MATURE_GENRES = ["mature", "ecchi", "gore", "sexual-violence"];
