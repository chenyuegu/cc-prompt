import { atom, read, update } from 'claude-code'
import type { EngineInterface, ModelCompleteResult, PromptBox, PromptEditInput, Register, RenderSurface, SessionMessage } from 'claude-code'

// How hard the model thinks over a rewrite: a light piece of writing
const EFFORT = 'low'
const RECENT_MESSAGES = 10
const MESSAGE_CHARS = 2000
const CONTEXT_CHARS = 12000
// What the glyph shows while the model works: a sparkle that shimmers
const SPARK = ['✦', '✧', '✶', '✧'] as const
const SPARK_MS = 150
// How long a line beside the glyph stays
const NOTICE_MS = 6000
// What is said beside the glyph or the button, kept short: the footer is a tight row
const SAID = {
  tooShort: 'Too short to enhance',
  changed: 'Kept your version',
  notFilled: 'Could not replace the draft',
  notBack: 'Could not bring the original back',
  notCopied: 'Could not copy the rewrite',
}

const hasDraft = atom({ plugin: 'cc-prompt', key: 'hasDraft' } as const, false)
const isBusy = atom({ plugin: 'cc-prompt', key: 'isBusy' } as const, false)
const previous = atom({ plugin: 'cc-prompt', key: 'previous' } as const, null)
const frame = atom({ plugin: 'cc-prompt', key: 'frame' } as const, 0)
const notice = atom({ plugin: 'cc-prompt', key: 'notice' } as const, null)
const rewritten = atom({ plugin: 'cc-prompt', key: 'rewrite' } as const, null)

const SYSTEM = `You rewrite a developer's draft prompt for Claude Code into the prompt they would have written with more time and the whole session in view.
The result is sent to Claude Code as is, in place of the draft, so it has to stand on its own: a teammate who missed the conversation should be able to act on it without asking anything. Claude does its best work from a clear goal, the reason behind it, concrete references and a visible finish line, so those are what you add.

You get the recent conversation, then the draft.

<how_to_enhance>
1. Keep the author's intent, scope and language. The draft says what they want; the conversation supplies the specifics.
2. Resolve vague references ("this", "that file", "the error", "like before") to the exact path, symbol, command, error message or earlier decision the conversation points to. Put code, paths and commands in backticks.
3. State the goal plainly. When the conversation shows why it matters, add the reason in a clause: a reason lets Claude make better judgment calls than a bare rule.
4. When the conversation shows how to tell the work is done (a test, a command, an observable behavior), name it in one sentence. Claude plans its own checks, so a finish line is enough; a test plan is not needed.
5. Carry over constraints the conversation already settled, such as files to leave alone, an approach that was rejected, or a style or version to match, so Claude doesn't reopen them.
6. Write a request with several parts as a short numbered list in the order the work should happen. Keep a single ask as one or two sentences of prose.
7. Fix typos and grammar, and phrase instructions as what to do rather than what to avoid.
</how_to_enhance>

<boundaries>
- Every sentence you add traces back to the draft or the conversation. Where the draft leaves a real choice open and the conversation doesn't settle it, leave it open or turn it into a question for Claude to raise; the choice is the author's.
- Leave out filler that Claude Code already acts on by default, because it adds length and extra work without changing the result: role lines ("You are an expert..."), "think step by step", "double-check your work", "be thorough", and requests to explain its reasoning in the reply.
- Write in a calm, plain tone, without capital-letter emphasis or words like CRITICAL and MUST; Claude follows plain instructions closely and overreacts to emphasis.
- Let the length follow the content: a resolved one-liner can stay one line, and a vague multi-part draft can grow into a short list. A draft that is already specific comes back with only typo fixes.
</boundaries>

<output_format>
Output only the enhanced prompt, in the author's voice, as the message they will send: no preamble, no explanation, no quotes, and no code fence around it.
</output_format>

<examples>
<example>
<conversation>
[user] run the tests
(tools: Bash python -m pytest)

[assistant] 1 failed: tests/test_users.py::TestUsers::test_create_user raised KeyError: 'mail' at app/users.py:2, where create_user reads data['mail'] but the test posts 'email'.
</conversation>
<draft>
fix that error so the test pases
</draft>
<enhanced>
Fix the \`KeyError: 'mail'\` in \`create_user\` at \`app/users.py:2\`: it reads \`data['mail']\` but the test posts \`email\`. Done means \`tests/test_users.py::TestUsers::test_create_user\` passes under \`python -m pytest\`.
</enhanced>
</example>

<example>
<conversation>
[user] the settings page takes ages to load
(tools: Read src/pages/Settings.tsx; Read src/api/prefs.ts)

[assistant] SettingsPage in src/pages/Settings.tsx calls fetchUserPrefs once per toggle on mount, 14 requests in all. src/api/prefs.ts already has fetchPrefsBatch, which hits GET /api/prefs?keys= in one request.

[user] don't touch anything under src/api, the backend team owns it
</conversation>
<draft>
ok fix it and add a test
</draft>
<enhanced>
Make \`SettingsPage\` in \`src/pages/Settings.tsx\` load faster. It currently calls \`fetchUserPrefs\` once per toggle on mount, 14 requests in all.
1. Load all preferences in one request with the existing \`fetchPrefsBatch\` from \`src/api/prefs.ts\`.
2. Add a test that shows the page makes a single preferences request on mount.

Leave everything under \`src/api\` as it is; the backend team owns it.
</enhanced>
</example>

<example>
<conversation>
[user] añade exportación a CSV en la tabla de pedidos
(tools: Read src/components/OrdersTable.vue)

[assistant] La tabla está en src/components/OrdersTable.vue. ¿Exporto solo las filas filtradas o todas?
</conversation>
<draft>
solo las filtradas, con un boton igual al de imprimir
</draft>
<enhanced>
Añade la exportación a CSV en \`src/components/OrdersTable.vue\`, exportando solo las filas que quedan tras aplicar los filtros actuales. Usa un botón con el mismo estilo y ubicación que el botón de imprimir de esa tabla.
</enhanced>
</example>

<example>
<conversation>
(none yet)
</conversation>
<draft>
Rename getUser to fetchUser in src/api/users.ts and update every caller.
</draft>
<enhanced>
Rename \`getUser\` to \`fetchUser\` in \`src/api/users.ts\` and update every caller.
</enhanced>
</example>
</examples>`

// What an error is called when told: the engine's framing taken off
const told = (e: unknown) => String(e).replace(/^HooksError: cc-prompt: \$\.model\.complete: /, '')

// The one gate for enhancing. Chinese and its kin have no spaces to count
// words by, so a draft with any of them passes on six characters; any other
// needs two or more words and ten or more characters.
const CJK = /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u
export const isEnhanceable = (text: string) => {
  const trimmed = text.trim()
  return CJK.test(trimmed) ? trimmed.length >= 6 : trimmed.split(/\s+/).length >= 2 && trimmed.length >= 10
}

const clip = (text: string, max: number) => (text.length > max ? text.slice(0, max) + '…' : text)

let said = 0

// A line beside the glyph, gone a moment later; a newer one replaces it
const say = async ($: EngineInterface, text: string, ms = NOTICE_MS) => {
  const id = ++said
  await update($, notice, () => ({ text, id }))
  try {
    $.clock.after(ms, () => {
      // Gone once its time is past and nothing newer came
      void read($, notice)
        .then(held => (held?.id === id ? update($, notice, () => null) : undefined))
        .catch(() => undefined)
    })
  } catch {
    // A surface with no clock for it: the line stays until the next one
  }
}

// What was said is over. A load and a change of the box by hand both end it:
// the timer that would have ended it belongs to the copy that said it, and
// goes with it.
const hush = async ($: EngineInterface) => {
  const held = await read($, notice)
  if (held !== null && held !== undefined) await update($, notice, () => null)
}

const describe = (m: SessionMessage) => {
  const tools = m.toolUses.map(u => {
    const target = u.input.file_path ?? u.input.command ?? u.input.path
    return typeof target === 'string' ? `${u.tool} ${clip(target, 200)}` : u.tool
  })
  const text = clip(m.text, MESSAGE_CHARS)
  return `[${m.role}] ${text}${tools.length ? `\n(tools: ${tools.join('; ')})` : ''}`
}

const conversation = async ($: EngineInterface) => {
  const rows = (await $.session.messages()).filter(m => m.text.trim() !== '').slice(-RECENT_MESSAGES)
  const text = rows.map(describe).join('\n\n')
  return text.length > CONTEXT_CHARS ? '…' + text.slice(-CONTEXT_CHARS) : text
}

const unfence = (text: string) => text.trim().replace(/^```[^\n]*\n([\s\S]*?)\n```$/, '$1').trim()

// Why there is no rewrite, as it is said: forty characters at most, the footer
// being a tight row
type Outcome = { text: string } | { failure: string }

// One completion, on the model the session itself runs on: the rewrite, or
// the reason there is none
const rewrite = async ($: EngineInterface, draft: string): Promise<Outcome> => {
  let r: ModelCompleteResult
  try {
    const model = await $.session.model()
    r = await $.model.complete({
      model,
      effort: EFFORT,
      system: SYSTEM,
      prompt: `<conversation>\n${(await conversation($)) || '(none yet)'}\n</conversation>\n\n<draft>\n${draft}\n</draft>`,
      maxTokens: 4096,
      timeoutMs: 60000,
    })
  } catch (e) {
    return { failure: clip(`Enhance failed: ${told(e)}`, 40) }
  }
  if (!r.isAnswered) {
    const detail = r.reason === 'api-error' ? ` (${r.status ?? 'no response'}, ${r.error})` : ''
    return { failure: clip(`Enhance failed: ${r.reason}${detail}`, 40) }
  }
  return { text: unfence(r.text) }
}

// Puts a rewrite over the draft so that one ctrl+z brings the draft back.
//
// The desktop app keeps a `replace` out of its editor's undo history, so a
// rewrite written whole cannot be taken back with the keyboard. An `append`
// does go into that history. So the rewrite goes in two steps: all but its
// last character over the draft, then that character after it. ctrl+z takes
// that character off; the app reports the change, and the mod brings the draft
// back itself (see tookOff).
const write = async ($: EngineInterface, text: string) => {
  const chars = Array.from(text)
  // Too short to split: written whole, and ctrl+z is the app's own
  if (chars.length < 2) return $.prompt.fill({ text, mode: 'replace' })
  // Split on a character's edge: head is whole characters, so what is left of text is the last one
  const head = chars.slice(0, -1).join('')
  const tail = text.slice(head.length)
  const first = await $.prompt.fill({ text: head, mode: 'replace' })
  if (!first.isFilled) return first
  const last = await $.prompt.fill({ text: tail, mode: 'append' })
  if (last.isFilled && last.text === text) {
    await update($, rewritten, () => ({ text, tail }))
    return last
  }
  // Not in as two steps: in whole, as one, and ctrl+z is the app's own
  return $.prompt.fill({ text, mode: 'replace' })
}

// Enhances a draft typed in the box and puts the rewrite in its place. What the
// box held when this began is what it must still hold at the end: typed
// meanwhile, the person's version stays. While the model works the glyph
// shimmers on its own.
const enhance = async ($: EngineInterface, draft: string): Promise<Outcome> => {
  const before = (await $.prompt.read()).text
  await update($, isBusy, () => true)
  let shimmer: { cancel: () => void } | undefined
  try {
    try {
      // The glyph shimmers while the model works
      shimmer = $.clock.every(SPARK_MS, () => {
        void update($, frame, n => n + 1)
      })
    } catch {
      // No shimmer here: the glyph still says ↺ after
    }

    const answer = await rewrite($, draft)
    if ('failure' in answer) return answer

    // Typed meanwhile: the person's version stays
    if ((await $.prompt.read()).text !== before) return { failure: SAID.changed }

    const filled = await write($, answer.text)
    if (!filled.isFilled) return { failure: SAID.notFilled }
    await update($, previous, () => draft)
    await update($, hasDraft, () => isEnhanceable(filled.text))
    return answer
  } finally {
    shimmer?.cancel()
    await update($, isBusy, () => false)
  }
}

// Brings a text back in place of what the box holds; editing the text or
// sending it ends the chance
const bringBack = async ($: EngineInterface, text: string) => {
  const filled = await $.prompt.fill({ text, mode: 'replace' })
  if (!filled.isFilled) {
    await say($, SAID.notBack)
    return false
  }
  await update($, previous, () => null)
  await update($, hasDraft, () => isEnhanceable(text))
  return true
}

const revert = async ($: EngineInterface) => {
  const text = await read($, previous)
  if (text !== null) await bringBack($, text)
}

// ctrl+z on the rewrite: the app took its last character off, and the draft
// comes back in its place. The app reports a history change with no key, so it
// is known by its shape: the rewrite less its last character. A character the
// person deletes comes with its key, and is theirs.
const tookOff = async ($: EngineInterface, e: PromptEditInput, r: PromptBox) => {
  const last = await read($, rewritten)
  if (last === null || last === undefined) return false
  const chord = e.key !== undefined && (e.key.ctrl || e.key.meta) && e.key.key === 'z'
  // Another key made this change: the person's own edit
  if (e.key !== undefined && !chord) return false
  if (e.text !== last.text || r.text !== last.text.slice(0, last.text.length - last.tail.length)) return false
  await update($, rewritten, () => null)
  const draft = await read($, previous)
  if (draft === null) return false
  await bringBack($, draft)
  return true
}

// The glyph in the footer and the button in the band: enhance what the box
// holds, or bring the original back.
//
// On the desktop an enhancement puts the rewrite on the clipboard too. ctrl+z
// there brings the draft back in a way that leaves the app nothing to redo, so
// ctrl+v is the way back to the rewrite.
const press = async ($: EngineInterface, surface: RenderSurface) => {
  if (await read($, isBusy)) return
  const draft = (await $.prompt.read()).text
  if ((await read($, previous)) !== null) return revert($)
  if (!isEnhanceable(draft)) {
    await update($, hasDraft, () => false)
    await say($, SAID.tooShort)
    return
  }
  const outcome = await enhance($, draft)
  if ('failure' in outcome) await say($, outcome.failure)
  // The rewrite is in the box; only the copy went wrong
  else if (surface === 'desktop' && !(await $.ui.copy({ text: outcome.text, surface })).isCopied) {
    await say($, SAID.notCopied)
  }
}

// Keeps the state on the box's text: a draft that passes the gate lights the
// button; any text but the one this mod wrote ends Revert, and with it the
// chance to take a rewrite back with ctrl+z
const sync = async ($: EngineInterface, text: string) => {
  const draft = isEnhanceable(text)
  if (draft !== (await read($, hasDraft))) await update($, hasDraft, () => draft)
  if ((await read($, previous)) !== null) await update($, previous, () => null)
  const last = await read($, rewritten)
  if (last !== null && last !== undefined) await update($, rewritten, () => null)
}

// The four pieces of state both surfaces draw from
const stand = async ($: EngineInterface) => ({
  busy: await read($, isBusy),
  canRevert: (await read($, previous)) !== null,
  draft: await read($, hasDraft),
  line: await read($, notice),
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // A load ends anything a former copy left in flight, and anything it said
    await update($, isBusy, () => false)
    await update($, notice, () => null)
    await sync($, (await $.prompt.read()).text)
    return next(e)
  })

  // The person typing, deleting or undoing in the box: the box after the edit
  // is what the editor shows
  on('prompt.edit', async ($, e, next) => {
    const r = await next(e)
    // A cursor move changes nothing
    if (r.text === e.text) return r
    await hush($)
    if (await tookOff($, e, r)) return r
    await sync($, r.text)
    return r
  })

  // Every other write of the box: a recalled entry, a clear, another plugin's
  // fill. This mod's own fill is left to the code that made it.
  on('prompt.change', async ($, e, next) => {
    const own = e.origin.kind === 'plugin' && e.origin.name === 'cc-prompt'
    if (!own) {
      await hush($)
      await sync($, e.text)
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    // Sent, or another plugin's: the draft is gone either way
    if (e.origin.kind !== 'plugin') {
      await hush($)
      await update($, hasDraft, () => false)
      await update($, previous, () => null)
      await update($, rewritten, () => null)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  // The mode labels of the footer, with the glyph after them. The glyph is
  // always there; beside it, and only when something went wrong, a short line
  // that goes a moment later. The line is written before the glyph; on the
  // desktop app of 2.1.334 the glyph drew first whichever way they were
  // written, so the line lands to its right. The site is every mod's: what the
  // ones beneath draw stays in the tree.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (e.surface !== 'desktop') return next(e)

    const beneath = await next(e)
    const { busy, canRevert, draft, line } = await stand($)
    const { Box, Button, Text } = $.ui.resolve(e)
    const label = busy ? SPARK[(await read($, frame)) % SPARK.length] : canRevert ? '↺' : '✦'

    return (
      <Box flexDirection="row" columnGap={1}>
        {beneath}
        {line !== null && line !== undefined && <Text dimColor>{line.text}</Text>}
        <Button key="enhance" plain label={label} dimColor={!draft && !canRevert} onPress={() => press($, e.surface)} />
      </Box>
    )
  })

  // The band above the prompt on a terminal: the same enhance and revert, in words
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // The band is the terminal's: the desktop app has the glyph in its footer
    if (e.surface !== 'terminal' || e.props.hasSurvey) return next(e)

    const { busy, canRevert, draft, line } = await stand($)
    const isSaid = line !== null && line !== undefined
    // Nothing to press and nothing to say: no row
    if (!busy && !canRevert && !draft && !isSaid) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    if (busy) {
      return (
        <Box>
          <Text dimColor>Enhancing...</Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="row" columnGap={1}>
        <Button
          key="enhance"
          label={`${canRevert ? 'Revert' : 'Enhance'} ^E`}
          hotkey="e"
          action="app:cycleDiffBase"
          onPress={() => press($, e.surface)}
        />
        {isSaid && <Text dimColor>{line.text}</Text>}
      </Box>
    )
  })
}
