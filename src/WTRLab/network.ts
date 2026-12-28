// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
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
  DOMAIN,
  type ChapterContent,
  type ChapterItem,
  type FinderPage,
  type FinderQuery,
  type ReaderResponse,
  type TriState,
} from "./models";

export const rateLimiter = new BasicRateLimiter("main", {
  numberOfRequests: 3,
  bufferInterval: 1,
  ignoreImages: true,
});

export const cookieStorage = new CookieStorageInterceptor({ storage: "stateManager" });

async function verificationError(url: string, message?: string): Promise<CloudflareError> {
  return new CloudflareError(
    {
      url,
      method: "GET",
      headers: { "user-agent": await Application.getDefaultUserAgent() },
      cookies: Object.fromEntries(
        cookieStorage.cookiesForUrl(url).map(({ name, value }) => [name, value]),
      ),
    },
    message,
  );
}

class WTRLabInterceptor extends PaperbackInterceptor {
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
    _request: Request,
    response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    if (response.headers["cf-mitigated"] === "challenge") throw await verificationError(DOMAIN);

    return data;
  }
}

export const mainInterceptor = new WTRLabInterceptor("main");

export function saveCookies(cookies: Cookie[]): void {
  for (const cookie of cookies) {
    if (/(^|\.)wtr-lab\.com$/.test(cookie.domain)) cookieStorage.setCookie(cookie);
  }
}

async function fetchText(request: Request): Promise<string> {
  const [response, buffer] = await Application.scheduleRequest(request);

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Request to ${request.url} failed with status ${response.status}`);
  }

  return Application.arrayBufferToUTF8String(buffer);
}

async function fetchJson<T>(path: string): Promise<T> {
  return JSON.parse(await fetchText({ url: `${DOMAIN}${path}`, method: "GET" })) as T;
}

export async function fetchPage<T>(path = "", query: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${DOMAIN}/en${path}`);
  for (const [key, value] of Object.entries(query)) url.setQueryItem(key, value);

  const body = await fetchText({ url: url.toString(), method: "GET" });
  const json = body.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!json) throw new Error(`WTR-LAB returned no data for ${url.toString()}`);

  return (JSON.parse(json) as { props: { pageProps: T } }).props.pageProps;
}

export async function fetchFinder(query: FinderQuery): Promise<FinderPage> {
  const { genres = {}, genreMode, tags = {}, tagMode, statuses = [] } = query.filters ?? {};
  const ids = (values: TriState, state: "included" | "excluded") =>
    Object.keys(values)
      .filter((id) => values[id] === state)
      .join(",");

  const fields = {
    text: query.text ?? "",
    orderBy: query.orderBy,
    order: query.orderBy === "name" ? "asc" : "desc",
    status: statuses.join(","),
    gi: ids(genres, "included"),
    ge: ids(genres, "excluded"),
    gc: genreMode ?? "and",
    ti: ids(tags, "included"),
    te: ids(tags, "excluded"),
    tc: tagMode ?? "and",
    page: String(query.page),
  };

  return fetchPage<FinderPage>("/novel-finder", fields);
}

export async function fetchChapters(mangaId: string): Promise<ChapterItem[]> {
  return (await fetchJson<{ chapters: ChapterItem[] }>(`/api/chapters/${mangaId}`)).chapters;
}

export async function fetchUsername(): Promise<string | undefined> {
  const session = await fetchJson<{ user?: { name?: string; username?: string } } | null>(
    "/api/auth/get-session",
  );

  return session?.user && (session.user.username || session.user.name || "WTR-LAB user");
}

export async function fetchChapterContent(
  mangaId: string,
  chapterId: string,
): Promise<ChapterContent> {
  // The other services return encrypted text that still has to be translated
  const reader = JSON.parse(
    await fetchText({
      url: `${DOMAIN}/api/reader/get`,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        translate: "ai",
        language: "en",
        raw_id: Number(mangaId),
        chapter_no: Number(chapterId),
        retry: false,
        force_retry: false,
      }),
    }),
  ) as ReaderResponse;

  if (reader.requireTurnstile) {
    throw await verificationError(
      `${DOMAIN}/en/novel/${mangaId}/-/chapter-${chapterId}`,
      "WTR-LAB wants to check that you are human. Complete the check on the page, then try again.",
    );
  }
  if (reader.code === 1401) {
    throw new Error(
      "WTR-LAB shows guests the first 10 chapters only. Sign in with a free account in the settings of this extension.",
    );
  }
  if (reader.code === "CHAPTER_LOCKED") {
    throw new Error("This chapter is locked. Unlock it on the WTR-LAB website.");
  }
  if (!reader.success) {
    throw new Error(
      `WTR-LAB did not open the chapter: ${reader.error ?? reader.message ?? reader.code}`,
    );
  }
  if (!reader.content_url) {
    throw new Error("WTR-LAB has not translated this chapter yet. Try again later.");
  }

  const content = await fetchJson<{ data?: { data?: ChapterContent } }>(reader.content_url);
  const chapter = content.data?.data;
  if (!chapter || !Array.isArray(chapter.body)) {
    throw new Error("WTR-LAB returned a chapter without readable text");
  }

  return { ...chapter, title: chapter.title || reader.chapter?.title };
}
