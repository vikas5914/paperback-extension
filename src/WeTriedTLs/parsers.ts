// SPDX-FileCopyrightText: 2027 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  ContentRating,
  type ChapterDetails,
  type DiscoverSectionItem,
  type MangaInfo,
  type Tag,
} from "@paperback/types";
import * as cheerio from "cheerio";

import {
  ADULT_TAGS,
  DOMAIN,
  MATURE_TAGS,
  type ApiChapterItem,
  type ApiChapterResponse,
  type ApiSeries,
  type ApiSeriesDetail,
  type ApiTag,
  type ComicQuality,
  type ParsedChapter,
} from "./models";
import { attachScramble, readPageToken } from "./utils/descramble";

function parseDate(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? undefined : date;
}

function htmlToText(html: string): string {
  return cheerio
    .load(html.replace(/<br\s*\/?>\n?|<\/p>/gi, "\n"))
    .text()
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeId(value: string): string {
  return value.trim().replace(/^\/+/, "");
}

function parseChapterNumber(index: string, name: string): number {
  const fromIndex = Number.parseFloat(index);
  if (Number.isFinite(fromIndex)) return fromIndex;

  const fromName = name.match(/(\d+(?:\.\d+)?)/)?.[1];
  return fromName ? Number.parseFloat(fromName) : 0;
}

function parseChapterTitle(chapter: ApiChapterItem, chapNum: number): string | undefined {
  const subtitle = chapter.chapter_title?.trim();
  if (subtitle) return subtitle;

  const stripped = chapter.chapter_name
    .trim()
    .replace(new RegExp(`^Chapter\\s+${chapNum}(?!\\d)[\\s:.-]*`, "i"), "")
    .trim();

  return stripped || undefined;
}

export function parseSeriesCard(series: ApiSeries) {
  const parts: string[] = [];
  if (series.series_type === "Comic" || series.series_type === "Novel") {
    parts.push(series.series_type);
  }
  const chaptersCount = Number(series.meta?.chapters_count ?? 0);
  if (chaptersCount > 0) parts.push(`${chaptersCount} ch.`);

  return {
    mangaId: normalizeId(series.series_slug),
    title: series.title.trim(),
    imageUrl: series.thumbnail ?? "",
    subtitle: parts.length > 0 ? parts.join(" · ") : undefined,
  };
}

export function parseLatestUpdate(series: ApiSeries): DiscoverSectionItem | undefined {
  const chapter = series.free_chapters?.[0];
  if (!chapter) return undefined;

  const mangaId = normalizeId(series.series_slug);
  const chapterId = normalizeId(chapter.chapter_slug);
  if (!mangaId || !chapterId) return undefined;

  const prefix = series.series_type === "Comic" ? "Comic · " : "";

  return {
    type: "chapterUpdatesCarouselItem",
    mangaId,
    title: series.title.trim(),
    imageUrl: series.thumbnail ?? "",
    chapterId,
    subtitle: `${prefix}${chapter.chapter_name.trim()}`,
    publishDate: parseDate(chapter.created_at),
  };
}

export function parseTags(tags: ApiTag[]): Tag[] {
  return tags
    .filter((tag) => Number(tag.meta?.series_count ?? 1) > 0)
    .sort((a, b) => Number(b.meta?.series_count ?? 0) - Number(a.meta?.series_count ?? 0))
    .map((tag) => ({ id: String(tag.id), title: tag.name.trim() }));
}

function parseContentRating(tags: ApiTag[]): ContentRating {
  const names = tags.map((tag) => tag.name.trim().toLowerCase());
  if (names.some((name) => ADULT_TAGS.has(name))) return ContentRating.ADULT;
  if (names.some((name) => MATURE_TAGS.has(name))) return ContentRating.MATURE;

  return ContentRating.EVERYONE;
}

export function parseMangaInfo(series: ApiSeriesDetail): MangaInfo {
  const title = series.title.trim();
  const tags = series.tags ?? [];
  const author =
    series.author?.trim() ||
    series.authors
      ?.map((item) => item.name.trim())
      .filter((name) => name !== "")
      .join(", ") ||
    undefined;
  const secondaryTitles = [
    ...new Set(
      (series.alternative_names ?? "")
        .split(/\s*\|\s*|\r?\n/)
        .map((name) => name.trim())
        .filter((name) => name !== "" && name !== title),
    ),
  ];
  const sharePath =
    series.language === "vi" ? `/vi/series/${series.series_slug}` : `/series/${series.series_slug}`;

  return {
    primaryTitle: title,
    secondaryTitles,
    thumbnailUrl: series.thumbnail ?? "",
    synopsis: htmlToText(series.description ?? ""),
    contentRating: parseContentRating(tags),
    contentType: series.series_type === "Novel" ? "novel" : "comic",
    isWebtoon: series.series_type === "Comic" && series.reading_format === "strip",
    author,
    status: series.status?.trim() || undefined,
    rating: series.rating && series.rating > 0 ? series.rating / 5 : undefined,
    tagGroups:
      tags.length > 0
        ? [
            {
              id: "genres",
              title: "Genres",
              tags: tags.map((tag) => ({ id: String(tag.id), title: tag.name.trim() })),
            },
          ]
        : [],
    shareUrl: `${DOMAIN}${sharePath}`,
  };
}

export function parseChapters(chapters: ApiChapterItem[], langCode: string): ParsedChapter[] {
  return chapters
    .filter((chapter) => chapter.price === 0 && chapter.public)
    .map((chapter) => {
      const chapNum = parseChapterNumber(chapter.index, chapter.chapter_name);

      return {
        chapterId: normalizeId(chapter.chapter_slug),
        langCode,
        chapNum,
        title: parseChapterTitle(chapter, chapNum),
        publishDate: parseDate(chapter.created_at),
      };
    });
}

function parseNovelHtml(content: string): string {
  // oxlint-disable-next-line no-control-regex -- XML does not permit these characters
  const cleaned = content.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
  const $ = cheerio.load(cleaned, undefined, false);
  $("script, style, iframe").remove();
  $("img[src^='/']").each((_, element) => {
    const src = $(element).attr("src");
    if (src) $(element).attr("src", `${DOMAIN}${src}`);
  });

  // The reader parses the chapter as XHTML, so named entities and void elements need XML form
  const xml = { xmlMode: false, selfClosingTags: true, emptyAttrs: true };
  const body = cheerio.load($.html(), { xml }, false).html().trim();
  if (body === "") throw new Error("We Tried TLs returned an empty chapter");

  return `<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>${body}</body></html>`;
}

function parseComicPages(response: ApiChapterResponse, quality: ComicQuality): string[] {
  if (response.pages && response.pages.length > 0) {
    const pageKey = response.page_key ?? "";

    return response.pages
      .map((page, index) => {
        const src = (quality === "saver" && page.lite ? page.lite : page.src).trim();
        if (src === "") return "";

        return attachScramble(src, readPageToken(page.k, pageKey, index));
      })
      .filter((url) => url !== "");
  }

  const legacy = response.chapter?.chapter_data;
  const fromFiles = (legacy?.files ?? [])
    .map((file) => file.url?.trim() ?? "")
    .filter((url) => url !== "");
  if (fromFiles.length > 0) return fromFiles;

  return (legacy?.images ?? []).map((url) => url.trim()).filter((url) => url !== "");
}

export function parseChapterDetails(
  response: ApiChapterResponse,
  mangaId: string,
  chapterId: string,
  quality: ComicQuality,
): ChapterDetails {
  if (response.paywall) {
    throw new Error("This chapter is paid. Unlock it on the We Tried TLs website.");
  }

  const chapter = response.chapter;
  if (!chapter) throw new Error("We Tried TLs returned no chapter data");

  if (chapter.chapter_type === "Novel" || typeof chapter.chapter_content === "string") {
    const content = chapter.chapter_content ?? "";
    if (content.trim() === "") throw new Error("We Tried TLs returned an empty chapter");

    return { id: chapterId, mangaId, type: "html", html: parseNovelHtml(content) };
  }

  const pages = parseComicPages(response, quality);
  if (pages.length === 0) throw new Error("We Tried TLs has no pages for this chapter");

  return { id: chapterId, mangaId, pages };
}
