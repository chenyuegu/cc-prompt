import type { ModelCompleteResult, On, RenderSurface } from 'claude-code'
import type { Engine, Mounted } from 'claude-code/testing'
import { mock } from 'claude-code/testing'

export const PLUGIN = 'cc-prompt'
export const DRAFT = 'fix the failing test'
// Chinese has no spaces to count words by: it passes on six characters
export const ZH_DRAFT = '修复这个报错'
export const ENHANCED = 'Fix the failing test in `tests/test_users.py` so it passes.'
// The model the session itself runs on, as the engine would name it
export const SESSION_MODEL = 'session-model'
// What the glyph shows while the model works, a frame at a time
export const SPARK = ['✦', '✧', '✶', '✧'] as const
export const SPARK_MS = 150
// How long a line beside the glyph stays
export const NOTICE_MS = 6000
// The rewrite with its last character taken off, as ctrl+z leaves it
export const UNDONE = ENHANCED.slice(0, -1)
export const LAST = ENHANCED.slice(-1)

export const MODES = {
  plugin: PLUGIN,
  surface: 'desktop',
  component: 'SessionMode',
  props: { modes: ['focus'] },
} as const

export const ROW = {
  plugin: PLUGIN,
  surface: 'desktop',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const

// The same band, on a terminal
export const BAND = { ...ROW, surface: 'terminal' } as const

export type Modes = Mounted<'desktop', 'SessionMode'>
export type Band = Mounted<'terminal', 'AbovePrompt'>
// What the readers below need of a drawing: the glyph's footer or the button's band
type Site = Pick<Mounted, 'find' | 'findAll'>

// What the glyph or the button shows now
export const label = async (ui: Site) => String((await ui.find({ type: 'Button', key: 'enhance' }))?.props.label)

// Whether there is no glyph and no button to press
export const gone = async (ui: Site) => (await ui.find({ type: 'Button', key: 'enhance' })) === undefined

// Whether a line says so beside it
export const said = async (ui: Site, text: string | RegExp) => (await ui.find({ type: 'Text', text })) !== undefined

// Everything drawn as text beside it, in one string
export const words = async (ui: Site) =>
  (await ui.findAll({ type: 'Text' }))
    .map(found => found.text)
    .join(' | ')

const usage = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

// The rewrite comes back fenced, as a model may send it despite the ask
const ANSWER: ModelCompleteResult = { isAnswered: true, text: `\`\`\`\n${ENHANCED}\n\`\`\``, usage }

// What the engine answers beneath the plugin, as far as these flows reach: a
// prompt box of the test's own, the model's answer, and a clock
export const world = (
  on: On,
  options: {
    model?: 'answer' | 'hold' | 'refuse' | 'abort'
    fill?: boolean
    appends?: boolean
    says?: string
    copy?: boolean
  } = {},
) => {
  const box = { text: '', cursor: 0 }
  const fills: string[] = []
  const copies: { text: string; surface?: RenderSurface }[] = []
  const asks: string[] = []
  const requests: { model: string; effort?: string }[] = []
  const clock = mock.clock(on)
  let release = () => {}
  const held = new Promise<void>(resolve => {
    release = resolve
  })

  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.model', () => ({ value: SESSION_MODEL }))
  on('prompt.read', () => ({ value: { ...box } }))
  on('session.messages', () => ({ value: [] }))
  on('model.complete', async (_, e) => {
    asks.push(e.prompt)
    requests.push({ model: e.model, effort: e.effort })
    if (options.model === 'refuse') return { deny: 'this model is not allowed' }
    if (options.model === 'hold') await held
    if (options.model === 'abort') return { value: { isAnswered: false, reason: 'aborted', usage } }
    return { value: options.says === undefined ? ANSWER : { ...ANSWER, text: options.says } }
  })
  // The box itself, beneath every hook: what it does with each write
  on('prompt.edit', ($, e) => {
    box.text = e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end)
    box.cursor = e.start + e.inputText.length
    return { text: box.text, cursor: box.cursor }
  })
  on('prompt.change', (_, e) => {
    box.text = e.text
    box.cursor = e.cursor
    return { text: e.text }
  })
  on('prompt.fill', (_, e) => {
    // A refused write changes nothing, and is not a write
    if (options.fill === false) return { isFilled: false, refusal: 'no_composer', ...box }
    if (e.mode === 'append' && options.appends === false) return { isFilled: false, refusal: 'dialog', ...box }
    fills.push(e.text)
    if (e.mode === 'append') {
      box.text = box.text + e.text
    } else {
      box.text = e.text
    }
    box.cursor = box.text.length
    return { isFilled: true, ...box }
  })
  on('prompt.submit', (_, e) => {
    if (e.origin.kind === 'composer') box.text = ''
    return { text: e.text }
  })
  // The clipboard of a surface, as the engine reaches it on the mod's behalf
  on('ui.copy', (_, e) => {
    copies.push({ text: e.text, surface: e.surface })
    // One that takes nothing says why
    if (options.copy === false) return { value: { isCopied: false, reason: 'no-clipboard' } }
    return { value: { isCopied: true } }
  })

  return { box, fills, copies, asks, requests, clock, release: () => release() }
}

// Types into an empty box as the composer does. The kit raises the edit, though
// its `$` type leaves it out
export const type = async ($: Engine, text: string) => {
  // @ts-expect-error The kit raises prompt.edit as the composer does, but its `$` type leaves it out
  await $.prompt.edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: text })
}

// A write of the box that no edit carried: a recalled entry, a clear, an undo
export const recall = async ($: Engine, text: string) => {
  // @ts-expect-error As prompt.edit: raised, though its `$` type leaves it out
  await $.prompt.change({ text, cursor: text.length, origin: { kind: 'history' } })
}

// A change the person made at the keys: what the box held, what it holds after,
// and the key when the app names one. ctrl+z in the desktop app is reported
// with no key at all, as the last character taken off.
export const change = async ($: Engine, before: string, after: string, key?: { key: string; ctrl?: true }) => {
  // Spelled as an edit: what changed from the first character that differs
  const start = Array.from(before).findIndex((c, i) => c !== Array.from(after)[i])
  const from = start === -1 ? after.length : start
  // @ts-expect-error As prompt.edit: raised, though its `$` type leaves it out
  await $.prompt.edit({ origin: { kind: 'composer' }, text: before, cursor: before.length, start: from, end: before.length, inputText: after.slice(from), key })
}
