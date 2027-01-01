// SPDX-FileCopyrightText: 2027 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { type Chapter, type SortingOption } from "@paperback/types";

export const DOMAIN = "https://wetriedtls.com";
export const API_URL = "https://api.wetriedtls.com";

export const LANGUAGE_KEY = "language";
export const COMIC_QUALITY_KEY = "comicQuality";

export type LanguageCode = "en" | "vi";
export type ComicQuality = "standard" | "saver";
export type SeriesTypeFilter = "All" | "Novel" | "Comic";
export type StatusFilter = "All" | "Ongoing" | "Completed" | "Hiatus" | "Dropped";

export function getLanguage(): LanguageCode {
  return Application.getState(LANGUAGE_KEY) === "vi" ? "vi" : "en";
}

export function getComicQuality(): ComicQuality {
  return Application.getState(COMIC_QUALITY_KEY) === "saver" ? "saver" : "standard";
}

export type PageMetadata = {
  page: number;
};

export type TriState = Record<string, "included" | "excluded">;

export type SearchMetadata = {
  seriesType?: SeriesTypeFilter;
  status?: StatusFilter;
  genres?: TriState;
  tagMatch?: "all" | "any";
  originalOnly?: boolean;
};

export type CatalogQuery = {
  page: number;
  perPage?: number;
  orderBy: string;
  queryString?: string;
  seriesType?: SeriesTypeFilter;
  status?: StatusFilter;
  genres?: TriState;
  tagMatch?: "all" | "any";
  originalOnly?: boolean;
  language?: LanguageCode;
};

export type ScrambleSpec = {
  cols: number;
  rows: number;
  seed: number;
};

export type ApiTag = {
  id: number;
  name: string;
  meta?: {
    series_count?: string | number;
  };
};

export type ApiChapterSummary = {
  id: number;
  chapter_name: string;
  chapter_slug: string;
  created_at: string;
  index: string;
  is_paid?: boolean;
};

export type ApiSeries = {
  id: number;
  title: string;
  series_slug: string;
  thumbnail?: string | null;
  description?: string | null;
  series_type?: string | null;
  status?: string | null;
  rating?: number | null;
  language?: string | null;
  free_chapters?: ApiChapterSummary[];
  meta?: {
    chapters_count?: string | number;
  };
};

export type ApiSeriesDetail = ApiSeries & {
  alternative_names?: string | null;
  author?: string | null;
  authors?: { id: number; name: string }[];
  reading_format?: string | null;
  tags?: ApiTag[];
};

export type ApiPaginationMeta = {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
};

export type ApiQueryResponse = {
  meta: ApiPaginationMeta;
  data: ApiSeries[];
};

export type ApiChapterItem = {
  id: number;
  chapter_slug: string;
  chapter_name: string;
  chapter_title?: string | null;
  index: string;
  price: number;
  public: boolean;
  chapter_type?: string | null;
  created_at: string;
};

export type ApiChaptersResponse = {
  meta: ApiPaginationMeta;
  data: ApiChapterItem[];
};

export type ApiComicPage = {
  id: number;
  src: string;
  lite?: string | null;
  k?: string | null;
};

export type ApiChapterResponse = {
  paywall?: boolean;
  page_key?: string | null;
  pages?: ApiComicPage[];
  chapter?: {
    chapter_slug: string;
    chapter_name: string;
    chapter_title?: string | null;
    chapter_type?: string | null;
    chapter_content?: string | null;
    chapter_data?: {
      files?: { url?: string }[];
      images?: string[];
    } | null;
  };
};

export type ParsedChapter = Omit<Chapter, "sourceManga">;

export const LANGUAGES = [
  { id: "en", title: "English" },
  { id: "vi", title: "Vietnamese" },
];

export const COMIC_QUALITIES = [
  { id: "standard", title: "Standard" },
  { id: "saver", title: "Data Saver" },
];

export const SERIES_TYPES = [
  { id: "All", title: "All" },
  { id: "Novel", title: "Novels" },
  { id: "Comic", title: "Comics" },
];

export const STATUSES = [
  { id: "All", title: "All" },
  { id: "Ongoing", title: "Ongoing" },
  { id: "Completed", title: "Completed" },
  { id: "Hiatus", title: "Hiatus" },
  { id: "Dropped", title: "Dropped" },
];

export const SORTING_OPTIONS: SortingOption[] = [
  { id: "total_views", label: "Most Viewed" },
  { id: "latest", label: "Recently Updated" },
  { id: "created_at", label: "Recently Added" },
  { id: "rating", label: "Highest Rated" },
  { id: "chapters_desc", label: "Most Chapters" },
  { id: "chapters_asc", label: "Fewest Chapters" },
  { id: "title", label: "Alphabetical" },
];

export const ADULT_TAGS = new Set(["adult", "smut"]);
export const MATURE_TAGS = new Set(["mature", "ecchi"]);
