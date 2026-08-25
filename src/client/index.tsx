import { useEffect, useState, type ReactNode } from 'react'
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { TypertClientRemote } from '@deepseek-ai/dsh-typert-protocol'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import { TYPERT_REMOTE, type VisionProviderOption, type VisionSettingsDocument } from '../remote-contract.js'
import { en, zh, type VisionLocaleKey } from './locales.js'
import { installPasteImages, pasteStyles } from './paste-images.js'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap { 'settings.dsh-vision': VisionLocaleKey }
}

const LOCALE_NAMESPACE = 'settings.dsh-vision'
interface VisionNamespace {
  describe(): Promise<{ ok: boolean; value?: VisionSettingsDocument; error?: { message: string } }>
  update(request: { provider: string; model: string; timeoutMs: number; expectedRevision: number }): Promise<{ ok: boolean; error?: { message: string } }>
}
type VisionRemote = TypertClientRemote & { dshVision: VisionNamespace }
interface VisionInjected { remote: VisionNamespace }
type Props = PropsRuntime<'settings.section'>
  & PropsLocale<'settings.dsh-vision'>
  & InjectFace<VisionInjected>

export const inject = ['slots', 'locale', 'remote', 'conversation', 'sessions']

interface Draft { provider: string; model: string; timeoutMs: number }

/** Current value first when it is not an advertised option, so a stale pick stays visible. */
function withCurrent<T extends { id: string }>(options: readonly T[], current: string, name: string): T[] {
  if (current === '' || options.some(option => option.id === current)) return [...options]
  return [{ id: current, name: current || name } as T, ...options]
}

function Section({ remote, t }: Props): ReactNode {
  const [document, setDocument] = useState<VisionSettingsDocument | null>(null)
  const [draft, setDraft] = useState<Draft>({ provider: '', model: '', timeoutMs: 60000 })
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const load = async (): Promise<void> => {
    setError('')
    try {
      const response = await remote.describe()
      if (!response.ok || response.value === undefined) throw new Error(response.error?.message ?? 'request failed')
      const value = response.value
      setDocument(value)
      setDraft({
        provider: typeof value.namespace.value.provider === 'string' ? value.namespace.value.provider : '',
        model: typeof value.namespace.value.model === 'string' ? value.namespace.value.model : '',
        timeoutMs: Number.isInteger(value.namespace.value.timeoutMs) ? value.namespace.value.timeoutMs as number : 60000,
      })
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
  }
  useEffect(() => { void load() }, [])
  if (document === null && error === '') return <section className="dshv-section"><p className="dshv-hint">{t('loading')}</p></section>
  if (document === null) return <section className="dshv-section"><p className="dshv-error" role="alert">{`${t('error')}: ${error}`}</p></section>
  const disabled = !document.writable || saving
  const providers: VisionProviderOption[] = document.providers
  const providerOptions = withCurrent(providers, draft.provider, draft.provider)
  const selected = providers.find(provider => provider.id === draft.provider)
  const modelOptions = withCurrent(selected?.models ?? [], draft.model, draft.model)
  const updateProvider = (provider: string): void => {
    setSaved(false)
    const next = providers.find(entry => entry.id === provider)
    setDraft(current => ({ ...current, provider, model: next?.models[0]?.id ?? '' }))
  }
  const update = (key: 'model' | 'timeoutMs', value: string): void => {
    setSaved(false)
    setDraft(current => ({ ...current, [key]: key === 'timeoutMs' ? Number(value) : value }))
  }
  const save = async (): Promise<void> => {
    setSaving(true); setError('')
    try {
      const response = await remote.update({ ...draft, expectedRevision: document.namespace.revision })
      if (!response.ok) throw new Error(response.error?.message ?? 'request failed')
      setSaved(true)
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
    finally { setSaving(false) }
  }
  return <section className="dshv-section">
    <h2 className="dshv-title">{t('title')}</h2>
    <p className="dshv-intro">{t('intro')}</p>
    {!document.writable ? <p className="dshv-hint" role="status">{t('readOnly')}</p> : null}
    {error !== '' ? <p className="dshv-error" role="alert">{error}</p> : null}
    {saved ? <p className="dshv-saved" role="status">{t('saved')}</p> : null}
    {providers.length === 0 ? <p className="dshv-hint" role="status">{t('noVisionModels')}</p> : null}
    <div className="dshv-form">
      <div className="dshv-field">
        <label className="dshv-fieldLabel" htmlFor="dshv-provider">{t('provider')}</label>
        <select id="dshv-provider" className="dshv-input dshv-select" value={draft.provider} disabled={disabled} onChange={event => updateProvider(event.target.value)}>
          {draft.provider === '' ? <option value="">{t('selectProvider')}</option> : null}
          {providerOptions.map(provider => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
        </select>
      </div>
      <div className="dshv-field">
        <label className="dshv-fieldLabel" htmlFor="dshv-model">{t('model')}</label>
        <select id="dshv-model" className="dshv-input dshv-select" value={draft.model} disabled={disabled || draft.provider === ''} onChange={event => update('model', event.target.value)}>
          {draft.model === '' ? <option value="">{t('selectModel')}</option> : null}
          {modelOptions.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
        </select>
      </div>
      <div className="dshv-field dshv-timeoutField">
        <label className="dshv-fieldLabel" htmlFor="dshv-timeout">{t('timeoutMs')}</label>
        <input id="dshv-timeout" className="dshv-input" type="number" min="1000" max="600000" value={draft.timeoutMs} disabled={disabled} onChange={event => update('timeoutMs', event.target.value)} />
      </div>
    </div>
    <div className="dshv-footer">
      <button type="button" className="dshv-discard" disabled={disabled} onClick={() => { void load() }}>{t('reset')}</button>
      <button type="button" className="dshv-save" disabled={disabled || draft.provider === '' || draft.model === ''} onClick={() => { void save() }}>{t('save')}</button>
    </div>
  </section>
}

/* Settings-panel form styles; colors resolve through --dsw-alias-* tokens so
 * light/dark themes both work. Mirrors the advisor card design language. */
const STYLE_ID = 'dsh-vision-settings'
const styles = `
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
`

export async function apply(ctx: ClientContext): Promise<() => Promise<void>> {
  const remote = ctx.remote as VisionRemote
  const disposeRemote = await remote.$mount(TYPERT_REMOTE)
  let fiber: { dispose(): Promise<void> } | undefined
  try {
    // cordis requires nested service properties in inject; bare 'remote' cannot yield remote.dshVision
    fiber = await ctx.plugin({
      name: 'dsh-vision:client',
      inject: ['remote.dshVision', 'conversation', 'sessions'],
      apply: (scope: ClientContext) => {
        const namespace = (scope.remote as VisionRemote).dshVision
        const t = scope.locale.bind(LOCALE_NAMESPACE) as Props['t']
        scope.effect(() => scope.locale.register(LOCALE_NAMESPACE, { zh, en }), 'dsh-vision: locale')
        scope.effect(() => {
          if (typeof document === 'undefined') return () => {}
          if (document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`) !== null) return () => {}
          const tag = document.createElement('style')
          tag.dataset.pluginCss = STYLE_ID
          tag.textContent = styles
          document.head.appendChild(tag)
          return () => { tag.remove() }
        }, 'dsh-vision: styles')
        scope.slots.inject('settings.section', () => scope.slots.register({
          name: 'settings.section',
          id: 'dsh-vision',
          order: 20,
          label: () => t('nav'),
          locale: LOCALE_NAMESPACE,
          inject: () => ({ remote: namespace }),
        }, Section))
        installPasteImages(scope)
      },
    })
  } catch (error) {
    await disposeRemote()
    throw error
  }
  return async () => {
    try { await fiber?.dispose() } finally { await disposeRemote() }
  }
}
