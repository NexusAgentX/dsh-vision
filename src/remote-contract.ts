import type { InvocationDescriptor, TypertRemoteContribution, TypertSchema } from '@deepseek-ai/dsh-typert-protocol'
import type { TypertContribution } from '@deepseek-ai/dsh-typert-registry/types'

export interface VisionModelOption {
  id: string
  name: string
}

export interface VisionProviderOption {
  id: string
  name: string
  models: VisionModelOption[]
}

export interface VisionSettingsDocument {
  writable: boolean
  namespace: {
    ns: string
    revision: number
    value: Record<string, unknown>
  }
  /** Registered providers offering at least one image-capable model. */
  providers: VisionProviderOption[]
}

export interface VisionUpdateRequest {
  provider: string
  model: string
  timeoutMs: number
  expectedRevision: number
}

export interface VisionUpdateResult { saved: true }

const objectSchema = (value: unknown): Record<string, unknown> => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('expected object')
  return value as Record<string, unknown>
}
const number = (value: unknown): number => {
  if (!Number.isSafeInteger(value)) throw new TypeError('expected integer')
  return value as number
}
const text = (value: unknown): string => {
  if (typeof value !== 'string') throw new TypeError('expected string')
  return value
}
const arrayOf = <T>(value: unknown, item: (entry: unknown) => T): T[] => {
  if (!Array.isArray(value)) throw new TypeError('expected array')
  return value.map(item)
}
const modelOptionSchema = (value: unknown): VisionModelOption => {
  const input = objectSchema(value)
  return { id: text(input.id), name: text(input.name) }
}
const providerOptionSchema = (value: unknown): VisionProviderOption => {
  const input = objectSchema(value)
  return { id: text(input.id), name: text(input.name), models: arrayOf(input.models, modelOptionSchema) }
}
const documentSchema: TypertSchema<VisionSettingsDocument> = {
  parse(value) {
    const input = objectSchema(value)
    const namespace = objectSchema(input.namespace)
    return {
      writable: input.writable === true,
      namespace: {
        ns: text(namespace.ns),
        revision: number(namespace.revision),
        value: objectSchema(namespace.value),
      },
      providers: arrayOf(input.providers, providerOptionSchema),
    }
  },
}
const updateSchema: TypertSchema<VisionUpdateRequest> = {
  parse(value) {
    const input = objectSchema(value)
    return {
      provider: text(input.provider),
      model: text(input.model),
      timeoutMs: number(input.timeoutMs),
      expectedRevision: number(input.expectedRevision),
    }
  },
}
const resultSchema: TypertSchema<VisionUpdateResult> = {
  parse(value) {
    const input = objectSchema(value)
    if (input.saved !== true) throw new TypeError('expected saved=true')
    return { saved: true }
  },
}
function descriptor(method: string, parameter: { typeSymbol: string; schema: TypertSchema } | undefined, result: { typeSymbol: string; schema: TypertSchema }): InvocationDescriptor {
  return {
    id: `dsh-vision#visionRemote/${method}`,
    service: 'visionRemote',
    namespace: 'dshVision',
    method,
    invocation: { kind: 'direct' },
    parameters: parameter === undefined ? [] : [{ name: 'request', wire: 'request', source: 'json', codec: { mode: 'strict', typeSymbol: parameter.typeSymbol, schema: parameter.schema } }],
    result: { mode: 'strict', typeSymbol: result.typeSymbol, schema: result.schema },
  }
}
export const TYPERT_REMOTE: TypertRemoteContribution = {
  package: 'dsh-vision',
  descriptors: [
    descriptor('describe', undefined, { typeSymbol: 'dsh-vision#VisionSettingsDocument', schema: documentSchema }),
    descriptor('update', { typeSymbol: 'dsh-vision#VisionUpdateRequest', schema: updateSchema }, { typeSymbol: 'dsh-vision#VisionUpdateResult', schema: resultSchema }),
  ],
}
export const TYPERT_HOST: TypertContribution = {
  package: 'dsh-vision',
  face: 'host',
  schemas: [],
  invocations: TYPERT_REMOTE.descriptors,
  model: {
    services: [{
      key: 'visionRemote',
      exportName: 'VisionRemoteService',
      description: 'Plugin-owned settings boundary for the vision model.',
      summary: 'Vision settings boundary.',
      tags: [],
      members: [
        { kind: 'method', name: 'describe', signature: 'describe(): Promise<VisionSettingsDocument>' },
        { kind: 'method', name: 'update', signature: 'update(request: VisionUpdateRequest): Promise<VisionUpdateResult>' },
      ],
      types: [],
    }],
    events: [],
    objects: [],
  },
}
