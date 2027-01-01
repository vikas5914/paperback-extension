// SPDX-FileCopyrightText: 2027 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  BasicRateLimiter,
  CloudflareError,
  CookieStorageInterceptor,
  PaperbackInterceptor,
  URL,
  type Cookie,
  type Request,
  type Response,
} from "@paperback/types";

import {
  API_URL,
  DOMAIN,
  getLanguage,
  type ApiChapterItem,
  type ApiChapterResponse,
  type ApiChaptersResponse,
  type ApiQueryResponse,
  type ApiSeries,
  type ApiSeriesDetail,
  type ApiTag,
  type CatalogQuery,
  type TriState,
} from "./models";
import { descrambleImage, parseScrambleContext } from "./utils/descramble";

const CHAPTERS_PER_PAGE = 500;

export const rateLimiter = new BasicRateLimiter("main", {
  numberOfRequests: 5,
  bufferInterval: 1,
  ignoreImages: true,
});

export const cookieStorage = new CookieStorageInterceptor({ storage: "stateManager" });

class WeTriedTLsInterceptor extends PaperbackInterceptor {
  override async interceptRequest(request: Request): Promise<Request> {
    return {
      ...request,
      headers: {
        ...request.headers,
        referer: `${DOMAIN}/`,
        "user-agent": await Application.getDefaultUserAgent(),
      },
    };
  }

  override async interceptResponse(
    request: Request,
    response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    if (response.headers["cf-mitigated"] === "challenge") {
      throw new CloudflareError({
        url: DOMAIN,
        method: "GET",
        headers: { "user-agent": await Application.getDefaultUserAgent() },
        cookies: Object.fromEntries(
          cookieStorage.cookiesForUrl(DOMAIN).map(({ name, value }) => [name, value]),
        ),
      });
    }

    const scramble = parseScrambleContext(request.url);
    if (!scramble) return data;

    try {
      return await descrambleImage(data, scramble, response.mimeType ?? "image/jpeg");
    } catch {
      return data;
    }
  }
}

export const mainInterceptor = new WeTriedTLsInterceptor("main");

export function saveCookies(cookies: Cookie[]): void {
  for (const cookie of cookies) {
    if (/(^|\.)wetriedtls\.com$/.test(cookie.domain)) cookieStorage.setCookie(cookie);
  }
}

async function fetchJson<T>(path: string, query: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${API_URL}${path}`);
  for (const [key, value] of Object.entries(query)) url.setQueryItem(key, value);

  const [response, buffer] = await Application.scheduleRequest({
    url: url.toString(),
    method: "GET",
    headers: { accept: "application/json" },
  });

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Request to ${url.toString()} failed with status ${response.status}`);
  }

  try {
    return JSON.parse(Application.arrayBufferToUTF8String(buffer)) as T;
  } catch (cause) {
    throw new Error(`We Tried TLs returned invalid JSON for ${path}`, { cause });
  }
}

function collectTagIds(values: TriState | undefined, state: "included" | "excluded"): number[] {
  if (!values) return [];

  return Object.entries(values)
    .filter(([, current]) => current === state)
    .map(([id]) => Number(id))
    .filter((id) => Number.isInteger(id));
}

export async function fetchQuery(query: CatalogQuery): Promise<ApiQueryResponse> {
  const included = collectTagIds(query.genres, "included");
  const excluded = collectTagIds(query.genres, "excluded");

  const params: Record<string, string> = {
    query_string: query.queryString ?? "",
    tags_ids: JSON.stringify(included),
    tag_match: query.tagMatch ?? "all",
    orderBy: query.orderBy,
    order: query.orderBy === "title" ? "asc" : "desc",
    status: query.status ?? "All",
    page: String(query.page),
    perPage: String(query.perPage ?? 20),
    adult: "true",
    language: query.language ?? getLanguage(),
  };

  if (query.seriesType && query.seriesType !== "All") params.series_type = query.seriesType;
  if (excluded.length > 0) params.excluded_tags_ids = JSON.stringify(excluded);
  if (query.originalOnly) params.original = "true";

  return fetchJson<ApiQueryResponse>("/query", params);
}

export async function fetchTrending(): Promise<ApiSeries[]> {
  return fetchJson<ApiSeries[]>("/trending");
}

export async function fetchTags(): Promise<ApiTag[]> {
  return fetchJson<ApiTag[]>("/tags");
}

export async function fetchSeries(slug: string): Promise<ApiSeriesDetail> {
  return fetchJson<ApiSeriesDetail>(`/series/${encodeURIComponent(slug)}`);
}

export async function fetchChapters(slug: string): Promise<ApiChapterItem[]> {
  const path = `/chapters/${encodeURIComponent(slug)}`;
  const first = await fetchJson<ApiChaptersResponse>(path, {
    page: "1",
    perPage: String(CHAPTERS_PER_PAGE),
    order: "desc",
  });

  if (first.meta.last_page <= 1) return first.data;

  const remaining = await Promise.all(
    Array.from({ length: first.meta.last_page - 1 }, (_, index) =>
      fetchJson<ApiChaptersResponse>(path, {
        page: String(index + 2),
        perPage: String(CHAPTERS_PER_PAGE),
        order: "desc",
      }),
    ),
  );

  return [first, ...remaining].flatMap((page) => page.data);
}

export async function fetchChapter(
  seriesSlug: string,
  chapterSlug: string,
): Promise<ApiChapterResponse> {
  return fetchJson<ApiChapterResponse>(
    `/chapter/${encodeURIComponent(seriesSlug)}/${encodeURIComponent(chapterSlug)}`,
  );
}
