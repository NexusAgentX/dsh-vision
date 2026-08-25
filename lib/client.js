window.__ModuleLoader__.load({ id: "dsh-vision", factory: (require) => { var module = { exports: {} }; var exports = module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var import_react2 = require("react");

// src/remote-contract.ts
var objectSchema = (value) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new TypeError("expected object");
  return value;
};
var number = (value) => {
  if (!Number.isSafeInteger(value)) throw new TypeError("expected integer");
  return value;
};
var text = (value) => {
  if (typeof value !== "string") throw new TypeError("expected string");
  return value;
};
var arrayOf = (value, item) => {
  if (!Array.isArray(value)) throw new TypeError("expected array");
  return value.map(item);
};
var modelOptionSchema = (value) => {
  const input = objectSchema(value);
  return { id: text(input.id), name: text(input.name) };
};
var providerOptionSchema = (value) => {
  const input = objectSchema(value);
  return { id: text(input.id), name: text(input.name), models: arrayOf(input.models, modelOptionSchema) };
};
var documentSchema = {
  parse(value) {
    const input = objectSchema(value);
    const namespace = objectSchema(input.namespace);
    return {
      writable: input.writable === true,
      namespace: {
        ns: text(namespace.ns),
        revision: number(namespace.revision),
        value: objectSchema(namespace.value)
      },
      providers: arrayOf(input.providers, providerOptionSchema)
    };
  }
};
var updateSchema = {
  parse(value) {
    const input = objectSchema(value);
    return {
      provider: text(input.provider),
      model: text(input.model),
      timeoutMs: number(input.timeoutMs),
      expectedRevision: number(input.expectedRevision)
    };
  }
};
var resultSchema = {
  parse(value) {
    const input = objectSchema(value);
    if (input.saved !== true) throw new TypeError("expected saved=true");
    return { saved: true };
  }
};
function descriptor(method, parameter, result) {
  return {
    id: `dsh-vision#visionRemote/${method}`,
    service: "visionRemote",
    namespace: "dshVision",
    method,
    invocation: { kind: "direct" },
    parameters: parameter === void 0 ? [] : [{ name: "request", wire: "request", source: "json", codec: { mode: "strict", typeSymbol: parameter.typeSymbol, schema: parameter.schema } }],
    result: { mode: "strict", typeSymbol: result.typeSymbol, schema: result.schema }
  };
}
var TYPERT_REMOTE = {
  package: "dsh-vision",
  descriptors: [
    descriptor("describe", void 0, { typeSymbol: "dsh-vision#VisionSettingsDocument", schema: documentSchema }),
    descriptor("update", { typeSymbol: "dsh-vision#VisionUpdateRequest", schema: updateSchema }, { typeSymbol: "dsh-vision#VisionUpdateResult", schema: resultSchema })
  ]
};
var TYPERT_HOST = {
  package: "dsh-vision",
  face: "host",
  schemas: [],
  invocations: TYPERT_REMOTE.descriptors,
  model: {
    services: [{
      key: "visionRemote",
      exportName: "VisionRemoteService",
      description: "Plugin-owned settings boundary for the vision model.",
      summary: "Vision settings boundary.",
      tags: [],
      members: [
        { kind: "method", name: "describe", signature: "describe(): Promise<VisionSettingsDocument>" },
        { kind: "method", name: "update", signature: "update(request: VisionUpdateRequest): Promise<VisionUpdateResult>" }
      ],
      types: []
    }],
    events: [],
    objects: []
  }
};

// src/client/locales.ts
var zh = {
  nav: "\u89C6\u89C9",
  title: "\u89C6\u89C9",
  intro: "\u914D\u7F6E\u4F9B\u7EAF\u6587\u672C\u6A21\u578B\u59D4\u6258\u7684\u89C6\u89C9\u6A21\u578B\u3002",
  provider: "\u63D0\u4F9B\u5546",
  model: "\u6A21\u578B",
  timeoutMs: "\u8D85\u65F6\u65F6\u95F4\uFF08\u6BEB\u79D2\uFF09",
  save: "\u4FDD\u5B58",
  reset: "\u91CD\u7F6E",
  saved: "\u89C6\u89C9\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\u3002",
  loading: "\u6B63\u5728\u52A0\u8F7D\u2026",
  error: "\u52A0\u8F7D\u5931\u8D25",
  readOnly: "\u5F53\u524D\u8BBE\u7F6E\u4E3A\u53EA\u8BFB\u3002",
  selectProvider: "\u8BF7\u9009\u62E9\u63D0\u4F9B\u5546",
  selectModel: "\u8BF7\u9009\u62E9\u6A21\u578B",
  noVisionModels: "\u672A\u627E\u5230\u58F0\u660E\u56FE\u50CF\u8F93\u5165\u80FD\u529B\u7684\u6A21\u578B\uFF0C\u8BF7\u5148\u5728\u201C\u6A21\u578B\u201D\u4E2D\u914D\u7F6E\u652F\u6301\u89C6\u89C9\u7684\u6A21\u578B\u3002"
};
var en = {
  nav: "Vision",
  title: "Vision",
  intro: "Configure the vision model used by text-only models.",
  provider: "Provider",
  model: "Model",
  timeoutMs: "Timeout (milliseconds)",
  save: "Save",
  reset: "Reset",
  saved: "Vision settings saved.",
  loading: "Loading\u2026",
  error: "Failed to load",
  readOnly: "Settings are read-only.",
  selectProvider: "Select a provider",
  selectModel: "Select a model",
  noVisionModels: "No models declaring image input found. Configure a vision-capable model under Models first."
};

// src/client/paste-images.tsx
var import_react = require("react");

// src/client/paste-reference.ts
var IMAGE_EXTENSION = /\.(png|jpe?g|gif|webp)$/iu;
function extensionFor(fileName, mediaType) {
  const match = IMAGE_EXTENSION.exec(fileName.trim());
  if (match !== null) {
    const extension = match[1]?.toLowerCase();
    return extension === "jpeg" ? ".jpg" : `.${extension}`;
  }
  switch (mediaType.toLowerCase()) {
    case "image/jpeg":
      return ".jpg";
    case "image/gif":
      return ".gif";
    case "image/webp":
      return ".webp";
    default:
      return ".png";
  }
}
function nextImageLabel(used, fileName, mediaType) {
  const extension = extensionFor(fileName, mediaType);
  for (let index = 1; index <= 1e4; index += 1) {
    const label = `image${index}${extension}`;
    if (!used.has(label)) return label;
  }
  throw new Error("too many pasted image references");
}
function cursorAfterReference(snapshot, source, ref) {
  const occurrence = snapshot.occurrences.find((candidate) => candidate.source === source && candidate.ref === ref);
  if (occurrence === void 0) return void 0;
  const end = occurrence.offset + occurrence.length;
  return snapshot.draft[end] === " " ? end + 1 : end;
}
function serializePastedPath(absolutePath) {
  if (absolutePath === "") throw new Error("pasted image path is empty");
  return absolutePath;
}

// src/client/paste-images.tsx
var import_jsx_runtime = require("react/jsx-runtime");
var SOURCE = "dsh-vision-pasted-image";
var PASTE_ROUTE = "/_dsh/dsh-vision/paste";
var PASTE_POLICY_ROUTE = "/_dsh/dsh-vision/paste-policy";
var MAX_IMAGES = 20;
var MAX_IMAGE_BYTES = 20 * 1024 * 1024;
var MAX_BATCH_BYTES = 80 * 1024 * 1024;
var CORDIS_ORIGINAL = Symbol.for("cordis.original");
var fallbackId = 0;
function id() {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  fallbackId += 1;
  return `paste-${Date.now()}-${fallbackId}`;
}
function message(error) {
  return error instanceof Error ? error.message : String(error);
}
function humanBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}
function registryIdentity(registry) {
  let current = registry;
  while (true) {
    const original = current[CORDIS_ORIGINAL];
    if (typeof original !== "object" && typeof original !== "function" || original === null || original === current) return current;
    current = original;
  }
}
function imageFiles(data) {
  if (data === null) return [];
  const itemFiles = Array.from(data.items).filter((item) => item.kind === "file").map((item) => item.getAsFile()).filter((file) => file !== null);
  const candidates = itemFiles.length > 0 ? itemFiles : Array.from(data.files);
  return candidates.filter((file) => file.type === "" || file.type.toLowerCase().startsWith("image/"));
}
function validateImages(files) {
  if (files.length > MAX_IMAGES) throw new Error(`Paste at most ${MAX_IMAGES} images at a time`);
  let total = 0;
  for (const file of files) {
    if (file.size <= 0) throw new Error(`${file.name || "clipboard image"} is empty`);
    if (file.size > MAX_IMAGE_BYTES) throw new Error(`${file.name || "clipboard image"} exceeds ${humanBytes(MAX_IMAGE_BYTES)}`);
    total += file.size;
  }
  if (total > MAX_BATCH_BYTES) throw new Error(`Pasted images exceed ${humanBytes(MAX_BATCH_BYTES)} in total`);
}
function responseBody(value) {
  if (value === null || typeof value !== "object") throw new Error("Image upload returned an invalid response");
  const body = value;
  if (body.ok !== true || typeof body.value?.absolutePath !== "string" || body.value.absolutePath === "") {
    throw new Error(typeof body.error?.message === "string" ? body.error.message : "Image upload failed");
  }
  return { absolutePath: body.value.absolutePath };
}
var PasteImageController = class {
  constructor(ctx) {
    this.ctx = ctx;
    __publicField(this, "records", /* @__PURE__ */ new Map());
    __publicField(this, "listeners", /* @__PURE__ */ new Set());
    __publicField(this, "revision", 0);
    __publicField(this, "replaying", false);
    __publicField(this, "subscribe", (listener) => {
      this.listeners.add(listener);
      return () => {
        this.listeners.delete(listener);
      };
    });
    __publicField(this, "snapshot", () => this.revision);
  }
  changed() {
    this.revision += 1;
    for (const listener of this.listeners) listener();
  }
  release(record) {
    this.records.delete(record.ref);
    URL.revokeObjectURL(record.previewUrl);
  }
  dispose() {
    for (const record of this.records.values()) URL.revokeObjectURL(record.previewUrl);
    this.records.clear();
    this.listeners.clear();
  }
  source() {
    return {
      trigger: "@",
      name: SOURCE,
      order: 1e3,
      candidates: () => Promise.resolve([]),
      onPick: () => void 0,
      codec: {
        clipboardText: (ref) => this.records.get(ref)?.label ?? ref,
        serialize: (ref, signal) => this.serialize(ref, signal)
      }
    };
  }
  recordsFor(occurrences) {
    return occurrences.filter((occurrence) => occurrence.source === SOURCE).map((occurrence) => this.records.get(occurrence.ref)).filter((record) => record !== void 0);
  }
  inputFor(sessionId) {
    const scope = this.ctx.sessions.scope(sessionId);
    if (scope === void 0) throw new Error("Open a live Session before pasting images");
    return this.ctx.conversation.input.for(scope);
  }
  insertText(input, text2, start, end = start) {
    if (text2 === "") return start;
    const snapshot = input.state.getSnapshot();
    input.setDraft(snapshot.draft.slice(0, start) + text2 + snapshot.draft.slice(end));
    return start + text2.length;
  }
  nextLabel(file) {
    return nextImageLabel(new Set([...this.records.values()].map((record) => record.label)), file.name, file.type);
  }
  insertRecords(sessionId, input, files, cursor) {
    const batch = { sessionId, records: [] };
    const draftBefore = input.state.getSnapshot().draft;
    try {
      const prefix = input.state.getSnapshot().draft.slice(0, cursor);
      if (prefix !== "" && !/\s$/u.test(prefix)) cursor = this.insertText(input, " ", cursor);
      for (const file of files) {
        const ref = id();
        const label = this.nextLabel(file);
        const record = {
          ref,
          label,
          file,
          previewUrl: URL.createObjectURL(file),
          batch,
          status: "ready"
        };
        batch.records.push(record);
        this.records.set(ref, record);
        const snapshot = input.state.getSnapshot();
        const accepted = input.insertReference({
          source: SOURCE,
          ref,
          label,
          clipboardText: label
        }, { start: cursor, end: cursor, draftRev: snapshot.draftRev });
        if (!accepted) throw new Error("The composer changed before pasted images could be inserted");
        const nextCursor = cursorAfterReference(input.state.getSnapshot(), SOURCE, ref);
        if (nextCursor === void 0) throw new Error("The composer did not retain the pasted image reference");
        cursor = nextCursor;
      }
      batch.unsubscribe = input.state.subscribe(() => {
        const alive = new Set(input.state.getSnapshot().occurrences.filter((occurrence) => occurrence.source === SOURCE).map((occurrence) => occurrence.ref));
        let changed = false;
        for (const record of batch.records) {
          if (alive.has(record.ref) || batch.inflight !== void 0 || !this.records.has(record.ref)) continue;
          this.release(record);
          changed = true;
        }
        if (batch.records.every((record) => !this.records.has(record.ref)) && batch.inflight === void 0) {
          batch.unsubscribe?.();
          batch.unsubscribe = void 0;
        }
        if (changed) this.changed();
      });
      this.changed();
      return cursor;
    } catch (error) {
      input.setDraft(draftBefore);
      for (const record of batch.records) this.release(record);
      throw error;
    }
  }
  takeoverPaste(sessionId, target, files, text2) {
    const input = this.inputFor(sessionId);
    const snapshot = input.state.getSnapshot();
    if (snapshot.phase !== "plain") return;
    try {
      let cursor = Math.max(0, Math.min(target.selectionStart ?? snapshot.draft.length, snapshot.draft.length));
      const end = Math.max(cursor, Math.min(target.selectionEnd ?? cursor, snapshot.draft.length));
      cursor = this.insertText(input, text2, cursor, end);
      cursor = this.insertRecords(sessionId, input, files, cursor);
      requestAnimationFrame(() => {
        target.focus({ preventScroll: true });
        target.setSelectionRange(cursor, cursor);
      });
    } catch (error) {
      input.notify("error", message(error));
    }
  }
  replayPaste(target, files, text2) {
    try {
      const data = new DataTransfer();
      for (const file of files) data.items.add(file);
      if (text2 !== "") data.setData("text/plain", text2);
      const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
      if (event.clipboardData === null || event.clipboardData.files.length === 0) return false;
      this.replaying = true;
      try {
        target.dispatchEvent(event);
      } finally {
        this.replaying = false;
      }
      return true;
    } catch {
      return false;
    }
  }
  async currentSelection(sessionId) {
    const connection = this.ctx.get("connection");
    try {
      const response = await connection?.api?.sessions?.models({ sessionId });
      const current = response?.result.value?.current;
      if (response?.result.ok !== true || current === null || typeof current?.provider !== "string" || typeof current.model !== "string") return void 0;
      return { provider: current.provider, model: current.model };
    } catch {
      return void 0;
    }
  }
  async nativeImageInput(sessionId) {
    const selection = await this.currentSelection(sessionId);
    if (selection === void 0) return false;
    try {
      const query = new URLSearchParams(selection);
      const response = await fetch(`${PASTE_POLICY_ROUTE}?${query.toString()}`, { cache: "no-store" });
      if (!response.ok) return false;
      const body = await response.json();
      return body.ok === true && body.value?.nativeImageInput === true;
    } catch {
      return false;
    }
  }
  handlePaste(event) {
    if (this.replaying) return false;
    const files = imageFiles(event.clipboardData);
    if (files.length === 0) return false;
    const target = event.target;
    if (!(target instanceof HTMLTextAreaElement) || target.closest("[data-composer-card]") === null) return false;
    const sessionId = this.ctx.sessions.list.getSnapshot().current;
    if (sessionId === void 0) return false;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const input = this.inputFor(String(sessionId));
    try {
      validateImages(files);
    } catch (error) {
      input.notify("error", message(error));
      return true;
    }
    const text2 = (event.clipboardData?.getData("text/plain") ?? "").replaceAll("\uFFFC", "");
    void (async () => {
      if (await this.nativeImageInput(String(sessionId)) && this.replayPaste(target, files, text2)) return;
      this.takeoverPaste(String(sessionId), target, files, text2);
    })();
    return true;
  }
  remove(sessionId, occurrence) {
    const record = this.records.get(occurrence.ref);
    if (record === void 0 || record.batch.inflight !== void 0) return;
    const input = this.inputFor(sessionId);
    const snapshot = input.state.getSnapshot();
    if (snapshot.phase !== "plain") return;
    const current = snapshot.occurrences.find((candidate) => candidate.source === SOURCE && candidate.occurrenceId === occurrence.occurrenceId && candidate.ref === occurrence.ref);
    if (current === void 0) return;
    const accepted = input.insertText("", {
      start: current.offset,
      end: current.offset + current.length,
      draftRev: snapshot.draftRev
    });
    if (!accepted) return;
    this.release(record);
    this.changed();
  }
  async upload(batch, signal) {
    if (batch.inflight !== void 0) return batch.inflight;
    const pending = batch.records.filter((record) => this.records.get(record.ref) === record && record.absolutePath === void 0);
    if (pending.length === 0) return;
    const task = (async () => {
      try {
        for (const record of pending) {
          if (signal.aborted) throw signal.reason ?? new DOMException("Aborted", "AbortError");
          record.status = "uploading";
          record.error = void 0;
          this.changed();
          try {
            const query = new URLSearchParams({ sessionId: batch.sessionId, size: String(record.file.size) });
            const response = await fetch(`${PASTE_ROUTE}?${query.toString()}`, {
              method: "POST",
              headers: { "Content-Type": record.file.type || "application/octet-stream" },
              body: record.file,
              signal
            });
            const body = responseBody(await response.json());
            if (!response.ok) throw new Error("Image upload failed");
            record.absolutePath = body.absolutePath;
            record.status = "uploaded";
          } catch (error) {
            record.status = "error";
            record.error = message(error);
            throw error;
          } finally {
            this.changed();
          }
        }
      } finally {
        batch.inflight = void 0;
        this.changed();
      }
    })();
    batch.inflight = task;
    return task;
  }
  async serialize(ref, signal) {
    const record = this.records.get(ref);
    if (record === void 0) throw new Error("Pasted image is no longer available in this browser tab");
    await this.upload(record.batch, signal);
    if (record.absolutePath === void 0) throw new Error("Pasted image was not accepted by the temporary image store");
    return serializePastedPath(record.absolutePath);
  }
};
function PasteImageDock(props) {
  (0, import_react.useSyncExternalStore)(props.controller.subscribe, props.controller.snapshot);
  const occurrences = props.input.occurrences.filter((occurrence) => occurrence.source === SOURCE);
  if (occurrences.length === 0) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dshv-pasteDock", role: "status", "aria-label": "Pasted images", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dshv-pastePanel", children: occurrences.map((occurrence) => {
    const record = props.controller.recordsFor([occurrence])[0];
    if (record === void 0) return null;
    const detail = record.status === "uploading" ? "Uploading\u2026" : record.status === "uploaded" ? "Ready" : record.status === "error" ? record.error ?? "Upload failed" : humanBytes(record.file.size);
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dshv-pasteItem", "data-status": record.status, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", { className: "dshv-pastePreview", src: record.previewUrl, alt: "" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dshv-pasteMeta", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { title: record.label, children: record.label }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { title: record.error, children: detail })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "button",
        {
          type: "button",
          className: "dshv-pasteRemove",
          "aria-label": `Remove ${record.label}`,
          disabled: props.input.phase !== "plain" || record.status === "uploading",
          onClick: () => {
            props.remove(occurrence);
          },
          children: "\xD7"
        }
      )
    ] }, occurrence.occurrenceId);
  }) }) });
}
function installPasteImages(ctx) {
  const controller = new PasteImageController(ctx);
  const registered = /* @__PURE__ */ new WeakMap();
  const register = (scope, registry) => {
    scope.effect(() => {
      const identity = registryIdentity(registry);
      let registration = registered.get(identity);
      if (registration === void 0) {
        registration = { dispose: registry.registerSource(controller.source()), owners: 0 };
        registered.set(identity, registration);
      }
      registration.owners += 1;
      return () => {
        if (registered.get(identity) !== registration) return;
        registration.owners -= 1;
        if (registration.owners > 0) return;
        registered.delete(identity);
        registration.dispose();
      };
    }, "dsh-vision: pasted image reference codec");
  };
  ctx.inject(["slash"], (scope) => {
    register(scope, scope.slash);
  });
  ctx.inject(["inputTriggers"], (scope) => {
    register(scope, scope.inputTriggers);
  });
  ctx.effect(() => {
    const listener = (event) => {
      controller.handlePaste(event);
    };
    document.addEventListener("paste", listener, true);
    return () => {
      document.removeEventListener("paste", listener, true);
      controller.dispose();
    };
  }, "dsh-vision: clipboard image capture");
  ctx.slots.inject("conversation.input.dock", () => ctx.slots.register({
    name: "conversation.input.dock",
    id: "dsh-vision-pasted-images",
    order: 6,
    inject: (sessionId) => ({
      controller,
      remove: (occurrence) => {
        controller.remove(String(sessionId), occurrence);
      }
    })
  }, PasteImageDock));
}
var pasteStyles = `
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
`;

// src/client/index.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var LOCALE_NAMESPACE = "settings.dsh-vision";
var inject = ["slots", "locale", "remote", "conversation", "sessions"];
function withCurrent(options, current, name) {
  if (current === "" || options.some((option) => option.id === current)) return [...options];
  return [{ id: current, name: current || name }, ...options];
}
function Section({ remote, t }) {
  const [document2, setDocument] = (0, import_react2.useState)(null);
  const [draft, setDraft] = (0, import_react2.useState)({ provider: "", model: "", timeoutMs: 6e4 });
  const [error, setError] = (0, import_react2.useState)("");
  const [saved, setSaved] = (0, import_react2.useState)(false);
  const [saving, setSaving] = (0, import_react2.useState)(false);
  const load = async () => {
    setError("");
    try {
      const response = await remote.describe();
      if (!response.ok || response.value === void 0) throw new Error(response.error?.message ?? "request failed");
      const value = response.value;
      setDocument(value);
      setDraft({
        provider: typeof value.namespace.value.provider === "string" ? value.namespace.value.provider : "",
        model: typeof value.namespace.value.model === "string" ? value.namespace.value.model : "",
        timeoutMs: Number.isInteger(value.namespace.value.timeoutMs) ? value.namespace.value.timeoutMs : 6e4
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };
  (0, import_react2.useEffect)(() => {
    void load();
  }, []);
  if (document2 === null && error === "") return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("section", { className: "dshv-section", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dshv-hint", children: t("loading") }) });
  if (document2 === null) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("section", { className: "dshv-section", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dshv-error", role: "alert", children: `${t("error")}: ${error}` }) });
  const disabled = !document2.writable || saving;
  const providers = document2.providers;
  const providerOptions = withCurrent(providers, draft.provider, draft.provider);
  const selected = providers.find((provider) => provider.id === draft.provider);
  const modelOptions = withCurrent(selected?.models ?? [], draft.model, draft.model);
  const updateProvider = (provider) => {
    setSaved(false);
    const next = providers.find((entry) => entry.id === provider);
    setDraft((current) => ({ ...current, provider, model: next?.models[0]?.id ?? "" }));
  };
  const update = (key, value) => {
    setSaved(false);
    setDraft((current) => ({ ...current, [key]: key === "timeoutMs" ? Number(value) : value }));
  };
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await remote.update({ ...draft, expectedRevision: document2.namespace.revision });
      if (!response.ok) throw new Error(response.error?.message ?? "request failed");
      setSaved(true);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { className: "dshv-section", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { className: "dshv-title", children: t("title") }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dshv-intro", children: t("intro") }),
    !document2.writable ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dshv-hint", role: "status", children: t("readOnly") }) : null,
    error !== "" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dshv-error", role: "alert", children: error }) : null,
    saved ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dshv-saved", role: "status", children: t("saved") }) : null,
    providers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dshv-hint", role: "status", children: t("noVisionModels") }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dshv-form", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dshv-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("label", { className: "dshv-fieldLabel", htmlFor: "dshv-provider", children: t("provider") }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("select", { id: "dshv-provider", className: "dshv-input dshv-select", value: draft.provider, disabled, onChange: (event) => updateProvider(event.target.value), children: [
          draft.provider === "" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "", children: t("selectProvider") }) : null,
          providerOptions.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: provider.id, children: provider.name }, provider.id))
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dshv-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("label", { className: "dshv-fieldLabel", htmlFor: "dshv-model", children: t("model") }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("select", { id: "dshv-model", className: "dshv-input dshv-select", value: draft.model, disabled: disabled || draft.provider === "", onChange: (event) => update("model", event.target.value), children: [
          draft.model === "" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "", children: t("selectModel") }) : null,
          modelOptions.map((model) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: model.id, children: model.name }, model.id))
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dshv-field dshv-timeoutField", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("label", { className: "dshv-fieldLabel", htmlFor: "dshv-timeout", children: t("timeoutMs") }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("input", { id: "dshv-timeout", className: "dshv-input", type: "number", min: "1000", max: "600000", value: draft.timeoutMs, disabled, onChange: (event) => update("timeoutMs", event.target.value) })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dshv-footer", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "dshv-discard", disabled, onClick: () => {
        void load();
      }, children: t("reset") }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "dshv-save", disabled: disabled || draft.provider === "" || draft.model === "", onClick: () => {
        void save();
      }, children: t("save") })
    ] })
  ] });
}
var STYLE_ID = "dsh-vision-settings";
var styles = `
.dshv-section { display: flex; flex-direction: column; gap: 12px; max-width: 720px; color: var(--dsw-alias-label-primary); }
.dshv-title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; }
.dshv-intro { margin: 0; font-size: 14px; line-height: 22px; color: var(--dsw-alias-label-tertiary); }
.dshv-form { display: flex; flex-direction: column; gap: 12px; padding: 12px 0 0; }
.dshv-field { display: flex; flex-direction: column; gap: 6px; }
.dshv-timeoutField { max-width: 240px; }
.dshv-fieldLabel { font-size: 12px; line-height: 18px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
.dshv-input { box-sizing: border-box; width: 100%; height: 32px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; font: inherit; font-size: 14px; line-height: 22px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
.dshv-input:focus { outline: none; border-color: var(--dsw-alias-brand-primary); }
.dshv-input:disabled { opacity: 0.6; cursor: default; }
.dshv-select { appearance: none; max-width: 320px; padding-right: 32px; cursor: pointer; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' stroke='%2381858C' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; background-size: 12px 12px; }
.dshv-footer { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 12px 0 4px; border-top: 1px solid var(--dsw-alias-border-l2); }
.dshv-discard, .dshv-save { appearance: none; border: 1px solid transparent; border-radius: 8px; padding: 5px 14px; font: inherit; font-size: 13px; line-height: 1.5; cursor: pointer; }
.dshv-discard { border-color: var(--dsw-alias-border-l2); background: none; color: var(--dsw-alias-label-secondary); }
.dshv-discard:hover:not(:disabled) { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-label-dimmed); }
.dshv-save { background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-layer-3); }
.dshv-discard:disabled, .dshv-save:disabled { opacity: 0.4; cursor: default; }
.dshv-hint { margin: 12px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.dshv-saved { margin: 12px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-success-primary); }
.dshv-error { margin: 12px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); }
${pasteStyles}
`;
async function apply(ctx) {
  const remote = ctx.remote;
  const disposeRemote = await remote.$mount(TYPERT_REMOTE);
  let fiber;
  try {
    fiber = await ctx.plugin({
      name: "dsh-vision:client",
      inject: ["remote.dshVision", "conversation", "sessions"],
      apply: (scope) => {
        const namespace = scope.remote.dshVision;
        const t = scope.locale.bind(LOCALE_NAMESPACE);
        scope.effect(() => scope.locale.register(LOCALE_NAMESPACE, { zh, en }), "dsh-vision: locale");
        scope.effect(() => {
          if (typeof document === "undefined") return () => {
          };
          if (document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`) !== null) return () => {
          };
          const tag = document.createElement("style");
          tag.dataset.pluginCss = STYLE_ID;
          tag.textContent = styles;
          document.head.appendChild(tag);
          return () => {
            tag.remove();
          };
        }, "dsh-vision: styles");
        scope.slots.inject("settings.section", () => scope.slots.register({
          name: "settings.section",
          id: "dsh-vision",
          order: 20,
          label: () => t("nav"),
          locale: LOCALE_NAMESPACE,
          inject: () => ({ remote: namespace })
        }, Section));
        installPasteImages(scope);
      }
    });
  } catch (error) {
    await disposeRemote();
    throw error;
  }
  return async () => {
    try {
      await fiber?.dispose();
    } finally {
      await disposeRemote();
    }
  };
}
return module.exports; } });
