// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { ContentRating, type ChapterDetails, type MangaInfo } from "@paperback/types";

import {
  ADULT_GENRES,
  DOMAIN,
  GENRES,
  MATURE_GENRES,
  STATUSES,
  type ChapterContent,
  type ChapterItem,
  type FinderPage,
  type Novel,
  type NovelPage,
  type ParsedChapter,
  type TagGroup,
} from "./models";

// The site writes brand names as "%{Ninja World|TmFydXRv}" and shows the first part
export function cleanText(text: string): string {
  return text.replace(/%\{([^|}]*)\|[^}]*\}/g, "$1").trim();
}

// The app cannot parse dates such as "2026-03-09 07:54:21.528+00"
export function parseDate(value: string): Date | undefined {
  const [, day, time] = value.match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d(?:\.\d{1,3})?)/) ?? [];

  return day && time ? new Date(`${day}T${time}Z`) : undefined;
}

export function parseNovel(novel: Novel) {
  return {
    mangaId: String(novel.raw_id),
    title: cleanText(novel.data.title),
    imageUrl: novel.data.image ?? "",
    subtitle: novel.chapter_count ? `${novel.chapter_count} chapters` : undefined,
  };
}

export function parseChapterTitle({ order, title }: ChapterItem): string {
  const name = cleanText(title);

  return name.replace(new RegExp(`^Chapter ${order}(?!\\d)[\\s:.-]*`, "i"), "");
}

export function parseMangaInfo({ serie, tags }: NovelPage): MangaInfo {
  const novel = serie.serie_data;
  const title = cleanText(novel.data.title);
  const genres = novel.genres ?? [];

  return {
    primaryTitle: title,
    secondaryTitles: [...new Set(serie.names.map((name) => cleanText(name.title)))].filter(
      (name) => name !== "" && name !== title,
    ),
    thumbnailUrl: novel.data.image ?? "",
    synopsis: cleanText(novel.data.description ?? ""),
    contentRating: parseContentRating(genres, novel.is_adult === true),
    contentType: "novel",
    author: novel.data.author || undefined,
    status: STATUSES[novel.status],
    rating: novel.rating ? novel.rating / 5 : undefined,
    tagGroups: [
      {
        id: "genres",
        title: "Genres",
        tags: GENRES.filter((genre) => genres.includes(Number(genre.id))),
      },
      {
        id: "tags",
        title: "Tags",
        tags: (tags ?? []).map((tag) => ({ id: String(tag.id), title: cleanText(tag.title) })),
      },
    ].filter((group) => group.tags.length > 0),
    shareUrl: `${DOMAIN}/en/novel/${novel.raw_id}/${novel.slug}`,
  };
}

function parseContentRating(genres: number[], isAdult: boolean): ContentRating {
  if (isAdult || genres.some((genre) => ADULT_GENRES.includes(genre))) return ContentRating.ADULT;
  if (genres.some((genre) => MATURE_GENRES.includes(genre))) return ContentRating.MATURE;

  return ContentRating.EVERYONE;
}

export function parseTagGroups({ groups, ungrouped }: FinderPage["tags"]): TagGroup[] {
  return groups.map((group) => ({
    id: String(group.id),
    title: group.name,
    tags: ungrouped
      .filter((tag) => tag.category_id === group.id)
      .map((tag) => ({ id: String(tag.value), title: cleanText(tag.label) })),
  }));
}

export function parseChapters(chapters: ChapterItem[]): ParsedChapter[] {
  // Locked chapters cost credits on the site, and they appear here when they unlock
  return chapters
    .filter((chapter) => !chapter.locked)
    .map((chapter) => ({
      chapterId: String(chapter.order),
      langCode: "en",
      chapNum: chapter.order,
      title: parseChapterTitle(chapter) || undefined,
      publishDate: parseDate(chapter.updated_at),
    }));
}

function escapeXml(text: string): string {
  return (
    text
      // oxlint-disable-next-line no-control-regex -- XML does not permit these characters
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
  );
}

export function parseChapterDetails(
  content: ChapterContent,
  mangaId: string,
  chapterId: string,
): ChapterDetails {
  const terms = content.glossary_data?.terms ?? [];
  const images = [...(content.images ?? [])];

  const parseText = (text: string) =>
    cleanText(
      text
        .replace(/\\u([0-9a-f]{4})/gi, (_, code: string) =>
          String.fromCharCode(Number.parseInt(code, 16)),
        )
        .replace(/\\(["'])/g, "$1")
        // "※13⛬" is the name at position 13 of the glossary
        .replace(/※(\d+)[⛬〓]/g, (marker, index: string) => terms[Number(index)]?.[0] ?? marker),
    );
  const imageTag = (image: string) => {
    const url = /^https?:/.test(image)
      ? image
      : `${DOMAIN}/api/v2/img?src=${encodeURIComponent(image)}`;

    return `<p><img src="${escapeXml(url)}" alt="" /></p>`;
  };

  const title = parseText(content.title ?? "");
  const lines = content.body
    // "[part:model]" names the AI model
    .filter((line) => !/^\s*\[part:/.test(line))
    .map((line) => {
      const image = /\[\s?image\s?\]/.test(line) ? images.shift() : undefined;
      if (image) return imageTag(image);

      const text = parseText(line);
      return text === "" || text === title ? "" : `<p>${escapeXml(text)}</p>`;
    })
    .filter((line) => line !== "");
  const body = [...lines, ...images.map(imageTag)].join("\n");
  if (body === "") throw new Error("WTR-LAB returned an empty chapter");

  // The reader parses the chapter as XHTML
  const heading = title === "" ? "" : `<h2>${escapeXml(title)}</h2>\n`;
  const html = `<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>${heading}${body}</body></html>`;

  return { id: chapterId, mangaId, type: "html", html };
}
