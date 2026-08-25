/** Capability-aware clipboard image references for DSH Web. */

import { useSyncExternalStore, type ReactNode } from 'react'
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { InputTriggerSource } from '@deepseek-ai/dsh-client-ui-input-trigger/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { cursorAfterReference, nextImageLabel, serializePastedPath } from './paste-reference.js'

const SOURCE = 'dsh-vision-pasted-image'
const PASTE_ROUTE = '/_dsh/dsh-vision/paste'
const PASTE_POLICY_ROUTE = '/_dsh/dsh-vision/paste-policy'
const MAX_IMAGES = 20
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MAX_BATCH_BYTES = 80 * 1024 * 1024

interface PasteRecord {
  ref: string
  label: string
  file: File
  previewUrl: string
  batch: PasteBatch
  status: 'ready' | 'uploading' | 'uploaded' | 'error'
  error?: string
  absolutePath?: string
}

interface PasteBatch {
  sessionId: string
  records: PasteRecord[]
  inflight?: Promise<void>
  unsubscribe?: () => void
}

interface PasteOccurrence {
  occurrenceId: number
  source: string
  ref: string
  offset: number
  length: number
  label: string
}

type PasteDockProps = PropsRuntime<'conversation.input.dock'> & {
  controller: PasteImageController
  remove: (occurrence: PasteOccurrence) => void
}

interface ReferenceSourceRegistry {
  registerSource(source: InputTriggerSource): () => void
}

interface ReferenceSourceRegistration {
  dispose: () => void
  owners: number
}

interface LegacyTriggerContext { inputTriggers: ReferenceSourceRegistry }
interface LegacySlashContext { slash: ReferenceSourceRegistry }

const CORDIS_ORIGINAL = Symbol.for('cordis.original')
let fallbackId = 0

function id(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  fallbackId += 1
  return `paste-${Date.now()}-${fallbackId}`
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function humanBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`
}

function registryIdentity(registry: ReferenceSourceRegistry): object {
  let current: object = registry
  while (true) {
    const original = (current as Record<symbol, unknown>)[CORDIS_ORIGINAL]
    if ((typeof original !== 'object' && typeof original !== 'function') || original === null || original === current) return current
    current = original
  }
}

function imageFiles(data: DataTransfer | null): File[] {
  if (data === null) return []
  const itemFiles = Array.from(data.items)
    .filter(item => item.kind === 'file')
    .map(item => item.getAsFile())
    .filter((file): file is File => file !== null)
  const candidates = itemFiles.length > 0 ? itemFiles : Array.from(data.files)
  return candidates.filter(file => file.type === '' || file.type.toLowerCase().startsWith('image/'))
}

function validateImages(files: readonly File[]): void {
  if (files.length > MAX_IMAGES) throw new Error(`Paste at most ${MAX_IMAGES} images at a time`)
  let total = 0
  for (const file of files) {
    if (file.size <= 0) throw new Error(`${file.name || 'clipboard image'} is empty`)
    if (file.size > MAX_IMAGE_BYTES) throw new Error(`${file.name || 'clipboard image'} exceeds ${humanBytes(MAX_IMAGE_BYTES)}`)
    total += file.size
  }
  if (total > MAX_BATCH_BYTES) throw new Error(`Pasted images exceed ${humanBytes(MAX_BATCH_BYTES)} in total`)
}

function responseBody(value: unknown): { absolutePath: string } {
  if (value === null || typeof value !== 'object') throw new Error('Image upload returned an invalid response')
  const body = value as { ok?: unknown; value?: { absolutePath?: unknown }; error?: { message?: unknown } }
  if (body.ok !== true || typeof body.value?.absolutePath !== 'string' || body.value.absolutePath === '') {
    throw new Error(typeof body.error?.message === 'string' ? body.error.message : 'Image upload failed')
  }
  return { absolutePath: body.value.absolutePath }
}

/** Owns browser files until the input reference codec serializes them. */
export class PasteImageController {
  private readonly records = new Map<string, PasteRecord>()
  private readonly listeners = new Set<() => void>()
  private revision = 0
  private replaying = false

  constructor(private readonly ctx: ClientContext) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  snapshot = (): number => this.revision

  private changed(): void {
    this.revision += 1
    for (const listener of this.listeners) listener()
  }

  private release(record: PasteRecord): void {
    this.records.delete(record.ref)
    URL.revokeObjectURL(record.previewUrl)
  }

  dispose(): void {
    for (const record of this.records.values()) URL.revokeObjectURL(record.previewUrl)
    this.records.clear()
    this.listeners.clear()
  }

  source(): InputTriggerSource {
    return {
      trigger: '@',
      name: SOURCE,
      order: 1000,
      candidates: () => Promise.resolve([]),
      onPick: () => undefined,
      codec: {
        clipboardText: ref => this.records.get(ref)?.label ?? ref,
        serialize: (ref, signal) => this.serialize(ref, signal),
      },
    }
  }

  recordsFor(occurrences: readonly PasteOccurrence[]): PasteRecord[] {
    return occurrences
      .filter(occurrence => occurrence.source === SOURCE)
      .map(occurrence => this.records.get(occurrence.ref))
      .filter((record): record is PasteRecord => record !== undefined)
  }

  private inputFor(sessionId: string) {
    const scope = this.ctx.sessions.scope(sessionId as never)
    if (scope === undefined) throw new Error('Open a live Session before pasting images')
    return this.ctx.conversation.input.for(scope)
  }

  private insertText(input: ReturnType<PasteImageController['inputFor']>, text: string, start: number, end = start): number {
    if (text === '') return start
    const snapshot = input.state.getSnapshot()
    input.setDraft(snapshot.draft.slice(0, start) + text + snapshot.draft.slice(end))
    return start + text.length
  }

  private nextLabel(file: File): string {
    return nextImageLabel(new Set([...this.records.values()].map(record => record.label)), file.name, file.type)
  }

  private insertRecords(
    sessionId: string,
    input: ReturnType<PasteImageController['inputFor']>,
    files: readonly File[],
    cursor: number,
  ): number {
    const batch: PasteBatch = { sessionId, records: [] }
    const draftBefore = input.state.getSnapshot().draft
    try {
      const prefix = input.state.getSnapshot().draft.slice(0, cursor)
      if (prefix !== '' && !/\s$/u.test(prefix)) cursor = this.insertText(input, ' ', cursor)
      for (const file of files) {
        const ref = id()
        const label = this.nextLabel(file)
        const record: PasteRecord = {
          ref,
          label,
          file,
          previewUrl: URL.createObjectURL(file),
          batch,
          status: 'ready',
        }
        batch.records.push(record)
        this.records.set(ref, record)
        const snapshot = input.state.getSnapshot()
        const accepted = input.insertReference({
          source: SOURCE,
          ref,
          label,
          clipboardText: label,
        }, { start: cursor, end: cursor, draftRev: snapshot.draftRev })
        if (!accepted) throw new Error('The composer changed before pasted images could be inserted')
        const nextCursor = cursorAfterReference(input.state.getSnapshot(), SOURCE, ref)
        if (nextCursor === undefined) throw new Error('The composer did not retain the pasted image reference')
        cursor = nextCursor
      }
      batch.unsubscribe = input.state.subscribe(() => {
        const alive = new Set(input.state.getSnapshot().occurrences
          .filter(occurrence => occurrence.source === SOURCE)
          .map(occurrence => occurrence.ref))
        let changed = false
        for (const record of batch.records) {
          if (alive.has(record.ref) || batch.inflight !== undefined || !this.records.has(record.ref)) continue
          this.release(record)
          changed = true
        }
        if (batch.records.every(record => !this.records.has(record.ref)) && batch.inflight === undefined) {
          batch.unsubscribe?.()
          batch.unsubscribe = undefined
        }
        if (changed) this.changed()
      })
      this.changed()
      return cursor
    } catch (error) {
      input.setDraft(draftBefore)
      for (const record of batch.records) this.release(record)
      throw error
    }
  }

  private takeoverPaste(sessionId: string, target: HTMLTextAreaElement, files: readonly File[], text: string): void {
    const input = this.inputFor(sessionId)
    const snapshot = input.state.getSnapshot()
    if (snapshot.phase !== 'plain') return
    try {
      let cursor = Math.max(0, Math.min(target.selectionStart ?? snapshot.draft.length, snapshot.draft.length))
      const end = Math.max(cursor, Math.min(target.selectionEnd ?? cursor, snapshot.draft.length))
      cursor = this.insertText(input, text, cursor, end)
      cursor = this.insertRecords(sessionId, input, files, cursor)
      requestAnimationFrame(() => {
        target.focus({ preventScroll: true })
        target.setSelectionRange(cursor, cursor)
      })
    } catch (error) {
      input.notify('error', message(error))
    }
  }

  private replayPaste(target: HTMLTextAreaElement, files: readonly File[], text: string): boolean {
    try {
      const data = new DataTransfer()
      for (const file of files) data.items.add(file)
      if (text !== '') data.setData('text/plain', text)
      const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true } as ClipboardEventInit)
      if (event.clipboardData === null || event.clipboardData.files.length === 0) return false
      this.replaying = true
      try { target.dispatchEvent(event) } finally { this.replaying = false }
      return true
    } catch {
      return false
    }
  }

  private async currentSelection(sessionId: string): Promise<{ provider: string; model: string } | undefined> {
    const connection = this.ctx.get('connection') as { api?: { sessions?: {
      models(request: { sessionId: string }): Promise<{ result: { ok: boolean; value?: { current?: { provider?: string; model?: string } | null } } }>
    } } } | undefined
    try {
      const response = await connection?.api?.sessions?.models({ sessionId })
      const current = response?.result.value?.current
      if (response?.result.ok !== true || current === null || typeof current?.provider !== 'string' || typeof current.model !== 'string') return undefined
      return { provider: current.provider, model: current.model }
    } catch {
      return undefined
    }
  }

  private async nativeImageInput(sessionId: string): Promise<boolean> {
    const selection = await this.currentSelection(sessionId)
    if (selection === undefined) return false
    try {
      const query = new URLSearchParams(selection)
      const response = await fetch(`${PASTE_POLICY_ROUTE}?${query.toString()}`, { cache: 'no-store' })
      if (!response.ok) return false
      const body = await response.json() as { ok?: boolean; value?: { nativeImageInput?: boolean } }
      return body.ok === true && body.value?.nativeImageInput === true
    } catch {
      return false
    }
  }

  handlePaste(event: ClipboardEvent): boolean {
    if (this.replaying) return false
    const files = imageFiles(event.clipboardData)
    if (files.length === 0) return false
    const target = event.target
    if (!(target instanceof HTMLTextAreaElement) || target.closest('[data-composer-card]') === null) return false
    const sessionId = this.ctx.sessions.list.getSnapshot().current
    if (sessionId === undefined) return false

    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation()
    const input = this.inputFor(String(sessionId))
    try {
      validateImages(files)
    } catch (error) {
      input.notify('error', message(error))
      return true
    }
    const text = (event.clipboardData?.getData('text/plain') ?? '').replaceAll('\uFFFC', '')
    void (async () => {
      if (await this.nativeImageInput(String(sessionId)) && this.replayPaste(target, files, text)) return
      this.takeoverPaste(String(sessionId), target, files, text)
    })()
    return true
  }

  remove(sessionId: string, occurrence: PasteOccurrence): void {
    const record = this.records.get(occurrence.ref)
    if (record === undefined || record.batch.inflight !== undefined) return
    const input = this.inputFor(sessionId)
    const snapshot = input.state.getSnapshot()
    if (snapshot.phase !== 'plain') return
    const current = snapshot.occurrences.find(candidate =>
      candidate.source === SOURCE && candidate.occurrenceId === occurrence.occurrenceId && candidate.ref === occurrence.ref)
    if (current === undefined) return
    const accepted = (input as typeof input & {
      insertText(text: string, span: { start: number; end: number; draftRev: number }): boolean
    }).insertText('', {
      start: current.offset,
      end: current.offset + current.length,
      draftRev: snapshot.draftRev,
    })
    if (!accepted) return
    this.release(record)
    this.changed()
  }

  private async upload(batch: PasteBatch, signal: AbortSignal): Promise<void> {
    if (batch.inflight !== undefined) return batch.inflight
    const pending = batch.records.filter(record => this.records.get(record.ref) === record && record.absolutePath === undefined)
    if (pending.length === 0) return
    const task = (async () => {
      try {
        for (const record of pending) {
          if (signal.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError')
          record.status = 'uploading'
          record.error = undefined
          this.changed()
          try {
            const query = new URLSearchParams({ sessionId: batch.sessionId, size: String(record.file.size) })
            const response = await fetch(`${PASTE_ROUTE}?${query.toString()}`, {
              method: 'POST',
              headers: { 'Content-Type': record.file.type || 'application/octet-stream' },
              body: record.file,
              signal,
            })
            const body = responseBody(await response.json())
            if (!response.ok) throw new Error('Image upload failed')
            record.absolutePath = body.absolutePath
            record.status = 'uploaded'
          } catch (error) {
            record.status = 'error'
            record.error = message(error)
            throw error
          } finally {
            this.changed()
          }
        }
      } finally {
        batch.inflight = undefined
        this.changed()
      }
    })()
    batch.inflight = task
    return task
  }

  private async serialize(ref: string, signal: AbortSignal): Promise<string> {
    const record = this.records.get(ref)
    if (record === undefined) throw new Error('Pasted image is no longer available in this browser tab')
    await this.upload(record.batch, signal)
    if (record.absolutePath === undefined) throw new Error('Pasted image was not accepted by the temporary image store')
    return serializePastedPath(record.absolutePath)
  }
}

export function PasteImageDock(props: PasteDockProps): ReactNode {
  useSyncExternalStore(props.controller.subscribe, props.controller.snapshot)
  const occurrences = props.input.occurrences.filter(occurrence => occurrence.source === SOURCE)
  if (occurrences.length === 0) return null
  return <div className="dshv-pasteDock" role="status" aria-label="Pasted images">
    <div className="dshv-pastePanel">
      {occurrences.map((occurrence) => {
        const record = props.controller.recordsFor([occurrence])[0]
        if (record === undefined) return null
        const detail = record.status === 'uploading' ? 'Uploading…'
          : record.status === 'uploaded' ? 'Ready'
            : record.status === 'error' ? record.error ?? 'Upload failed'
              : humanBytes(record.file.size)
        return <div className="dshv-pasteItem" data-status={record.status} key={occurrence.occurrenceId}>
          <img className="dshv-pastePreview" src={record.previewUrl} alt="" />
          <span className="dshv-pasteMeta">
            <strong title={record.label}>{record.label}</strong>
            <small title={record.error}>{detail}</small>
          </span>
          <button
            type="button"
            className="dshv-pasteRemove"
            aria-label={`Remove ${record.label}`}
            disabled={props.input.phase !== 'plain' || record.status === 'uploading'}
            onClick={() => { props.remove(occurrence) }}
          >×</button>
        </div>
      })}
    </div>
  </div>
}

/** Install paste capture, reference serialization, and a composer-aligned preview dock. */
export function installPasteImages(ctx: ClientContext): void {
  const controller = new PasteImageController(ctx)
  const registered = new WeakMap<object, ReferenceSourceRegistration>()
  const register = (scope: ClientContext, registry: ReferenceSourceRegistry): void => {
    scope.effect(() => {
      const identity = registryIdentity(registry)
      let registration = registered.get(identity)
      if (registration === undefined) {
        registration = { dispose: registry.registerSource(controller.source()), owners: 0 }
        registered.set(identity, registration)
      }
      registration.owners += 1
      return () => {
        if (registered.get(identity) !== registration) return
        registration.owners -= 1
        if (registration.owners > 0) return
        registered.delete(identity)
        registration.dispose()
      }
    }, 'dsh-vision: pasted image reference codec')
  }
  ctx.inject(['slash'], scope => { register(scope, (scope as unknown as LegacySlashContext).slash) })
  ctx.inject(['inputTriggers'], scope => { register(scope, (scope as unknown as LegacyTriggerContext).inputTriggers) })
  ctx.effect(() => {
    const listener = (event: ClipboardEvent): void => { controller.handlePaste(event) }
    document.addEventListener('paste', listener, true)
    return () => {
      document.removeEventListener('paste', listener, true)
      controller.dispose()
    }
  }, 'dsh-vision: clipboard image capture')
  ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock',
    id: 'dsh-vision-pasted-images',
    order: 6,
    inject: sessionId => ({
      controller,
      remove: (occurrence: PasteOccurrence) => { controller.remove(String(sessionId), occurrence) },
    }),
  }, PasteImageDock))
}

export const pasteStyles = `
.dshv-pasteDock { box-sizing: border-box; width: calc(100% - var(--dsh-composer-side-clearance) - var(--dsh-composer-side-clearance) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset)); max-width: calc(var(--dsh-composer-card-max-width) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset)); margin: 0 auto calc(0px - var(--dsh-composer-stack-gap) - 3px); padding: 0 var(--dsh-composer-dock-inset); flex: none; }
.dshv-pastePanel { display: flex; flex-wrap: wrap; gap: 8px; width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid var(--dsw-alias-border-l1); border-bottom: 0; border-radius: 12px 12px 0 0; background: var(--dsw-specific-tip); }
.dshv-pasteItem { display: grid; grid-template-columns: 44px minmax(80px, 132px) 24px; align-items: center; gap: 8px; min-width: 0; min-height: 48px; padding: 4px; border-radius: 7px; background: var(--dsw-alias-bg-layer-1); }
.dshv-pasteItem[data-status="error"] { box-shadow: inset 0 0 0 1px var(--dsw-alias-state-error-primary); }
.dshv-pastePreview { width: 44px; height: 44px; object-fit: cover; border-radius: 5px; background: var(--dsw-alias-bg-layer-2); }
.dshv-pasteMeta { min-width: 0; display: grid; gap: 2px; }
.dshv-pasteMeta strong, .dshv-pasteMeta small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshv-pasteMeta strong { font-size: 12px; line-height: 18px; font-weight: 500; color: var(--dsw-alias-label-primary); }
.dshv-pasteMeta small { font-size: 10px; line-height: 14px; color: var(--dsw-alias-label-tertiary); }
.dshv-pasteItem[data-status="error"] .dshv-pasteMeta small { color: var(--dsw-alias-state-error-primary); }
.dshv-pasteRemove { width: 24px; height: 24px; padding: 0; border: 0; border-radius: 5px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 18px; line-height: 24px; cursor: pointer; }
.dshv-pasteRemove:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dshv-pasteRemove:disabled { opacity: .4; cursor: default; }
`
