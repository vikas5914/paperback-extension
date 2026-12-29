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
  SORTING_OPTIONS,
  TAGS,
  type GalleryQuery,
  type PageMetadata,
  type SearchMetadata,
} from "./models";
import {
  cookieStorage,
  fetchGalleries,
  fetchGallery,
  imageRateLimiter,
  mainInterceptor,
  rateLimiter,
} from "./network";
import { parseChapter, parseChapterDetails, parseGalleryCards, parseMangaInfo } from "./parsers";
import type pbconfig from "./pbconfig";

const MAX_PAGES_PER_LOAD = 4;

export class IMHentaiExtension implements ExtensionImpl<typeof pbconfig> {
  async initialise(): Promise<void> {
    rateLimiter.registerInterceptor();
    imageRateLimiter.registerInterceptor();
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
      { id: "pp", title: "Popular", type: DiscoverSectionType.simpleCarousel },
      { id: "lt", title: "Latest", type: DiscoverSectionType.simpleCarousel },
      { id: "tr", title: "Top Rated", type: DiscoverSectionType.simpleCarousel },
      { id: "tags", title: "Tags", type: DiscoverSectionType.genres },
    ];
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    if (section.id === "tags") {
      return {
        items: TAGS.map((tag) => ({
          type: "genresCarouselItem",
          name: tag.title,
          searchQuery: { title: "", metadata: { tags: [tag.id] } },
        })),
      };
    }

    const { items, metadata: next } = await this.getGalleries({
      page: metadata?.page ?? 1,
      sort: section.id,
    });

    return {
      items: items.map((item) => ({ type: "simpleCarouselItem", ...item })),
      metadata: next,
    };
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
    return this.getGalleries({
      page: metadata?.page ?? 1,
      sort: sortingOption?.id ?? "pp",
      title: query.title.trim(),
      filters: query.metadata,
    });
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    return { mangaId, mangaInfo: parseMangaInfo(await fetchGallery(mangaId), mangaId) };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    return [{ ...parseChapter(await fetchGallery(sourceManga.mangaId)), sourceManga }];
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const { mangaId } = chapter.sourceManga;

    return parseChapterDetails(await fetchGallery(mangaId), mangaId, chapter.chapterId);
  }

  // A page can be empty after the blocked galleries are removed, so continue to the next one
  private async getGalleries(query: GalleryQuery) {
    let { page } = query;
    let result = parseGalleryCards(await fetchGalleries(query));

    while (
      result.cards.length === 0 &&
      result.hasNextPage &&
      page < query.page + MAX_PAGES_PER_LOAD - 1
    ) {
      page += 1;
      result = parseGalleryCards(await fetchGalleries({ ...query, page }));
    }

    // A search that finds only blocked galleries must stop
    const hasMore = result.cards.length > 0 && result.hasNextPage;

    return { items: result.cards, metadata: hasMore ? { page: page + 1 } : undefined };
  }
}

export const IMHentai = new IMHentaiExtension();
