import type { Context } from '@deepseek-ai/cordis'
import type { LlmRuntime } from '@deepseek-ai/dsh-llm'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { SettingsConflictError, settingsNamespace } from '@deepseek-ai/dsh-settings'
import type { SettingsProvider } from '@deepseek-ai/dsh-settings'
import type { VisionProviderOption, VisionSettingsDocument, VisionUpdateRequest, VisionUpdateResult } from './remote-contract.js'
export { TYPERT_HOST } from './remote-contract.js'

const SETTINGS_NAMESPACE = settingsNamespace('dsh-vision')
function valueOf(settings: SettingsProvider): Omit<VisionSettingsDocument, 'providers'> {
  const descriptor = settings.describe({ redactSecrets: true }).find(entry => entry.ns === SETTINGS_NAMESPACE)
  const value = descriptor?.value
  return {
    writable: settings.writable,
    namespace: {
      ns: SETTINGS_NAMESPACE,
      revision: descriptor?.revision ?? 0,
      value: value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {},
    },
  }
}

/** List registered providers with their image-capable models for the selector. */
async function visionProviders(llm: LlmRuntime | undefined): Promise<VisionProviderOption[]> {
  if (llm === undefined) return []
  const options: VisionProviderOption[] = []
  for (const provider of llm.listProviders()) {
    let models
    try {
      models = await llm.listModels(provider.id)
    } catch {
      continue
    }
    const capable = models.filter(model => model.inputModalities?.includes('image') === true)
    if (capable.length > 0) {
      options.push({ id: provider.id, name: provider.name, models: capable.map(model => ({ id: model.id, name: model.name })) })
    }
  }
  return options
}

export class VisionRemoteService extends TypertRemoteService {
  constructor(private readonly ctx: Context, private readonly settings: SettingsProvider) {
    super(ctx, 'visionRemote', { namespace: 'dshVision' })
  }
  @Remote
  async describe(): Promise<VisionSettingsDocument> {
    const providers = await visionProviders(this.ctx.get('llm') as LlmRuntime | undefined)
    return { ...valueOf(this.settings), providers }
  }
  @Remote
  async update(request: VisionUpdateRequest): Promise<VisionUpdateResult> {
    if (!this.settings.writable) throw new Error('dsh-vision settings are read-only')
    try {
      await this.settings.update(SETTINGS_NAMESPACE, {
        provider: request.provider,
        model: request.model,
        timeoutMs: request.timeoutMs,
      }, request.expectedRevision)
    } catch (error) {
      if (error instanceof SettingsConflictError) throw error
      throw error
    }
    return { saved: true }
  }
}
