// SPDX-FileCopyrightText: 2027 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  DiscoverSectionType,
  type AdvancedSearchForm,
  type Chapter,
  type ChapterDetails,
  type Cookie,
  type DiscoverSection,
  type DiscoverSectionItem,
  type ExtensionImpl,
  type Form,
  type PagedResults,
  type Request,
  type SearchQuery,
  type SearchResultItem,
  type SortingOption,
  type SourceManga,
  type Tag,
} from "@paperback/types";

import { SearchForm, SettingsForm } from "./forms";
import {
  getComicQuality,
  getLanguage,
  SORTING_OPTIONS,
  type CatalogQuery,
  type PageMetadata,
  type SearchMetadata,
} from "./models";
import {
  cookieStorage,
  fetchChapter,
  fetchChapters,
  fetchQuery,
  fetchSeries,
  fetchTags,
  fetchTrending,
  mainInterceptor,
  rateLimiter,
  saveCookies,
} from "./network";
import {
  parseChapterDetails,
  parseChapters,
  parseLatestUpdate,
  parseMangaInfo,
  parseSeriesCard,
  parseTags,
} from "./parsers";
import type pbconfig from "./pbconfig";

export class WeTriedTLsExtension implements ExtensionImpl<typeof pbconfig> {
  private genres: Tag[] | undefined;

  async initialise(): Promise<void> {
    rateLimiter.registerInterceptor();
    cookieStorage.registerInterceptor();
    mainInterceptor.registerInterceptor();
  }

  async getSettingsForm(): Promise<Form> {
    return new SettingsForm();
  }

  async cloudflareBypassCompleted(
    _request: Request,
    cookies: Cookie[],
    _localStorage: Record<string, string>,
  ): Promise<void> {
    saveCookies(cookies);
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return [
      { id: "trending", title: "Trending", type: DiscoverSectionType.prominentCarousel },
      { id: "latest", title: "Latest Updates", type: DiscoverSectionType.chapterUpdates },
      { id: "comics", title: "Comics", type: DiscoverSectionType.simpleCarousel },
      { id: "novels", title: "Popular Novels", type: DiscoverSectionType.simpleCarousel },
      { id: "new", title: "New Series", type: DiscoverSectionType.simpleCarousel },
      { id: "completed", title: "Completed", type: DiscoverSectionType.simpleCarousel },
      { id: "genres", title: "Genres", type: DiscoverSectionType.genres },
    ];
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    const page = metadata?.page ?? 1;

    switch (section.id) {
      case "trending":
        return this.getTrending();
      case "latest":
        return this.getLatestUpdates(page);
      case "comics":
        return this.getSimpleSection({ page, orderBy: "latest", seriesType: "Comic" });
      case "novels":
        return this.getSimpleSection({ page, orderBy: "total_views", seriesType: "Novel" });
      case "new":
        return this.getSimpleSection({ page, orderBy: "created_at" });
      case "completed":
        return this.getSimpleSection({ page, orderBy: "total_views", status: "Completed" });
      case "genres":
        return {
          items: (await this.getGenres()).map((genre) => ({
            type: "genresCarouselItem",
            name: genre.title,
            searchQuery: { title: "", metadata: { genres: { [genre.id]: "included" } } },
          })),
        };
      default:
        throw new Error(`Unknown Discover section ${section.id}`);
    }
  }

  async getSortingOptions(): Promise<SortingOption[]> {
    return SORTING_OPTIONS;
  }

  async getAdvancedSearchForm(query: SearchQuery<SearchMetadata>): Promise<AdvancedSearchForm> {
    const genres = [...(await this.getGenres())].sort((a, b) => a.title.localeCompare(b.title));

    return new SearchForm(query.metadata, genres);
  }

  async getSearchResults(
    query: SearchQuery<SearchMetadata>,
    metadata: PageMetadata | undefined,
    sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    const page = metadata?.page ?? 1;
    const response = await fetchQuery({
      page,
      orderBy: sortingOption?.id ?? "total_views",
      queryString: query.title.trim(),
      seriesType: query.metadata?.seriesType,
      status: query.metadata?.status,
      genres: query.metadata?.genres,
      tagMatch: query.metadata?.tagMatch,
      originalOnly: query.metadata?.originalOnly,
    });

    return {
      items: response.data.map(parseSeriesCard),
      metadata:
        response.meta.current_page < response.meta.last_page ? { page: page + 1 } : undefined,
    };
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    return {
      mangaId,
      mangaInfo: parseMangaInfo(await fetchSeries(mangaId)),
    };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const langCode = sourceManga.mangaInfo.shareUrl?.includes("/vi/series/") ? "vi" : getLanguage();
    const chapters = await fetchChapters(sourceManga.mangaId);

    return parseChapters(chapters, langCode).map((chapter) => ({ ...chapter, sourceManga }));
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const { mangaId } = chapter.sourceManga;
    const response = await fetchChapter(mangaId, chapter.chapterId);

    return parseChapterDetails(response, mangaId, chapter.chapterId, getComicQuality());
  }

  private async getGenres(): Promise<Tag[]> {
    this.genres ??= parseTags(await fetchTags());

    return this.genres;
  }

  private async getTrending(): Promise<PagedResults<DiscoverSectionItem>> {
    const language = getLanguage();
    const series =
      language === "en"
        ? await fetchTrending()
        : (await fetchQuery({ page: 1, perPage: 10, orderBy: "total_views", language })).data;

    return {
      items: series.map((item) => ({ type: "prominentCarouselItem", ...parseSeriesCard(item) })),
    };
  }

  private async getLatestUpdates(page: number): Promise<PagedResults<DiscoverSectionItem>> {
    const response = await fetchQuery({ page, orderBy: "latest" });

    return {
      items: response.data.flatMap((series) => {
        const item = parseLatestUpdate(series);
        return item ? [item] : [];
      }),
      metadata:
        response.meta.current_page < response.meta.last_page ? { page: page + 1 } : undefined,
    };
  }

  private async getSimpleSection(query: CatalogQuery): Promise<PagedResults<DiscoverSectionItem>> {
    const response = await fetchQuery(query);

    return {
      items: response.data.map((series) => ({
        type: "simpleCarouselItem",
        ...parseSeriesCard(series),
      })),
      metadata:
        response.meta.current_page < response.meta.last_page ? { page: query.page + 1 } : undefined,
    };
  }
}

export const WeTriedTLs = new WeTriedTLsExtension();
