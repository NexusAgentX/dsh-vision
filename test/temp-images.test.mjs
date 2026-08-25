import assert from 'node:assert/strict'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { defaultTemporaryImageParent, TemporaryImageStore } from '../lib/temp-images.js'
import { cursorAfterReference, nextImageLabel, serializePastedPath } from '../lib/paste-reference.js'

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])

async function* chunks(value) {
  yield value.subarray(0, 5)
  yield value.subarray(5)
}

describe('TemporaryImageStore', () => {
  it('uses a short platform-native temporary root', () => {
    const parent = defaultTemporaryImageParent()
    assert.ok(parent.endsWith(process.platform === 'win32' ? '\\dshv' : '/dshv'))
    if (process.platform !== 'win32') assert.equal(parent, '/tmp/dshv')
  })

  it('stores images under the platform temp root and resolves opaque Session-bound references', async () => {
    const parent = await mkdtemp(join(tmpdir(), 'dsh-vision-test-'))
    const store = new TemporaryImageStore({ parent, maxBytes: 1024, ttlMs: 1000 })
    try {
      const record = await store.put(chunks(png), {
        sessionId: 'session-a',
        declaredBytes: png.length,
        declaredMediaType: 'image/png',
      })
      assert.match(record.ref, /^iv_[0-9a-f]{32}$/)
      assert.equal(record.mediaType, 'image/png')
      assert.equal(record.bytes, png.length)
      assert.ok(record.path.startsWith(parent))
      const loaded = await store.read(record.ref, 'session-a')
      assert.deepEqual([...loaded.data], [...png])
      await assert.rejects(() => store.read(record.ref, 'session-b'), /does not belong/)
    } finally {
      await store.dispose()
      await rm(parent, { recursive: true, force: true })
    }
  })

  it('rejects invalid content and removes expired files', async () => {
    const parent = await mkdtemp(join(tmpdir(), 'dsh-vision-test-'))
    const store = new TemporaryImageStore({ parent, maxBytes: 1024, ttlMs: 1 })
    try {
      await assert.rejects(
        () => store.put(chunks(png), {
          sessionId: 'session-a',
          declaredBytes: png.length,
          declaredMediaType: 'image/jpeg',
        }),
        /does not match/,
      )
      const record = await store.put(chunks(png), {
        sessionId: 'session-a',
        declaredBytes: png.length,
        declaredMediaType: 'image/png',
      })
      await store.cleanupExpired(record.expiresAt)
      await assert.rejects(() => stat(record.path), /ENOENT/)
      await assert.rejects(() => store.read(record.ref, 'session-a'), /unknown or expired/)
    } finally {
      await store.dispose()
      await rm(parent, { recursive: true, force: true })
    }
  })
})

describe('pasted image references', () => {
  it('allocates distinct display labels with the source image format', () => {
    const used = new Set()
    const first = nextImageLabel(used, 'image.png', 'image/png')
    used.add(first)
    const second = nextImageLabel(used, 'another.png', 'image/png')
    used.add(second)
    const third = nextImageLabel(used, 'photo.jpeg', 'image/jpeg')
    assert.deepEqual([first, second, third], ['image1.png', 'image2.png', 'image1.jpg'])
  })

  it('advances past the complete chip and its separator', () => {
    const snapshot = {
      draft: 'before @image1.png after',
      occurrences: [{ source: 'vision', ref: 'one', offset: 7, length: 11 }],
    }
    assert.equal(cursorAfterReference(snapshot, 'vision', 'one'), 19)
    assert.equal(cursorAfterReference(snapshot, 'vision', 'missing'), undefined)
  })

  it('serializes only the absolute path', () => {
    const path = String.raw`C:\Users\Example\AppData\Local\Temp\dshv\run-a\image.png`
    assert.equal(serializePastedPath(path), path)
    assert.equal(serializePastedPath('/tmp/dshv/run-a/image.png'), '/tmp/dshv/run-a/image.png')
  })
})
