// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { type Chapter, type SortingOption, type Tag } from "@paperback/types";

export const DOMAIN = "https://wtr-lab.com";

export type PageMetadata = {
  page: number;
};

export type TriState = Record<string, "included" | "excluded">;

export type SearchMetadata = {
  genres?: TriState;
  genreMode?: "and" | "or";
  tags?: TriState;
  tagMode?: "and" | "or";
  statuses?: string[];
};

export type FinderQuery = {
  page: number;
  orderBy: string;
  text?: string;
  filters?: SearchMetadata;
};

export type Novel = {
  raw_id: number;
  slug: string;
  chapter_count?: number;
  data: { title: string; image?: string };
};

export type NovelDetails = Novel & {
  status: number;
  rating: number | null;
  genres: number[] | null;
  is_adult?: boolean | null;
  data: { author?: string; description?: string };
};

export type NovelTag = {
  title: string;
  category_id: number;
  category_name: string;
  id: number;
};

export type HomePage = {
  recently: { serie: Novel; chapters: ChapterItem[] }[];
};

export type FinderPage = {
  series: Novel[];
  count: string;
  tags: {
    groups: { id: number; name: string }[];
    ungrouped: { value: number; label: string; category_id: number }[];
  };
};

export type ListPage = {
  list: Novel[];
  count: string | number;
};

export type NovelPage = {
  serie: { serie_data: NovelDetails; names: { title: string }[] };
  tags: NovelTag[] | null;
};

export type ChapterItem = {
  order: number;
  title: string;
  updated_at: string;
  locked?: boolean;
};

export type ReaderResponse = {
  success: boolean;
  code?: number | string;
  error?: string;
  message?: string;
  requireTurnstile?: boolean;
  chapter?: { title: string };
  content_url?: string | null;
};

export type ChapterContent = {
  title?: string;
  body: string[];
  images?: string[];
  glossary_data?: { terms?: [string, string][] };
};

export type ParsedChapter = Omit<Chapter, "sourceManga">;

export type TagGroup = { id: string; title: string; tags: Tag[] };

export const SORTING_OPTIONS: SortingOption[] = [
  { id: "fuzzy", label: "Best Match" },
  { id: "view", label: "Most Viewed" },
  { id: "weekly_rank", label: "Weekly Views" },
  { id: "reader", label: "Most Readers" },
  { id: "weighted", label: "Rating" },
  { id: "update", label: "Latest Update" },
  { id: "date", label: "Newest" },
  { id: "chapter", label: "Most Chapters" },
  { id: "name", label: "Name" },
];

// The index is the number that the site uses
export const STATUSES = ["Ongoing", "Completed", "Hiatus", "Dropped"];

export const GENRES: Tag[] = [
  { id: "1", title: "Action" },
  { id: "2", title: "Adult" },
  { id: "3", title: "Adventure" },
  { id: "4", title: "Comedy" },
  { id: "5", title: "Drama" },
  { id: "6", title: "Ecchi" },
  { id: "7", title: "Erciyuan" },
  { id: "8", title: "Fan Fiction" },
  { id: "9", title: "Fantasy" },
  { id: "10", title: "Game" },
  { id: "11", title: "Gender Bender" },
  { id: "12", title: "Harem" },
  { id: "13", title: "Historical" },
  { id: "14", title: "Horror" },
  { id: "15", title: "Josei" },
  { id: "16", title: "Martial Arts" },
  { id: "17", title: "Mature" },
  { id: "18", title: "Mecha" },
  { id: "19", title: "Military" },
  { id: "20", title: "Mystery" },
  { id: "21", title: "Psychological" },
  { id: "22", title: "Romance" },
  { id: "23", title: "School Life" },
  { id: "24", title: "Sci-Fi" },
  { id: "25", title: "Seinen" },
  { id: "26", title: "Shoujo" },
  { id: "27", title: "Shoujo Ai" },
  { id: "28", title: "Shounen" },
  { id: "29", title: "Shounen Ai" },
  { id: "30", title: "Slice of Life" },
  { id: "31", title: "Smut" },
  { id: "32", title: "Sports" },
  { id: "33", title: "Supernatural" },
  { id: "34", title: "Tragedy" },
  { id: "35", title: "Urban Life" },
  { id: "36", title: "Wuxia" },
  { id: "37", title: "Xianxia" },
  { id: "38", title: "Xuanhuan" },
  { id: "39", title: "Yaoi" },
  { id: "40", title: "Yuri" },
];

export const ADULT_GENRES = [2, 31];
export const MATURE_GENRES = [6, 17];
