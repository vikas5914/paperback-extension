// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  ContentRating,
  type Chapter,
  type ChapterDetails,
  type MangaInfo,
  type Tag,
} from "@paperback/types";
import * as cheerio from "cheerio";

import {
  DOMAIN,
  IMAGE_EXTENSIONS,
  LANGUAGE_CODES,
  getActiveBlockedTags,
  type GalleryCard,
} from "./models";

const UNIT_SECONDS: Record<string, number> = {
  second: 1,
  minute: 60,
  hour: 3600,
  day: 86400,
  week: 604800,
  month: 2592000,
  year: 31536000,
};

// The site encodes some characters twice, such as "&amp;#039;"
function parseTitle(text: string): string {
  return cheerio.load(text).text().trim();
}

export function parseGalleryCards(body: string): { cards: GalleryCard[]; hasNextPage: boolean } {
  const $ = cheerio.load(body);
  const blockedTags = getActiveBlockedTags();

  const cards = $(".thumb")
    .toArray()
    .flatMap((element) => {
      const tags = ($(element).attr("data-tags") ?? "").split(" ");
      if (tags.some((tag) => tag in blockedTags)) return [];

      const link = $(".inner_thumb a", element);
      const mangaId = link.attr("href")?.match(/\/gallery\/(\d+)/)?.[1];
      if (!mangaId) throw new Error("IMHentai listed a gallery without an ID");

      return [
        {
          mangaId,
          title: parseTitle($(".caption a", element).text()),
          imageUrl: $("img", link).attr("data-src") ?? "",
          subtitle: $(".thumb_cat", element).text().trim(),
        },
      ];
    });

  const next = $("ul.pagination li").last();

  return { cards, hasNextPage: next.length > 0 && !next.hasClass("disabled") };
}

function loadGallery(body: string) {
  const $ = cheerio.load(body);
  if ($(".right_details h1").length === 0) throw new Error("IMHentai returned no gallery page");

  const terms = (label: string): Tag[] =>
    $(".galleries_info li")
      .filter((_, element) => $(".tags_text", element).text().trim() === `${label}:`)
      .find("a.tag")
      .toArray()
      .map((element) => ({
        id: $(element).attr("href")?.split("/")[2] ?? "",
        title: $(element).contents().first().text().trim(),
      }));

  const blockedTags = getActiveBlockedTags();
  if (terms("Tags").some((tag) => Object.values(blockedTags).includes(tag.id))) {
    throw new Error("This extension does not open galleries that sexualize children.");
  }

  const cover = $(".left_cover img").attr("data-src");
  if (!cover) throw new Error("IMHentai returned a gallery without a cover");

  return { $, terms, cover, pageCount: $(".pages").text().match(/\d+/)?.[0] ?? "" };
}

export function parseMangaInfo(body: string, mangaId: string): MangaInfo {
  const { $, terms, cover, pageCount } = loadGallery(body);
  const names = (label: string) =>
    terms(label)
      .map((term) => term.title)
      .join(", ") || undefined;
  const subtitle = parseTitle($(".right_details .subtitle").text());

  return {
    primaryTitle: parseTitle($(".right_details h1").text()),
    secondaryTitles: subtitle ? [subtitle] : [],
    thumbnailUrl: cover,
    synopsis: "",
    contentRating: ContentRating.ADULT,
    author: names("Groups") ?? names("Artists"),
    artist: names("Artists"),
    status: "Completed",
    tagGroups: ["Tags", "Parodies", "Characters"]
      .map((label) => ({ id: label.toLowerCase(), title: label, tags: terms(label) }))
      .filter((group) => group.tags.length > 0),
    additionalInfo: {
      Category: names("Category") ?? "Unknown",
      Language: names("Languages") ?? "Unknown",
      Pages: pageCount,
    },
    shareUrl: `${DOMAIN}/gallery/${mangaId}/`,
  };
}

export function parseChapter(body: string): Omit<Chapter, "sourceManga"> {
  const { $, terms, pageCount } = loadGallery(body);
  const language = terms("Languages").find((term) => term.id in LANGUAGE_CODES);

  return {
    chapterId: "1",
    chapNum: 1,
    langCode: LANGUAGE_CODES[language?.id ?? ""] ?? "unknown",
    title: `${pageCount} pages`,
    publishDate: parseAge($(".posted").text()),
  };
}

function parseAge(text: string): Date | undefined {
  const [, count, unit] = text.match(/(\d+) (second|minute|hour|day|week|month|year)s? ago/) ?? [];
  const seconds = UNIT_SECONDS[unit ?? ""];

  return seconds ? new Date(Date.now() - Number(count) * seconds * 1000) : undefined;
}

export function parseChapterDetails(
  body: string,
  mangaId: string,
  chapterId: string,
): ChapterDetails {
  const { cover } = loadGallery(body);
  const json = body.match(/g_th = \$\.parseJSON\('(.*?)'\)/)?.[1];
  if (!json) throw new Error("IMHentai returned a gallery without pages");

  // Each value has the image type, the width, and the height, such as "w,1280,1807"
  const pages = Object.entries(JSON.parse(json) as Record<string, string>).map(([page, image]) => {
    const extension = IMAGE_EXTENSIONS[image.split(",")[0] ?? ""];
    if (!extension) throw new Error(`IMHentai uses an unknown image type on page ${page}`);

    return cover.replace(/[^/]*$/, `${page}.${extension}`);
  });

  return { id: chapterId, mangaId, pages };
}
