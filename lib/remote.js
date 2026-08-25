var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __knownSymbol = (name, symbol) => (symbol = Symbol[name]) ? symbol : Symbol.for("Symbol." + name);
var __typeError = (msg) => {
  throw TypeError(msg);
};
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __decoratorStart = (base) => [, , , __create(base?.[__knownSymbol("metadata")] ?? null)];
var __decoratorStrings = ["class", "method", "getter", "setter", "accessor", "field", "value", "get", "set"];
var __expectFn = (fn) => fn !== void 0 && typeof fn !== "function" ? __typeError("Function expected") : fn;
var __decoratorContext = (kind, name, done, metadata, fns) => ({ kind: __decoratorStrings[kind], name, metadata, addInitializer: (fn) => done._ ? __typeError("Already initialized") : fns.push(__expectFn(fn || null)) });
var __decoratorMetadata = (array, target) => __defNormalProp(target, __knownSymbol("metadata"), array[3]);
var __runInitializers = (array, flags, self, value) => {
  for (var i = 0, fns = array[flags >> 1], n = fns && fns.length; i < n; i++) flags & 1 ? fns[i].call(self) : value = fns[i].call(self, value);
  return value;
};
var __decorateElement = (array, flags, name, decorators, target, extra) => {
  var fn, it, done, ctx, access, k = flags & 7, s = !!(flags & 8), p = !!(flags & 16);
  var j = k > 3 ? array.length + 1 : k ? s ? 1 : 2 : 0, key = __decoratorStrings[k + 5];
  var initializers = k > 3 && (array[j - 1] = []), extraInitializers = array[j] || (array[j] = []);
  var desc = k && (!p && !s && (target = target.prototype), k < 5 && (k > 3 || !p) && __getOwnPropDesc(k < 4 ? target : { get [name]() {
    return __privateGet(this, extra);
  }, set [name](x) {
    return __privateSet(this, extra, x);
  } }, name));
  k ? p && k < 4 && __name(extra, (k > 2 ? "set " : k > 1 ? "get " : "") + name) : __name(target, name);
  for (var i = decorators.length - 1; i >= 0; i--) {
    ctx = __decoratorContext(k, name, done = {}, array[3], extraInitializers);
    if (k) {
      ctx.static = s, ctx.private = p, access = ctx.access = { has: p ? (x) => __privateIn(target, x) : (x) => name in x };
      if (k ^ 3) access.get = p ? (x) => (k ^ 1 ? __privateGet : __privateMethod)(x, target, k ^ 4 ? extra : desc.get) : (x) => x[name];
      if (k > 2) access.set = p ? (x, y) => __privateSet(x, target, y, k ^ 4 ? extra : desc.set) : (x, y) => x[name] = y;
    }
    it = (0, decorators[i])(k ? k < 4 ? p ? extra : desc[key] : k > 4 ? void 0 : { get: desc.get, set: desc.set } : target, ctx), done._ = 1;
    if (k ^ 4 || it === void 0) __expectFn(it) && (k > 4 ? initializers.unshift(it) : k ? p ? extra = it : desc[key] = it : target = it);
    else if (typeof it !== "object" || it === null) __typeError("Object expected");
    else __expectFn(fn = it.get) && (desc.get = fn), __expectFn(fn = it.set) && (desc.set = fn), __expectFn(fn = it.init) && initializers.unshift(fn);
  }
  return k || __decoratorMetadata(array, target), desc && __defProp(target, name, desc), p ? k ^ 4 ? extra : desc : target;
};
var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
var __privateIn = (member, obj) => Object(obj) !== obj ? __typeError('Cannot use the "in" operator on this value') : member.has(obj);
var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);
var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);

// src/remote.ts
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { SettingsConflictError, settingsNamespace } from "@deepseek-ai/dsh-settings";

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

// src/remote.ts
var SETTINGS_NAMESPACE = settingsNamespace("dsh-vision");
function valueOf(settings) {
  const descriptor2 = settings.describe({ redactSecrets: true }).find((entry) => entry.ns === SETTINGS_NAMESPACE);
  const value = descriptor2?.value;
  return {
    writable: settings.writable,
    namespace: {
      ns: SETTINGS_NAMESPACE,
      revision: descriptor2?.revision ?? 0,
      value: value !== null && typeof value === "object" && !Array.isArray(value) ? value : {}
    }
  };
}
async function visionProviders(llm) {
  if (llm === void 0) return [];
  const options = [];
  for (const provider of llm.listProviders()) {
    let models;
    try {
      models = await llm.listModels(provider.id);
    } catch {
      continue;
    }
    const capable = models.filter((model) => model.inputModalities?.includes("image") === true);
    if (capable.length > 0) {
      options.push({ id: provider.id, name: provider.name, models: capable.map((model) => ({ id: model.id, name: model.name })) });
    }
  }
  return options;
}
var _update_dec, _describe_dec, _a, _init;
var VisionRemoteService = class extends (_a = TypertRemoteService, _describe_dec = [Remote], _update_dec = [Remote], _a) {
  constructor(ctx, settings) {
    super(ctx, "visionRemote", { namespace: "dshVision" });
    this.ctx = ctx;
    this.settings = settings;
    __runInitializers(_init, 5, this);
  }
  async describe() {
    const providers = await visionProviders(this.ctx.get("llm"));
    return { ...valueOf(this.settings), providers };
  }
  async update(request) {
    if (!this.settings.writable) throw new Error("dsh-vision settings are read-only");
    try {
      await this.settings.update(SETTINGS_NAMESPACE, {
        provider: request.provider,
        model: request.model,
        timeoutMs: request.timeoutMs
      }, request.expectedRevision);
    } catch (error) {
      if (error instanceof SettingsConflictError) throw error;
      throw error;
    }
    return { saved: true };
  }
};
_init = __decoratorStart(_a);
__decorateElement(_init, 1, "describe", _describe_dec, VisionRemoteService);
__decorateElement(_init, 1, "update", _update_dec, VisionRemoteService);
__decoratorMetadata(_init, VisionRemoteService);
export {
  TYPERT_HOST,
  VisionRemoteService
};
