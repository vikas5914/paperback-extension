// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  BasicRateLimiter,
  CloudflareError,
  CookieStorageInterceptor,
  PaperbackInterceptor,
  URL,
  type Request,
  type Response,
} from "@paperback/types";

import { getDomain } from "./forms";
import { type MangaResponse, type TitleQuery } from "./models";

export const rateLimiter = new BasicRateLimiter("main", {
  numberOfRequests: 3,
  bufferInterval: 1,
  ignoreImages: true,
});

export const cookieStorage = new CookieStorageInterceptor({ storage: "stateManager" });

class KiryuuInterceptor extends PaperbackInterceptor {
  override async interceptRequest(request: Request): Promise<Request> {
    return {
      ...request,
      headers: {
        ...request.headers,
        referer: `${getDomain()}/`,
        "user-agent": await Application.getDefaultUserAgent(),
      },
    };
  }

  override async interceptResponse(
    _request: Request,
    response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    if (response.headers["cf-mitigated"] === "challenge") {
      throw new CloudflareError({
        url: `${getDomain()}/`,
        method: "GET",
        headers: { "user-agent": await Application.getDefaultUserAgent() },
      });
    }

    return data;
  }
}

export const mainInterceptor = new KiryuuInterceptor("main");

async function fetchText(request: Request): Promise<string> {
  const [response, buffer] = await Application.scheduleRequest(request);

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Request to ${request.url} failed with status ${response.status}`);
  }

  return Application.arrayBufferToUTF8String(buffer);
}

export async function fetchPage(...path: string[]): Promise<string> {
  // WordPress redirects paths without a trailing slash
  const url = [getDomain(), ...path, ""].join("/");

  return fetchText({ url, method: "GET" });
}

export async function fetchTitles(query: TitleQuery): Promise<string> {
  const genres = Object.entries(query.filters?.genres ?? {});
  const slugs = (state: "included" | "excluded") =>
    JSON.stringify(genres.filter(([, value]) => value === state).map(([slug]) => slug));

  const fields = {
    page: query.page,
    query: query.title ?? "",
    orderby: query.orderby,
    order: query.orderby === "title" ? "asc" : "desc",
    project: query.projectOnly ? 1 : 0,
    inclusion: query.filters?.genreMode ?? "AND",
    exclusion: "OR",
    genre: slugs("included"),
    genre_exclude: slugs("excluded"),
    type: JSON.stringify(query.filters?.types ?? []),
    status: JSON.stringify(query.filters?.statuses ?? []),
  };

  return fetchText({
    url: `${getDomain()}/wp-admin/admin-ajax.php?action=advanced_search`,
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: Object.entries(fields)
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join("&"),
  });
}

export async function fetchManga(mangaId: string): Promise<MangaResponse> {
  const url = new URL(`${getDomain()}/wp-json/wp/v2/manga`)
    .setQueryItem("slug", mangaId)
    .setQueryItem("_fields", "link,title,content,metadata")
    .toString();
  const [manga] = JSON.parse(await fetchText({ url, method: "GET" })) as MangaResponse[];
  if (!manga) throw new Error(`Kiryuu has no title with the ID ${mangaId}`);

  return manga;
}
