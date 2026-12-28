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
  type FinderQuery,
  type HomePage,
  type ListPage,
  type NovelPage,
  type PageMetadata,
  type SearchMetadata,
  type TagGroup,
} from "./models";
import {
  cookieStorage,
  fetchChapterContent,
  fetchChapters,
  fetchFinder,
  fetchPage,
  mainInterceptor,
  rateLimiter,
  saveCookies,
} from "./network";
import {
  parseChapterDetails,
  parseChapters,
  parseChapterTitle,
  parseDate,
  parseMangaInfo,
  parseNovel,
  parseTagGroups,
} from "./parsers";
import type pbconfig from "./pbconfig";

const FINDER_PAGE_SIZE = 10;

export class WTRLabExtension implements ExtensionImpl<typeof pbconfig> {
  private tagGroups: TagGroup[] | undefined;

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
      { id: "weekly", title: "Popular This Week", type: DiscoverSectionType.simpleCarousel },
      { id: "new", title: "New Novels", type: DiscoverSectionType.simpleCarousel },
      { id: "genres", title: "Genres", type: DiscoverSectionType.genres },
    ];
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    const page = metadata?.page ?? 1;

    switch (section.id) {
      case "trending": {
        const { items, metadata: next } = await this.getList("/trending", page, 12);

        return {
          items: items.map((item) => ({ type: "prominentCarouselItem", ...item })),
          metadata: next,
        };
      }
      case "latest":
        return this.getLatestUpdates();
      case "weekly": {
        const { items, metadata: next } = await this.getList("/ranking/weekly", page, 10);

        return {
          items: items.map((item) => ({ type: "simpleCarouselItem", ...item })),
          metadata: next,
        };
      }
      case "new": {
        const { items, metadata: next } = await this.getNovels({ page, orderBy: "date" });

        return {
          items: items.map((item) => ({ type: "simpleCarouselItem", ...item })),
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
    this.tagGroups ??= parseTagGroups((await fetchFinder({ page: 1, orderBy: "date" })).tags);

    return new SearchForm(query.metadata, this.tagGroups);
  }

  async getSearchResults(
    query: SearchQuery<SearchMetadata>,
    metadata: PageMetadata | undefined,
    sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    return this.getNovels({
      page: metadata?.page ?? 1,
      orderBy: sortingOption?.id ?? "fuzzy",
      text: query.title.trim(),
      filters: query.metadata,
    });
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    // The site redirects any slug to the correct one
    return {
      mangaId,
      mangaInfo: parseMangaInfo(await fetchPage<NovelPage>(`/novel/${mangaId}/-`)),
    };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const chapters = await fetchChapters(sourceManga.mangaId);

    return parseChapters(chapters).map((chapter) => ({ ...chapter, sourceManga }));
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const { mangaId } = chapter.sourceManga;
    const content = await fetchChapterContent(mangaId, chapter.chapterId);

    return parseChapterDetails(content, mangaId, chapter.chapterId);
  }

  private async getNovels(query: FinderQuery) {
    const { series, count } = await fetchFinder(query);

    return {
      items: series.map(parseNovel),
      metadata:
        query.page * FINDER_PAGE_SIZE < Number(count) ? { page: query.page + 1 } : undefined,
    };
  }

  private async getList(path: string, page: number, pageSize: number) {
    const { list, count } = await fetchPage<ListPage>(path, { page: String(page) });

    return {
      items: list.map(parseNovel),
      metadata: page * pageSize < Number(count) ? { page: page + 1 } : undefined,
    };
  }

  private async getLatestUpdates(): Promise<PagedResults<DiscoverSectionItem>> {
    const { recently } = await fetchPage<HomePage>();

    return {
      items: recently.flatMap(({ serie, chapters }) => {
        const chapter = chapters.find((item) => !item.locked);
        if (!chapter) return [];

        const { mangaId, title, imageUrl } = parseNovel(serie);
        const name = parseChapterTitle(chapter);

        return [
          {
            type: "chapterUpdatesCarouselItem" as const,
            mangaId,
            title,
            imageUrl,
            chapterId: String(chapter.order),
            subtitle: `Ch. ${chapter.order}${name && ` - ${name}`}`,
            publishDate: parseDate(chapter.updated_at),
          },
        ];
      }),
    };
  }
}

export const WTRLab = new WTRLabExtension();
