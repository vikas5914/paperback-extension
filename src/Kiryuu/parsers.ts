// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { ContentRating, type ChapterDetails, type MangaInfo } from "@paperback/types";
import * as cheerio from "cheerio";

import {
  ADULT_GENRES,
  MATURE_GENRES,
  type MangaResponse,
  type ParsedChapter,
  type TitleCard,
} from "./models";

const WEBTOON_TYPES = ["manhwa", "manhua", "mangatoon"];

function parseMangaId(href: string | undefined): string | undefined {
  return href?.match(/\/manga\/([^/?#]+)/)?.[1];
}

function parseChapterId(href: string | undefined): string | undefined {
  return href?.match(/\/manga\/[^/]+\/([^/?#]+)/)?.[1];
}

function parseDate(value: string | undefined): Date | undefined {
  const date = new Date(value ?? "");

  return Number.isNaN(date.getTime()) ? undefined : date;
}

function htmlToText(html: string): string {
  return cheerio
    .load(html.replace(/<br\s*\/?>\n?|<\/p>/g, "\n"))
    .text()
    .trim();
}

export function parseTitleCards(
  body: string,
  page: number,
): { cards: TitleCard[]; hasNextPage: boolean } {
  const $ = cheerio.load(body);

  const cards = $('a[color="primary"]')
    .toArray()
    .map((element): TitleCard => {
      const card = $(element).parent().parent();
      const mangaId = parseMangaId($(element).attr("href"));
      const title = card.find("h1").first().text().trim();
      if (!mangaId || !title) throw new Error("Kiryuu listed a title without an ID or name");

      const chapter = card.find("a:has(time)").first();
      const chapterId = parseChapterId(chapter.attr("href"));

      return {
        mangaId,
        title,
        imageUrl: $("img", element).attr("src") ?? "",
        latestChapter: chapterId
          ? {
              chapterId,
              title: chapter.find("p").first().text().trim(),
              publishDate: parseDate(chapter.find("time").attr("datetime")),
            }
          : undefined,
      };
    });
  if (cards.length === 0 && !body.includes("No results found")) {
    throw new Error("Kiryuu returned an unknown title list");
  }

  return { cards, hasNextPage: $(`button[onclick*="'page', '${page + 1}'"]`).length > 0 };
}

export function parseTrending(body: string): TitleCard[] {
  const $ = cheerio.load(body);

  const cards = $('ul[data-trending-chart="weekly"] > li > a')
    .toArray()
    .map((element) => {
      const mangaId = parseMangaId($(element).attr("href"));
      const title = $("h3", element).text().trim();
      if (!mangaId || !title) throw new Error("Kiryuu listed a title without an ID or name");

      return { mangaId, title, imageUrl: $("img", element).attr("src") ?? "" };
    });
  if (cards.length === 0) throw new Error("Kiryuu has no trending list on the homepage");

  return cards;
}

export function parseMangaInfo(manga: MangaResponse): MangaInfo {
  const { meta, tax } = manga.metadata;
  const terms = (taxonomy: string) => tax.filter((term) => term.taxonomy === taxonomy);
  const names = (taxonomy: string) =>
    terms(taxonomy)
      .map((term) => htmlToText(term.name))
      .join(", ") || undefined;

  const type = terms("type")[0]?.slug ?? "";
  const genres = terms("genre");
  // Some scores use a decimal comma
  const score = Number(meta.score?.replace(",", "."));

  return {
    primaryTitle: htmlToText(manga.title.rendered),
    secondaryTitles: (meta.alternative_title ?? "")
      .split(/,\s+/)
      .map(htmlToText)
      .filter((title) => title !== ""),
    thumbnailUrl: meta.thumbnail ?? "",
    synopsis: htmlToText(manga.content.rendered),
    contentRating: parseContentRating(genres.map((genre) => genre.slug)),
    contentType: type === "novel" ? "novel" : "comic",
    isWebtoon: WEBTOON_TYPES.includes(type),
    author: names("series-author"),
    artist: names("artist"),
    status: names("status"),
    rating: score > 0 ? score / 10 : undefined,
    tagGroups: [
      {
        id: "genres",
        title: "Genres",
        tags: genres.map((genre) => ({ id: genre.slug, title: htmlToText(genre.name) })),
      },
    ],
    shareUrl: manga.link,
  };
}

function parseContentRating(genres: string[]): ContentRating {
  if (genres.some((genre) => ADULT_GENRES.includes(genre))) return ContentRating.ADULT;
  if (genres.some((genre) => MATURE_GENRES.includes(genre))) return ContentRating.MATURE;

  return ContentRating.EVERYONE;
}

export function parseChapters(body: string): ParsedChapter[] {
  // Each row has a large inline icon, which makes the page of a long series several megabytes
  const $ = cheerio.load(body.replace(/<svg[\s\S]*?<\/svg>/g, ""));
  // The site leaves the list out when a title has no chapters yet
  if ($('h1[itemprop="name"]').length === 0) throw new Error("Kiryuu returned no title page");

  return $("#chapter-list, #novel-chapter-list")
    .find("[data-chapter-number]")
    .toArray()
    .map((element) => {
      const chapterId = parseChapterId($("a", element).attr("href"));
      if (!chapterId) throw new Error("Kiryuu listed a chapter without an ID");

      const number = $(element).attr("data-chapter-number") ?? "";
      const title = $("a span", element).first().text().trim();

      return {
        chapterId,
        langCode: "id",
        chapNum: Number.parseFloat(number) || 0,
        title: title === `Chapter ${number}` ? undefined : title,
        publishDate: parseDate($("time", element).attr("datetime")),
      };
    });
}

export function parseChapterDetails(
  body: string,
  mangaId: string,
  chapterId: string,
): ChapterDetails {
  const $ = cheerio.load(body);
  const content = $("section[data-image-data]");

  if (content.is("[data-novel-content]")) {
    // The reader parses the chapter as XHTML, so <br> and empty attributes need the XML form
    const xml = { xmlMode: false, selfClosingTags: true, emptyAttrs: true };
    const body = cheerio.load(content.html() ?? "", { xml }, false).html();
    const html = `<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>${body}</body></html>`;

    return { id: chapterId, mangaId, type: "html", html };
  }

  const pages = content
    .find("img")
    .toArray()
    .map((element) => $(element).attr("src")?.trim() ?? "")
    .filter((url) => url !== "");
  if (pages.length === 0) throw new Error("Kiryuu has no pages for this chapter");

  return { id: chapterId, mangaId, pages };
}
