// SPDX-FileCopyrightText: 2027 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { type ScrambleSpec } from "../models";

const SCRAMBLE_STATE_PREFIX = "wetriedtls-scramble:";
const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function mulberry32(state: number): [number, number] {
  const next = (state + 0x6d2b79f5) | 0;
  let value = Math.imul(next ^ (next >>> 15), 1 | next);
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;

  return [next, (value ^ (value >>> 14)) >>> 0];
}

function decodeBase64UrlBytes(token: string): Uint8Array | null {
  const cleaned = token.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  const out: number[] = [];
  let bits = 0;
  let value = 0;

  for (const ch of cleaned) {
    const index = BASE64_CHARS.indexOf(ch);
    if (index < 0) return null;
    value = (value << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }

  return new Uint8Array(out);
}

export function readPageToken(
  token: string | null | undefined,
  pageKey: string,
  index: number,
): ScrambleSpec | null {
  if (!token) return null;

  const bytes = decodeBase64UrlBytes(token);
  if (!bytes || bytes.length !== 7) return null;

  let hash = 0x811c9dc5;
  for (const ch of `${pageKey}:${index}`) {
    hash = Math.imul(hash ^ ch.charCodeAt(0), 0x1000193);
  }

  for (let i = 0; i < bytes.length; i++) {
    const [next, rand] = mulberry32(hash);
    hash = next;
    bytes[i] = (bytes[i] ?? 0) ^ (rand & 0xff);
  }

  const version = bytes[0] ?? 0;
  const cols = bytes[1] ?? 0;
  const rows = bytes[2] ?? 0;
  if (version !== 1 || cols < 1 || rows < 1 || cols * rows < 2) return null;

  const seed =
    (((bytes[3] ?? 0) << 24) |
      ((bytes[4] ?? 0) << 16) |
      ((bytes[5] ?? 0) << 8) |
      (bytes[6] ?? 0)) >>>
    0;

  return { cols, rows, seed };
}

function cleanUrl(url: string): string {
  const hashIndex = url.indexOf("#");

  return hashIndex >= 0 ? url.slice(0, hashIndex) : url;
}

export function attachScramble(url: string, scramble: ScrambleSpec | null): string {
  if (!scramble) return url;

  const base = cleanUrl(url);
  Application.setState(scramble, `${SCRAMBLE_STATE_PREFIX}${base}`);

  return `${base}#c=${scramble.cols}&r=${scramble.rows}&s=${scramble.seed}`;
}

function readSavedScramble(url: string): ScrambleSpec | null {
  const raw = Application.getState(`${SCRAMBLE_STATE_PREFIX}${cleanUrl(url)}`) as
    | Partial<ScrambleSpec>
    | undefined;
  if (
    typeof raw?.cols === "number" &&
    typeof raw.rows === "number" &&
    typeof raw.seed === "number" &&
    raw.cols >= 1 &&
    raw.rows >= 1 &&
    raw.cols * raw.rows >= 2
  ) {
    return { cols: raw.cols, rows: raw.rows, seed: raw.seed };
  }

  return null;
}

export function parseScrambleContext(url: string): ScrambleSpec | null {
  const hashIndex = url.indexOf("#");
  if (hashIndex < 0) return readSavedScramble(url);

  const params = new Map<string, string>();
  for (const pair of url.slice(hashIndex + 1).split("&")) {
    const eq = pair.indexOf("=");
    if (eq > 0) params.set(pair.slice(0, eq), pair.slice(eq + 1));
  }

  const cols = Number(params.get("c"));
  const rows = Number(params.get("r"));
  const seed = Number(params.get("s"));

  if (
    !Number.isInteger(cols) ||
    !Number.isInteger(rows) ||
    !Number.isInteger(seed) ||
    cols < 1 ||
    rows < 1 ||
    cols * rows < 2
  ) {
    return readSavedScramble(url);
  }

  const spec: ScrambleSpec = { cols, rows, seed: seed >>> 0 };
  Application.setState(spec, `${SCRAMBLE_STATE_PREFIX}${cleanUrl(url)}`);

  return spec;
}

export function tileMoves(width: number, height: number, scramble: ScrambleSpec) {
  const tileWidth = 16 * Math.floor(width / scramble.cols / 16);
  const tileHeight = 16 * Math.floor(height / scramble.rows / 16);
  if (tileWidth <= 0 || tileHeight <= 0) {
    return { tileWidth: 0, tileHeight: 0, moves: [] };
  }

  const total = scramble.cols * scramble.rows;
  const order = Array.from({ length: total }, (_, index) => index);
  let state = scramble.seed | 0;

  for (let i = total - 1; i > 0; i--) {
    const [next, rand] = mulberry32(state);
    state = next;
    const target = Math.floor((rand / 0x100000000) * (i + 1));
    const current = order[i] ?? i;
    order[i] = order[target] ?? target;
    order[target] = current;
  }

  return {
    tileWidth,
    tileHeight,
    moves: order.map((sourceIndex, destIndex) => ({
      sx: (sourceIndex % scramble.cols) * tileWidth,
      sy: Math.floor(sourceIndex / scramble.cols) * tileHeight,
      dx: (destIndex % scramble.cols) * tileWidth,
      dy: Math.floor(destIndex / scramble.cols) * tileHeight,
    })),
  };
}

function decodeDataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) throw new Error("Invalid data URL");

  const decoded = Application.base64Decode(dataUrl.slice(comma + 1));
  if (typeof decoded !== "string") return decoded;

  const bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);

  return bytes.buffer;
}

async function loadImageFromBuffer(data: ArrayBuffer, mimeType: string): Promise<HTMLImageElement> {
  const encoded = Application.base64Encode(data);
  const base64 =
    typeof encoded === "string" ? encoded : Application.arrayBufferToASCIIString(encoded);
  const image = new Image();

  return new Promise<HTMLImageElement>((resolve, reject) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined && typeof clearTimeout === "function") clearTimeout(timer);
      action();
    };

    if (typeof setTimeout === "function") {
      timer = setTimeout(() => finish(() => reject(new Error("Image load timed out"))), 10000);
    }

    image.onload = () => finish(() => resolve(image));
    image.onerror = () => finish(() => reject(new Error("Image load failed")));
    image.src = `data:${mimeType};base64,${base64}`;

    if (image.complete && image.naturalWidth > 0) {
      finish(() => resolve(image));
    }
  });
}

export async function descrambleImage(
  data: ArrayBuffer,
  scramble: ScrambleSpec,
  mimeType: string,
): Promise<ArrayBuffer> {
  const source = await loadImageFromBuffer(data, mimeType);
  const width = source.naturalWidth || source.width;
  const height = source.naturalHeight || source.height;
  const { tileWidth, tileHeight, moves } = tileMoves(width, height, scramble);
  if (moves.length === 0) return data;

  const canvas = new HTMLCanvasElement();
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas context");

  ctx.drawImage(source, 0, 0, width, height);

  // The Paperback canvas polyfill's 9-arg drawImage is a no-op and getImageData/putImageData
  // use a Y-up origin, so flip to Y-down, copy tiles in pixel space, and flip back.
  const stride = width * 4;
  const srcYup = ctx.getImageData(0, 0, width, height).data;
  const srcStd = new Uint8ClampedArray(srcYup.length);
  for (let y = 0; y < height; y++) {
    srcStd.set(srcYup.subarray(y * stride, (y + 1) * stride), (height - 1 - y) * stride);
  }

  const dstStd = new Uint8ClampedArray(srcStd);
  const rowBytes = tileWidth * 4;

  for (const move of moves) {
    for (let y = 0; y < tileHeight; y++) {
      const srcOffset = ((move.sy + y) * width + move.sx) * 4;
      const dstOffset = ((move.dy + y) * width + move.dx) * 4;
      dstStd.set(srcStd.subarray(srcOffset, srcOffset + rowBytes), dstOffset);
    }
  }

  const dstYup = new Uint8ClampedArray(dstStd.length);
  for (let y = 0; y < height; y++) {
    dstYup.set(dstStd.subarray(y * stride, (y + 1) * stride), (height - 1 - y) * stride);
  }

  ctx.putImageData(new ImageData(dstYup, width, height), 0, 0);

  return decodeDataUrlToArrayBuffer(canvas.toDataURL(mimeType));
}
