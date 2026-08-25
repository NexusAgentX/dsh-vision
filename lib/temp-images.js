// src/temp-images.ts
import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, open, readFile, rename, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
var PASTE_ROUTE = "/_dsh/dsh-vision/paste";
var PASTE_POLICY_ROUTE = "/_dsh/dsh-vision/paste-policy";
var MAX_PASTE_IMAGE_BYTES = 20 * 1024 * 1024;
var TEMP_IMAGE_TTL_MS = 24 * 60 * 60 * 1e3;
var REF_PATTERN = /^iv_[0-9a-f]{32}$/u;
var CLEANUP_INTERVAL_MS = 60 * 60 * 1e3;
function defaultTemporaryImageParent() {
  return join(process.platform === "win32" ? tmpdir() : "/tmp", "dshv");
}
function imageFormat(header) {
  if (header.length >= 8 && header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71 && header[4] === 13 && header[5] === 10 && header[6] === 26 && header[7] === 10) {
    return { mediaType: "image/png", extension: ".png" };
  }
  if (header.length >= 3 && header[0] === 255 && header[1] === 216 && header[2] === 255) {
    return { mediaType: "image/jpeg", extension: ".jpg" };
  }
  if (header.length >= 6 && header[0] === 71 && header[1] === 73 && header[2] === 70 && header[3] === 56 && (header[4] === 55 || header[4] === 57) && header[5] === 97) {
    return { mediaType: "image/gif", extension: ".gif" };
  }
  if (header.length >= 12 && header[0] === 82 && header[1] === 73 && header[2] === 70 && header[3] === 70 && header[8] === 87 && header[9] === 69 && header[10] === 66 && header[11] === 80) {
    return { mediaType: "image/webp", extension: ".webp" };
  }
  return void 0;
}
function normalizeDeclaredMediaType(value) {
  const mediaType = value?.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType === "image/jpg") return "image/jpeg";
  if (mediaType === "" || mediaType === "application/octet-stream") return void 0;
  return mediaType;
}
function errorCode(error) {
  return error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : void 0;
}
async function removeWithRetry(path, recursive = false) {
  const delays = [0, 50, 150, 450];
  for (const [index, delay] of delays.entries()) {
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    try {
      await rm(path, { force: true, recursive });
      return;
    } catch (error) {
      if (index === delays.length - 1 || !["EBUSY", "EPERM", "ENOTEMPTY"].includes(errorCode(error) ?? "")) throw error;
    }
  }
}
var TemporaryImageStore = class {
  records = /* @__PURE__ */ new Map();
  parent;
  maxBytes;
  ttlMs;
  rootPromise;
  cleanupTimer;
  disposed = false;
  constructor(options = {}) {
    this.parent = options.parent ?? defaultTemporaryImageParent();
    this.maxBytes = options.maxBytes ?? MAX_PASTE_IMAGE_BYTES;
    this.ttlMs = options.ttlMs ?? TEMP_IMAGE_TTL_MS;
    this.cleanupTimer = setInterval(() => {
      void this.cleanupExpired();
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref?.();
  }
  async createRoot() {
    await mkdir(this.parent, { recursive: true, mode: 448 });
    return mkdtemp(join(this.parent, "run-"));
  }
  root() {
    this.rootPromise ??= this.createRoot();
    return this.rootPromise;
  }
  async put(chunks, input) {
    if (this.disposed) throw new Error("temporary image store is closed");
    if (input.sessionId.trim() === "" || input.sessionId.length > 512) throw new TypeError("sessionId is invalid");
    if (!Number.isSafeInteger(input.declaredBytes) || input.declaredBytes < 1) {
      throw new TypeError("declaredBytes must be a positive safe integer");
    }
    if (input.declaredBytes > this.maxBytes) throw new RangeError(`image exceeds the ${this.maxBytes}-byte limit`);
    const root = await this.root();
    const id = randomUUID().replaceAll("-", "");
    const ref = `iv_${id}`;
    const staging = join(root, `.${id}.partial`);
    const handle = await open(staging, "wx", 384);
    const hash = createHash("sha256");
    let received = 0;
    let header = Buffer.alloc(0);
    try {
      for await (const raw of chunks) {
        const chunk = typeof raw === "string" ? Buffer.from(raw) : Buffer.from(raw);
        received += chunk.length;
        if (received > input.declaredBytes || received > this.maxBytes) {
          throw new RangeError("image body exceeds its declared size");
        }
        if (header.length < 16) header = Buffer.concat([header, chunk.subarray(0, 16 - header.length)]);
        hash.update(chunk);
        await handle.write(chunk);
      }
      if (received !== input.declaredBytes) {
        throw new Error(`image body size mismatch: expected ${input.declaredBytes}, received ${received}`);
      }
      const format = imageFormat(header);
      if (format === void 0) throw new TypeError("unsupported or invalid image data");
      const declared = normalizeDeclaredMediaType(input.declaredMediaType);
      if (declared !== void 0 && declared !== format.mediaType) {
        throw new TypeError(`declared media type ${declared} does not match ${format.mediaType}`);
      }
      await handle.sync();
      await handle.close();
      const finalPath = join(root, `${id}${format.extension}`);
      await rename(staging, finalPath);
      const createdAt = Date.now();
      const record = Object.freeze({
        ref,
        sessionId: input.sessionId,
        path: finalPath,
        mediaType: format.mediaType,
        bytes: received,
        sha256: hash.digest("hex"),
        createdAt,
        expiresAt: createdAt + this.ttlMs
      });
      this.records.set(ref, record);
      return record;
    } catch (error) {
      await handle.close().catch(() => {
      });
      await removeWithRetry(staging).catch(() => {
      });
      throw error;
    }
  }
  async read(ref, sessionId) {
    if (!REF_PATTERN.test(ref)) throw new TypeError("invalid image_ref");
    const record = this.records.get(ref);
    if (record === void 0) throw new Error("image_ref is unknown or expired");
    if (sessionId === void 0 || record.sessionId !== sessionId) throw new Error("image_ref does not belong to this Session");
    if (record.expiresAt <= Date.now()) {
      this.records.delete(ref);
      await removeWithRetry(record.path).catch(() => {
      });
      throw new Error("image_ref has expired");
    }
    const info = await stat(record.path);
    if (!info.isFile() || info.size !== record.bytes || info.size > this.maxBytes) {
      throw new Error("temporary image failed integrity validation");
    }
    return { data: new Uint8Array(await readFile(record.path)), record };
  }
  async cleanupExpired(now = Date.now()) {
    const expired = [...this.records.values()].filter((record) => record.expiresAt <= now);
    for (const record of expired) {
      this.records.delete(record.ref);
      await removeWithRetry(record.path).catch(() => {
      });
    }
  }
  async dispose() {
    if (this.disposed) return;
    this.disposed = true;
    clearInterval(this.cleanupTimer);
    this.records.clear();
    const root = await this.rootPromise?.catch(() => void 0);
    if (root !== void 0) await removeWithRetry(root, true).catch(() => {
    });
  }
};
function responseJson(res, status, body) {
  const bytes = Buffer.from(JSON.stringify(body));
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Length", String(bytes.length));
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  res.writeHead(status);
  res.end(bytes);
}
function requestError(res, status, code, message) {
  responseJson(res, status, { ok: false, error: { code, message } });
}
function sameOrigin(req) {
  const fetchSite = req.headers["sec-fetch-site"];
  if (fetchSite === "cross-site") return false;
  const origin = req.headers.origin;
  if (origin === void 0) return fetchSite === "same-origin" || fetchSite === "same-site" || fetchSite === "none";
  const host = req.headers.host;
  if (host === void 0) return false;
  try {
    const parsed = new URL(origin);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.host === host;
  } catch {
    return false;
  }
}
function requiredQuery(url, key) {
  const values = url.searchParams.getAll(key);
  if (values.length !== 1 || values[0] === void 0 || values[0] === "") throw new TypeError(`${key} is required exactly once`);
  return values[0];
}
function publicMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function pasteHandler(store) {
  return (req, res) => {
    void (async () => {
      if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        requestError(res, 405, "method-not-allowed", "Use POST");
        return;
      }
      if (!sameOrigin(req)) {
        requestError(res, 403, "origin-rejected", "The request must originate from this DSH Web application");
        return;
      }
      try {
        const url = new URL(req.url ?? PASTE_ROUTE, "http://dsh.internal");
        const sessionId = requiredQuery(url, "sessionId");
        const size = Number(requiredQuery(url, "size"));
        const contentLength = req.headers["content-length"];
        if (contentLength !== void 0 && Number(contentLength) !== size) {
          throw new TypeError("Content-Length does not match the declared size");
        }
        const record = await store.put(req, {
          sessionId,
          declaredBytes: size,
          declaredMediaType: req.headers["content-type"]
        });
        responseJson(res, 201, {
          ok: true,
          value: {
            imageRef: record.ref,
            absolutePath: record.path,
            mediaType: record.mediaType,
            bytes: record.bytes,
            expiresAt: record.expiresAt
          }
        });
      } catch (error) {
        requestError(res, error instanceof RangeError ? 413 : 400, "paste-image-rejected", publicMessage(error));
      }
    })();
  };
}
function policyHandler(ctx) {
  return (req, res) => {
    void (async () => {
      if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        requestError(res, 405, "method-not-allowed", "Use GET");
        return;
      }
      if (!sameOrigin(req)) {
        requestError(res, 403, "origin-rejected", "The request must originate from this DSH Web application");
        return;
      }
      try {
        const url = new URL(req.url ?? PASTE_POLICY_ROUTE, "http://dsh.internal");
        const provider = requiredQuery(url, "provider");
        const model = requiredQuery(url, "model");
        const llm = ctx.get("llm");
        let nativeImageInput = false;
        if (llm !== void 0) {
          try {
            const info = await llm.resolveModelInfo(provider, model);
            nativeImageInput = info.inputModalities?.includes("image") === true;
          } catch {
            nativeImageInput = false;
          }
        }
        responseJson(res, 200, { ok: true, value: { nativeImageInput } });
      } catch (error) {
        requestError(res, 400, "paste-policy-rejected", publicMessage(error));
      }
    })();
  };
}
function installTemporaryImageWeb(ctx, store) {
  ctx.inject(["webServer"], (webCtx) => {
    webCtx.effect(() => {
      const disposePaste = webCtx.webServer.register({ kind: "exact", path: PASTE_ROUTE, handler: pasteHandler(store) });
      const disposePolicy = webCtx.webServer.register({ kind: "exact", path: PASTE_POLICY_ROUTE, handler: policyHandler(ctx) });
      return () => {
        disposePolicy();
        disposePaste();
      };
    }, "dsh-vision: temporary image routes");
  });
}
export {
  MAX_PASTE_IMAGE_BYTES,
  PASTE_POLICY_ROUTE,
  PASTE_ROUTE,
  TEMP_IMAGE_TTL_MS,
  TemporaryImageStore,
  defaultTemporaryImageParent,
  installTemporaryImageWeb
};
