// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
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
} from "@paperback/types";

import { SearchForm, SettingsForm } from "./forms";
import {
  GENRES,
  SORTING_OPTIONS,
  type PageMetadata,
  type SearchMetadata,
  type TitleCard,
  type TitleQuery,
} from "./models";
import {
  cookieStorage,
  fetchManga,
  fetchPage,
  fetchTitles,
  mainInterceptor,
  rateLimiter,
} from "./network";
import {
  parseChapterDetails,
  parseChapters,
  parseMangaInfo,
  parseTitleCards,
  parseTrending,
} from "./parsers";
import type pbconfig from "./pbconfig";

export class KiryuuExtension implements ExtensionImpl<typeof pbconfig> {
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
    for (const cookie of cookies) {
      if (/^_{0,2}cf/.test(cookie.name)) cookieStorage.setCookie(cookie);
    }
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return [
      {
        id: "trending",
        title: "Trending This Week",
        type: DiscoverSectionType.prominentCarousel,
      },
      { id: "latest", title: "Latest Updates", type: DiscoverSectionType.chapterUpdates },
      { id: "project", title: "Project Updates", type: DiscoverSectionType.chapterUpdates },
      { id: "popular", title: "Most Popular", type: DiscoverSectionType.simpleCarousel },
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
        return {
          items: parseTrending(await fetchPage()).map((card) => ({
            type: "prominentCarouselItem",
            ...card,
          })),
        };
      case "latest":
        return this.getChapterUpdates({ page, orderby: "updated" });
      case "project":
        return this.getChapterUpdates({ page, orderby: "updated", projectOnly: true });
      case "popular": {
        const { items, metadata: next } = await this.getTitles({ page, orderby: "popular" });

        return {
          items: items.map((item) => ({ type: "simpleCarouselItem", ...toListItem(item) })),
          metadata: next,
        };
      }
      case "genres":
        return {
          items: GENRES.map((genre) => ({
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
    return new SearchForm(query.metadata);
  }

  async getSearchResults(
    query: SearchQuery<SearchMetadata>,
    metadata: PageMetadata | undefined,
    sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    const { items, metadata: next } = await this.getTitles({
      page: metadata?.page ?? 1,
      orderby: sortingOption?.id ?? "popular",
      title: query.title.trim(),
      filters: query.metadata,
    });

    return { items: items.map(toListItem), metadata: next };
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    return { mangaId, mangaInfo: parseMangaInfo(await fetchManga(mangaId)) };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const body = await fetchPage("manga", sourceManga.mangaId);

    return parseChapters(body).map((chapter) => ({ ...chapter, sourceManga }));
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const { mangaId } = chapter.sourceManga;
    const body = await fetchPage("manga", mangaId, chapter.chapterId);

    return parseChapterDetails(body, mangaId, chapter.chapterId);
  }

  private async getTitles(query: TitleQuery): Promise<PagedResults<TitleCard>> {
    const { cards, hasNextPage } = parseTitleCards(await fetchTitles(query), query.page);

    return { items: cards, metadata: hasNextPage ? { page: query.page + 1 } : undefined };
  }

  private async getChapterUpdates(query: TitleQuery): Promise<PagedResults<DiscoverSectionItem>> {
    const { items, metadata } = await this.getTitles(query);

    return {
      items: items.flatMap(({ mangaId, title, imageUrl, latestChapter }) =>
        latestChapter
          ? [
              {
                type: "chapterUpdatesCarouselItem" as const,
                mangaId,
                title,
                imageUrl,
                chapterId: latestChapter.chapterId,
                subtitle: latestChapter.title,
                publishDate: latestChapter.publishDate,
              },
            ]
          : [],
      ),
      metadata,
    };
  }
}

function toListItem({ mangaId, title, imageUrl, latestChapter }: TitleCard) {
  return { mangaId, title, imageUrl, subtitle: latestChapter?.title };
}

export const Kiryuu = new KiryuuExtension();
