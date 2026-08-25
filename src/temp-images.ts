/** Cross-platform, process-scoped storage for images pasted into DSH Web. */

import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, open, readFile, rename, rm, stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type { LlmRuntime } from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-host-webserver'

export const PASTE_ROUTE = '/_dsh/dsh-vision/paste'
export const PASTE_POLICY_ROUTE = '/_dsh/dsh-vision/paste-policy'
export const MAX_PASTE_IMAGE_BYTES = 20 * 1024 * 1024
export const TEMP_IMAGE_TTL_MS = 24 * 60 * 60 * 1000

const REF_PATTERN = /^iv_[0-9a-f]{32}$/u
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000

interface ImageFormat {
  mediaType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
  extension: '.png' | '.jpg' | '.gif' | '.webp'
}

export interface StoredImage {
  ref: string
  sessionId: string
  path: string
  mediaType: ImageFormat['mediaType']
  bytes: number
  sha256: string
  createdAt: number
  expiresAt: number
}

export interface TemporaryImageStoreOptions {
  parent?: string
  maxBytes?: number
  ttlMs?: number
}

/** Prefer the short POSIX temp spelling while respecting Windows' per-user temp root. */
export function defaultTemporaryImageParent(): string {
  return join(process.platform === 'win32' ? tmpdir() : '/tmp', 'dshv')
}

function imageFormat(header: Uint8Array): ImageFormat | undefined {
  if (header.length >= 8
    && header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47
    && header[4] === 0x0d && header[5] === 0x0a && header[6] === 0x1a && header[7] === 0x0a) {
    return { mediaType: 'image/png', extension: '.png' }
  }
  if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return { mediaType: 'image/jpeg', extension: '.jpg' }
  }
  if (header.length >= 6
    && header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x38
    && (header[4] === 0x37 || header[4] === 0x39) && header[5] === 0x61) {
    return { mediaType: 'image/gif', extension: '.gif' }
  }
  if (header.length >= 12
    && header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46
    && header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50) {
    return { mediaType: 'image/webp', extension: '.webp' }
  }
  return undefined
}

function normalizeDeclaredMediaType(value: string | undefined): string | undefined {
  const mediaType = value?.split(';', 1)[0]?.trim().toLowerCase()
  if (mediaType === 'image/jpg') return 'image/jpeg'
  if (mediaType === '' || mediaType === 'application/octet-stream') return undefined
  return mediaType
}

function errorCode(error: unknown): string | undefined {
  return error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : undefined
}

async function removeWithRetry(path: string, recursive = false): Promise<void> {
  const delays = [0, 50, 150, 450]
  for (const [index, delay] of delays.entries()) {
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay))
    try {
      await rm(path, { force: true, recursive })
      return
    } catch (error) {
      if (index === delays.length - 1 || !['EBUSY', 'EPERM', 'ENOTEMPTY'].includes(errorCode(error) ?? '')) throw error
    }
  }
}

/** Owns opaque image references and never exposes temporary filesystem paths. */
export class TemporaryImageStore {
  private readonly records = new Map<string, StoredImage>()
  private readonly parent: string
  private readonly maxBytes: number
  private readonly ttlMs: number
  private rootPromise: Promise<string> | undefined
  private readonly cleanupTimer: ReturnType<typeof setInterval>
  private disposed = false

  constructor(options: TemporaryImageStoreOptions = {}) {
    this.parent = options.parent ?? defaultTemporaryImageParent()
    this.maxBytes = options.maxBytes ?? MAX_PASTE_IMAGE_BYTES
    this.ttlMs = options.ttlMs ?? TEMP_IMAGE_TTL_MS
    this.cleanupTimer = setInterval(() => { void this.cleanupExpired() }, CLEANUP_INTERVAL_MS)
    this.cleanupTimer.unref?.()
  }

  private async createRoot(): Promise<string> {
    await mkdir(this.parent, { recursive: true, mode: 0o700 })
    return mkdtemp(join(this.parent, 'run-'))
  }

  private root(): Promise<string> {
    this.rootPromise ??= this.createRoot()
    return this.rootPromise
  }

  async put(
    chunks: AsyncIterable<Uint8Array | string>,
    input: { sessionId: string; declaredBytes: number; declaredMediaType?: string },
  ): Promise<StoredImage> {
    if (this.disposed) throw new Error('temporary image store is closed')
    if (input.sessionId.trim() === '' || input.sessionId.length > 512) throw new TypeError('sessionId is invalid')
    if (!Number.isSafeInteger(input.declaredBytes) || input.declaredBytes < 1) {
      throw new TypeError('declaredBytes must be a positive safe integer')
    }
    if (input.declaredBytes > this.maxBytes) throw new RangeError(`image exceeds the ${this.maxBytes}-byte limit`)

    const root = await this.root()
    const id = randomUUID().replaceAll('-', '')
    const ref = `iv_${id}`
    const staging = join(root, `.${id}.partial`)
    const handle = await open(staging, 'wx', 0o600)
    const hash = createHash('sha256')
    let received = 0
    let header = Buffer.alloc(0)
    try {
      for await (const raw of chunks) {
        const chunk = typeof raw === 'string' ? Buffer.from(raw) : Buffer.from(raw)
        received += chunk.length
        if (received > input.declaredBytes || received > this.maxBytes) {
          throw new RangeError('image body exceeds its declared size')
        }
        if (header.length < 16) header = Buffer.concat([header, chunk.subarray(0, 16 - header.length)])
        hash.update(chunk)
        await handle.write(chunk)
      }
      if (received !== input.declaredBytes) {
        throw new Error(`image body size mismatch: expected ${input.declaredBytes}, received ${received}`)
      }
      const format = imageFormat(header)
      if (format === undefined) throw new TypeError('unsupported or invalid image data')
      const declared = normalizeDeclaredMediaType(input.declaredMediaType)
      if (declared !== undefined && declared !== format.mediaType) {
        throw new TypeError(`declared media type ${declared} does not match ${format.mediaType}`)
      }
      await handle.sync()
      await handle.close()
      const finalPath = join(root, `${id}${format.extension}`)
      await rename(staging, finalPath)
      const createdAt = Date.now()
      const record: StoredImage = Object.freeze({
        ref,
        sessionId: input.sessionId,
        path: finalPath,
        mediaType: format.mediaType,
        bytes: received,
        sha256: hash.digest('hex'),
        createdAt,
        expiresAt: createdAt + this.ttlMs,
      })
      this.records.set(ref, record)
      return record
    } catch (error) {
      await handle.close().catch(() => {})
      await removeWithRetry(staging).catch(() => {})
      throw error
    }
  }

  async read(ref: string, sessionId: string | undefined): Promise<{ data: Uint8Array; record: StoredImage }> {
    if (!REF_PATTERN.test(ref)) throw new TypeError('invalid image_ref')
    const record = this.records.get(ref)
    if (record === undefined) throw new Error('image_ref is unknown or expired')
    if (sessionId === undefined || record.sessionId !== sessionId) throw new Error('image_ref does not belong to this Session')
    if (record.expiresAt <= Date.now()) {
      this.records.delete(ref)
      await removeWithRetry(record.path).catch(() => {})
      throw new Error('image_ref has expired')
    }
    const info = await stat(record.path)
    if (!info.isFile() || info.size !== record.bytes || info.size > this.maxBytes) {
      throw new Error('temporary image failed integrity validation')
    }
    return { data: new Uint8Array(await readFile(record.path)), record }
  }

  async cleanupExpired(now = Date.now()): Promise<void> {
    const expired = [...this.records.values()].filter(record => record.expiresAt <= now)
    for (const record of expired) {
      this.records.delete(record.ref)
      await removeWithRetry(record.path).catch(() => {})
    }
  }

  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    clearInterval(this.cleanupTimer)
    this.records.clear()
    const root = await this.rootPromise?.catch(() => undefined)
    if (root !== undefined) await removeWithRetry(root, true).catch(() => {})
  }
}

type JsonBody = { ok: true; value: Record<string, unknown> } | { ok: false; error: { code: string; message: string } }

function responseJson(res: ServerResponse, status: number, body: JsonBody): void {
  const bytes = Buffer.from(JSON.stringify(body))
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Content-Length', String(bytes.length))
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  res.writeHead(status)
  res.end(bytes)
}

function requestError(res: ServerResponse, status: number, code: string, message: string): void {
  responseJson(res, status, { ok: false, error: { code, message } })
}

function sameOrigin(req: IncomingMessage): boolean {
  const fetchSite = req.headers['sec-fetch-site']
  if (fetchSite === 'cross-site') return false
  const origin = req.headers.origin
  if (origin === undefined) return fetchSite === 'same-origin' || fetchSite === 'same-site' || fetchSite === 'none'
  const host = req.headers.host
  if (host === undefined) return false
  try {
    const parsed = new URL(origin)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.host === host
  } catch {
    return false
  }
}

function requiredQuery(url: URL, key: string): string {
  const values = url.searchParams.getAll(key)
  if (values.length !== 1 || values[0] === undefined || values[0] === '') throw new TypeError(`${key} is required exactly once`)
  return values[0]
}

function publicMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function pasteHandler(store: TemporaryImageStore): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    void (async () => {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        requestError(res, 405, 'method-not-allowed', 'Use POST')
        return
      }
      if (!sameOrigin(req)) {
        requestError(res, 403, 'origin-rejected', 'The request must originate from this DSH Web application')
        return
      }
      try {
        const url = new URL(req.url ?? PASTE_ROUTE, 'http://dsh.internal')
        const sessionId = requiredQuery(url, 'sessionId')
        const size = Number(requiredQuery(url, 'size'))
        const contentLength = req.headers['content-length']
        if (contentLength !== undefined && Number(contentLength) !== size) {
          throw new TypeError('Content-Length does not match the declared size')
        }
        const record = await store.put(req, {
          sessionId,
          declaredBytes: size,
          declaredMediaType: req.headers['content-type'],
        })
        responseJson(res, 201, {
          ok: true,
          value: {
            imageRef: record.ref,
            absolutePath: record.path,
            mediaType: record.mediaType,
            bytes: record.bytes,
            expiresAt: record.expiresAt,
          },
        })
      } catch (error) {
        requestError(res, error instanceof RangeError ? 413 : 400, 'paste-image-rejected', publicMessage(error))
      }
    })()
  }
}

function policyHandler(ctx: Context): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    void (async () => {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET')
        requestError(res, 405, 'method-not-allowed', 'Use GET')
        return
      }
      if (!sameOrigin(req)) {
        requestError(res, 403, 'origin-rejected', 'The request must originate from this DSH Web application')
        return
      }
      try {
        const url = new URL(req.url ?? PASTE_POLICY_ROUTE, 'http://dsh.internal')
        const provider = requiredQuery(url, 'provider')
        const model = requiredQuery(url, 'model')
        const llm = ctx.get('llm') as LlmRuntime | undefined
        let nativeImageInput = false
        if (llm !== undefined) {
          try {
            const info = await llm.resolveModelInfo(provider, model)
            nativeImageInput = info.inputModalities?.includes('image') === true
          } catch {
            nativeImageInput = false
          }
        }
        responseJson(res, 200, { ok: true, value: { nativeImageInput } })
      } catch (error) {
        requestError(res, 400, 'paste-policy-rejected', publicMessage(error))
      }
    })()
  }
}

/** Mount plugin-owned same-origin routes when the optional Web server is present. */
export function installTemporaryImageWeb(ctx: Context, store: TemporaryImageStore): void {
  ctx.inject(['webServer'], webCtx => {
    webCtx.effect(() => {
      const disposePaste = webCtx.webServer.register({ kind: 'exact', path: PASTE_ROUTE, handler: pasteHandler(store) })
      const disposePolicy = webCtx.webServer.register({ kind: 'exact', path: PASTE_POLICY_ROUTE, handler: policyHandler(ctx) })
      return () => {
        disposePolicy()
        disposePaste()
      }
    }, 'dsh-vision: temporary image routes')
  })
}
