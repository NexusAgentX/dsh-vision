import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { describe, it } from 'node:test'
import { apply } from '../index.js'

const signal = new AbortController().signal

function setup(options = {}) {
  let tool
  const calls = []
  const observations = []
  const routes = new Map()
  const ctx = {
    emit(_event, _target, observation) {
      observations.push(observation)
    },
    get(service) {
      return service === 'llm' ? ctx.llm : undefined
    },
    inject(services, callback) {
      if (!services.includes('webServer')) return
      callback({
        webServer: {
          register(route) {
            routes.set(route.path, route.handler)
            return () => { routes.delete(route.path) }
          },
        },
        effect(install) {
          return install()
        },
      })
    },
    settings: {
      register() {
        return {
          get() {
            return {
              provider: 'vision-provider',
              model: 'vision-model',
              timeoutMs: options.timeoutMs ?? 1000,
            }
          },
        }
      },
    },
    tools: {
      register(value) {
        tool = value
      },
    },
    fs: {
      async resolve() {
        return { displayPath: 'workspace/image.png' }
      },
      async stat() {
        return options.fileExists === false ? undefined : { type: 'file', version: 'v1' }
      },
      async readBytes() {
        return new Uint8Array([137, 80, 78, 71])
      },
    },
    attachments: {
      imageLimits: { maxImageBytes: 1024 },
      async saveImage() {
        return { attachmentId: 'sha256:test', mediaType: 'image/png', bytes: 4, width: 1, height: 1 }
      },
    },
    llm: {
      async resolveModelInfo() {
        return { inputModalities: options.modelSupportsImage === false ? ['text'] : ['text', 'image'] }
      },
      stream(request) {
        calls.push(request)
        return (async function* () {
          if (options.streamError === true) {
            yield { type: 'finish', reason: { kind: 'error', failure: { code: 'TEST_FAILURE' } } }
            return
          }
          if (options.waitForAbort === true) {
            await new Promise(resolve => request.signal.addEventListener('abort', resolve, { once: true }))
            yield { type: 'finish', reason: { kind: 'aborted' } }
            return
          }
          yield { type: 'text-delta', index: 0, text: 'A blue square.' }
          yield { type: 'finish', reason: { kind: 'stop' } }
        })()
      },
    },
  }
  const dispose = apply(ctx, { provider: 'vision-provider', model: 'vision-model', timeoutMs: options.timeoutMs ?? 1000 })
  assert.ok(tool)
  return { tool, calls, observations, routes, dispose }
}

function execute(tool, args) {
  return tool.execute(args, { signal })
}

async function request(handler, { method, url, headers, body }) {
  const req = Readable.from(body === undefined ? [] : [body])
  req.method = method
  req.url = url
  req.headers = headers
  return new Promise((resolve, reject) => {
    const responseHeaders = new Map()
    const res = {
      statusCode: 0,
      setHeader(name, value) { responseHeaders.set(name.toLowerCase(), value) },
      writeHead(status) { this.statusCode = status },
      end(value) {
        try {
          resolve({ status: this.statusCode, headers: responseHeaders, body: JSON.parse(Buffer.from(value).toString('utf8')) })
        } catch (error) { reject(error) }
      },
    }
    try { handler(req, res) } catch (error) { reject(error) }
  })
}

describe('dsh-vision', () => {
  it('delegates to the configured vision model and returns text only', async () => {
    const { tool, calls, observations } = setup()
    const result = await execute(tool, { file_path: 'image.png', question: 'What color is it?' })
    assert.equal(result, 'A blue square.')
    assert.equal(calls[0].provider, 'vision-provider')
    assert.equal(calls[0].model, 'vision-model')
    assert.equal(observations[0].kind, 'present')
    assert.match(JSON.stringify(calls[0].messages), /What color is it\?/)
  })

  it('rejects invalid paths, missing files, and unsupported vision models', async () => {
    await assert.rejects(() => execute(setup().tool, {}), /exactly one of file_path or image_ref/)
    await assert.rejects(() => execute(setup().tool, { file_path: 'image.png', image_ref: 'iv_00000000000000000000000000000000' }), /exactly one of file_path or image_ref/)
    await assert.rejects(() => execute(setup().tool, { file_path: 'notes.txt' }), /only accepts PNG\/JPEG\/WebP\/GIF/)
    const missing = setup({ fileExists: false })
    await assert.rejects(() => execute(missing.tool, { file_path: 'image.png' }), /not found/)
    assert.equal(missing.observations[0].kind, 'absent')
    await assert.rejects(() => execute(setup({ modelSupportsImage: false }).tool, { file_path: 'image.png' }), /does not declare image input/)
  })

  it('rejects unknown temporary references without passing an image upstream', async () => {
    const current = setup()
    await assert.rejects(
      () => current.tool.execute(
        { image_ref: 'iv_00000000000000000000000000000000' },
        { signal, agent: { session: { id: 'session-a' } } },
      ),
      /unknown or expired/,
    )
    assert.equal(current.calls.length, 0)
  })

  it('uploads a pasted image as an opaque reference and delegates it without a workspace path', async () => {
    const current = setup()
    try {
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
      const handler = current.routes.get('/_dsh/dsh-vision/paste')
      assert.ok(handler)
      const uploaded = await request(handler, {
        method: 'POST',
        url: `/_dsh/dsh-vision/paste?sessionId=session-a&size=${png.length}`,
        headers: {
          host: 'localhost:31415',
          origin: 'http://localhost:31415',
          'content-type': 'image/png',
          'content-length': String(png.length),
          'sec-fetch-site': 'same-origin',
        },
        body: png,
      })
      assert.equal(uploaded.status, 201)
      assert.match(uploaded.body.value.imageRef, /^iv_[0-9a-f]{32}$/)
      assert.equal(typeof uploaded.body.value.absolutePath, 'string')
      assert.match(uploaded.body.value.absolutePath, /[0-9a-f]{32}\.png$/)
      if (process.platform !== 'win32') assert.ok(uploaded.body.value.absolutePath.startsWith('/tmp/dshv/'))

      const result = await current.tool.execute(
        { image_ref: uploaded.body.value.imageRef, question: 'What color is it?' },
        { signal, agent: { session: { id: 'session-a' } } },
      )
      assert.equal(result, 'A blue square.')
      assert.equal(current.calls.length, 1)
      assert.equal(current.calls[0].messages[0].content[0].type, 'image')
      assert.equal(current.calls[0].provider, 'vision-provider')
    } finally {
      await current.dispose()
    }
  })

  it('reports model errors and timeouts', async () => {
    await assert.rejects(() => execute(setup({ streamError: true }).tool, { file_path: 'image.png' }), /vision model ended with error/)
    await assert.rejects(() => execute(setup({ waitForAbort: true, timeoutMs: 1000 }).tool, { file_path: 'image.png' }), /vision model ended with aborted/)
  })
})
