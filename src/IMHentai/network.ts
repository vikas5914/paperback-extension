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

import {
  CATEGORIES,
  DOMAIN,
  LANGUAGES,
  SORTING_OPTIONS,
  getImageBurstLimit,
  getImageRateLimit,
  type GalleryQuery,
} from "./models";

const IMAGE_URL = /\.(avif|bmp|gif|jpeg|jpg|jxl|png|webp)(\?|$)/i;

export const rateLimiter = new BasicRateLimiter("main", {
  numberOfRequests: 3,
  bufferInterval: 1,
  ignoreImages: true,
});

class IMHentaiImageRateLimiter extends PaperbackInterceptor {
  private tokens: number | undefined;
  private lastRefill = Date.now();
  private queue: Promise<void> = Promise.resolve();

  override async interceptRequest(request: Request): Promise<Request> {
    if (!IMAGE_URL.test(request.url) || getImageRateLimit() <= 0) return request;

    const turn = this.queue.then(async () => {
      const rate = getImageRateLimit();
      if (rate <= 0) return;

      const burst = getImageBurstLimit();
      const now = Date.now();
      const current = this.tokens === undefined ? burst : this.tokens;
      const refilled = Math.min(burst, current + ((now - this.lastRefill) / 1000) * rate);
      this.lastRefill = now;

      if (refilled >= 1) {
        this.tokens = refilled - 1;
        return;
      }

      await Application.sleep((1 - refilled) / rate);
      this.tokens = 0;
      this.lastRefill = Date.now();
    });

    this.queue = turn.catch(() => {});
    await turn;
    return request;
  }

  override async interceptResponse(
    _request: Request,
    _response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    return data;
  }
}

export const imageRateLimiter = new IMHentaiImageRateLimiter("images");

export const cookieStorage = new CookieStorageInterceptor({ storage: "stateManager" });

class IMHentaiInterceptor extends PaperbackInterceptor {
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
    if (response.headers["cf-mitigated"] === "challenge") {
      throw new CloudflareError({
        url: `${DOMAIN}/`,
        method: "GET",
        headers: { "user-agent": await Application.getDefaultUserAgent() },
      });
    }

    return data;
  }
}

export const mainInterceptor = new IMHentaiInterceptor("main");

async function fetchText(url: string): Promise<string> {
  const [response, buffer] = await Application.scheduleRequest({ url, method: "GET" });

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Request to ${url} failed with status ${response.status}`);
  }

  return Application.arrayBufferToUTF8String(buffer);
}

export async function fetchGalleries(query: GalleryQuery): Promise<string> {
  const { tags = [], categories = [], languages = [] } = query.filters ?? {};
  // The site matches each part between commas, and accepts tag names as parts
  const key = [query.title ?? "", ...tags.map((tag) => tag.replaceAll("-", " "))]
    .filter((part) => part !== "")
    .join(",");

  const url = new URL(`${DOMAIN}/search/`).setQueryItem("key", key);
  for (const { id } of SORTING_OPTIONS) url.setQueryItem(id, id === query.sort ? "1" : "0");
  for (const [options, selected] of [
    [CATEGORIES, categories],
    [LANGUAGES, languages],
  ] as const) {
    for (const { id } of options) {
      url.setQueryItem(id, selected.length === 0 || selected.includes(id) ? "1" : "0");
    }
  }

  return fetchText(url.setQueryItem("page", String(query.page)).toString());
}

export async function fetchGallery(mangaId: string): Promise<string> {
  return fetchText(`${DOMAIN}/gallery/${mangaId}/`);
}
