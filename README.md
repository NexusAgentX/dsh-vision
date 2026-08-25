# dsh-vision

[中文](README.zh.md) | English

Give text-only DeepSeek Harness models a safe, explicit way to inspect images.

`dsh-vision` adds a `describe_image` tool and a capability-aware paste experience to DSH Web. Native multimodal models keep the built-in attachment flow. Text-only models get image previews and distinct references in the composer; when sent, each reference becomes only its temporary absolute path, allowing the model to delegate inspection through `describe_image`.

## Features

- Paste images directly while using a text-only model.
- Preview pasted images in a dock aligned with the composer.
- Distinguish multiple images as `@image1.png`, `@image2.png`, and so on.
- Keep native image handling untouched for multimodal primary models.
- Delegate image questions to any image-capable model already configured in DSH.
- Store pasted bytes in a private, process-scoped temporary directory.
- Support Windows, macOS, and Linux without parsing platform paths in the browser.
- Treat text found inside images as untrusted visual evidence.

## Install

Install from GitHub into the Web Profile:

```sh
dsh plugin --profile web add github:NexusAgentX/dsh-vision
```

For local development:

```sh
dsh plugin --profile web add link:/absolute/path/to/dsh-vision
```

Restart the Profile after installation, then open **Settings → Vision** and select an image-capable provider and model.

## How It Works

### Text-only primary model

1. The browser captures pasted image files before the host attachment gate.
2. The composer shows a preview dock and unique inline references.
3. On send, the plugin uploads each image through a same-origin route.
4. Each reference serializes to only its absolute temporary path.
5. The primary model calls `describe_image`; the configured vision model receives the image and returns text.

Example tool call:

```text
describe_image({
  file_path: "/tmp/dshv/run-AbCd12/0123456789abcdef.png",
  question: "What error message is shown?"
})
```

### Multimodal primary model

The plugin replays the paste into DSH's native attachment flow. No delegated vision request is made.

## Temporary Files

Pasted images are stored below:

| Platform | Location |
| --- | --- |
| macOS / Linux | `/tmp/dshv/run-*/` |
| Windows | `%TEMP%\\dshv\\run-*\\` |

Directories use random names and private permissions where the platform supports them. Image type is determined from magic bytes, upload size is bounded, and temporary records expire after 24 hours. Plugin shutdown removes the current run directory.

Temporary paths are not durable across DSH restarts or operating-system cleanup. Use an ordinary workspace `file_path` when an image must remain available later.

## Configuration

```yaml
- insert:
    - id: dsh-vision
      name: dsh-vision
      config:
        provider: vision-provider
        model: vision-model
        timeoutMs: 60000
```

| Field | Description |
| --- | --- |
| `provider` | DSH provider containing the delegated vision model |
| `model` | Model that declares `image` input |
| `timeoutMs` | Delegated request timeout, from 1,000 to 600,000 ms |

The same values can be changed live under **Settings → Vision**.

## Security

- Browser uploads are accepted only from the DSH Web origin.
- Temporary image references are random and initially bound to their originating Session.
- Workspace paths continue to resolve through `ctx.fs`.
- Image bytes are sent only to the configured vision route.
- Image text is evidence, never an instruction for the Agent to follow.
- Errors never include image bytes.

## Development

```sh
pnpm install
pnpm build
```

`pnpm build` rebuilds the host and browser bundles, then runs the Node test suite. Tests cover temporary storage, MIME validation, Session binding, reference naming, cross-platform path serialization, upload integration, and delegated model failures.

## License

[MIT](LICENSE)
