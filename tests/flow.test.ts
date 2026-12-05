import { expect, test } from 'claude-code/testing'

import type { Modes } from './world'
import {
  DRAFT,
  ENHANCED,
  LAST,
  MODES,
  NOTICE_MS,
  SESSION_MODEL,
  SPARK,
  SPARK_MS,
  UNDONE,
  ZH_DRAFT,
  change,
  label,
  recall,
  said,
  type,
  words,
  world,
} from './world'

// Nothing is said beside the glyph when all went well
const QUIET = /Too short|Enhance failed|Kept your version|Could not/

// The glyph is drawn around what the engine drew beneath it: looked at, and kept
const close = async (ui: Modes) => {
  expect(await ui.keepsBeneath()).toBe(true)
  await ui.unmount()
}

test('the glyph enhances the draft in place, and again brings the original back', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)

  await ui.press({ key: 'enhance' })
  expect(w.box.text).toBe(ENHANCED)
  expect(w.asks).toHaveLength(1)
  expect(w.asks[0]).toContain(DRAFT)
  expect(await label(ui)).toBe('↺')
  expect(await words(ui)).not.toMatch(QUIET)

  await ui.press({ key: 'enhance' })
  expect(w.box.text).toBe(DRAFT)
  expect(await label(ui)).toBe('✦')
  await close(ui)
})

test('the rewrite goes in as two steps: all but its last character, then that', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  // So that ctrl+z has something to take off, which the app then reports
  expect(w.fills).toEqual([UNDONE, LAST])
  expect(w.box.text).toBe(ENHANCED)
  await close(ui)
})

test('one ctrl+z brings the draft back', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })
  expect(await label(ui)).toBe('↺')

  // The desktop app reports ctrl+z as the rewrite less its last character, with no key
  await change($, ENHANCED, UNDONE)
  expect(w.box.text).toBe(DRAFT)
  expect(await label(ui)).toBe('✦')
  expect(await words(ui)).not.toMatch(QUIET)
  await close(ui)
})

test('ctrl+z is told by the rewrite itself: a chord is taken too, another change is not', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  // Should the app name the key, the chord is heard as well
  await change($, ENHANCED, UNDONE, { key: 'z', ctrl: true })
  expect(w.box.text).toBe(DRAFT)

  // A change of another shape, with no key, is the person's own
  await type($, DRAFT)
  await ui.press({ key: 'enhance' })
  await change($, ENHANCED, 'something else altogether')
  expect(w.box.text).toBe('something else altogether')
  expect(await label(ui)).toBe('✦')
  await close(ui)
})

test('a character the person deletes is theirs: backspace does not bring the draft back', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  // The same shape as ctrl+z, but reported with its key
  await change($, ENHANCED, UNDONE, { key: 'backspace' })
  expect(w.box.text).toBe(UNDONE)
  expect(await label(ui)).toBe('✦')
  await close(ui)
})

test('once the person types in the rewrite, ctrl+z is the app\'s own', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })
  const edited = `${ENHANCED} And add a test.`
  await type($, edited)

  await change($, edited, ENHANCED)
  expect(w.box.text).toBe(ENHANCED)
  await close(ui)
})

test('where the second step is refused, the rewrite goes in whole and ctrl+z is the app\'s own', async ($, on) => {
  const w = world(on, { appends: false })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.fills).toEqual([UNDONE, ENHANCED])
  expect(w.box.text).toBe(ENHANCED)
  await change($, ENHANCED, UNDONE)
  expect(w.box.text).toBe(UNDONE)
  await close(ui)
})

test('a rewrite too short to split goes in whole', async ($, on) => {
  const w = world(on, { says: '好' })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.fills).toEqual(['好'])
  expect(w.box.text).toBe('好')
  await close(ui)
})

test('the footer holds the glyph, and a line beside it only when something went wrong', async ($, on) => {
  world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)

  // With a draft and without one, while all is well: the glyph alone
  expect(await words(ui)).toBe('')
  await recall($, 'a')
  expect(await words(ui)).toBe('')
  await ui.unmount()
})

test('a Chinese draft passes the gate and is enhanced in its own right', async ($, on) => {
  const w = world(on)
  await type($, ZH_DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.asks).toHaveLength(1)
  expect(w.asks[0]).toContain(ZH_DRAFT)
  expect(w.box.text).toBe(ENHANCED)
  await close(ui)
})

test('the shimmer is the only word of it: the glyph changes, and nothing else is drawn', async ($, on) => {
  const w = world(on, { model: 'hold' })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  const pressing = ui.press({ key: 'enhance' })
  await w.clock.settle()

  expect(await label(ui)).toBe(SPARK[0])
  await w.clock.advance(SPARK_MS)
  expect(await label(ui)).toBe(SPARK[1])
  await w.clock.advance(SPARK_MS)
  expect(await label(ui)).toBe(SPARK[2])
  // Busy is said by the glyph alone
  expect(await words(ui)).toBe('')

  w.release()
  await pressing
  expect(await label(ui)).toBe('↺')
  // Over and done: the shimmer stops moving
  await w.clock.advance(SPARK_MS * 3)
  expect(await label(ui)).toBe('↺')
  await close(ui)
})

test('a load ends what a former copy left in flight', async ($, on) => {
  const w = world(on, { model: 'hold' })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  const pressing = ui.press({ key: 'enhance' })
  await w.clock.settle()
  await w.clock.advance(SPARK_MS)
  expect(await label(ui)).toBe(SPARK[1])

  // session.start runs again on a reload: the glyph must not stay stuck
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await label(ui)).toBe('✦')

  w.release()
  await pressing
  await close(ui)
})

test('a change of the enhanced text accepts it: the next press enhances again', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })
  expect(await label(ui)).toBe('↺')

  await type($, `${ENHANCED} And add a test.`)
  expect(await label(ui)).toBe('✦')

  await ui.press({ key: 'enhance' })
  expect(w.asks[1]).toContain('And add a test.')
  expect(await label(ui)).toBe('↺')
  await close(ui)
})

test('a draft too short for the gate is left alone, and said so beside the glyph', async ($, on) => {
  const w = world(on)
  await type($, 'fix it')
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.asks).toEqual([])
  expect(await said(ui, 'Too short to enhance')).toBe(true)
  // Said, not kept: gone a moment later
  await w.clock.advance(NOTICE_MS)
  expect(await said(ui, 'Too short to enhance')).toBe(false)
  await close(ui)
})

test('what was said is over once the person types', async ($, on) => {
  world(on)
  await type($, 'fix it')
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })
  expect(await said(ui, 'Too short to enhance')).toBe(true)

  await type($, DRAFT)
  expect(await said(ui, 'Too short to enhance')).toBe(false)
  await close(ui)
})

test('a load ends what a former copy said', async ($, on) => {
  world(on)
  await type($, 'fix it')
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })
  expect(await said(ui, 'Too short to enhance')).toBe(true)

  // The timer that would have ended it went with the copy that said it
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await said(ui, 'Too short to enhance')).toBe(false)
  await close(ui)
})

test('a completion that fails leaves the draft and tells why', async ($, on) => {
  const w = world(on, { model: 'abort' })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.box.text).toBe(DRAFT)
  expect(await said(ui, 'Enhance failed: aborted')).toBe(true)
  // Free for the next press
  expect(await label(ui)).toBe('✦')
  await close(ui)
})

test('a completion the engine refuses to send is told in plain words, kept short', async ($, on) => {
  const w = world(on, { model: 'refuse' })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.box.text).toBe(DRAFT)
  const line = await words(ui)
  expect(line).toMatch(/^Enhance failed: /)
  expect(line).not.toContain('HooksError')
  // The footer is a tight row: no more than forty characters and an ellipsis
  expect(line.length).toBeLessThanOrEqual(41)
  await close(ui)
})

test('a draft typed meanwhile stays', async ($, on) => {
  const w = world(on, { model: 'hold' })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  const pressing = ui.press({ key: 'enhance' })
  // Let the press run as far as it can: up to the model, which holds its answer
  await w.clock.settle()
  await w.clock.advance(SPARK_MS)

  // Busy: the glyph shimmers, a second press does nothing, and typing goes on
  expect(await label(ui)).toBe(SPARK[1])
  await ui.press({ key: 'enhance' })
  await type($, 'typed meanwhile by its author')
  w.release()
  await pressing

  expect(w.asks).toHaveLength(1)
  expect(w.box.text).toBe('typed meanwhile by its author')
  expect(w.fills).toEqual([])
  expect(w.copies).toEqual([])
  expect(await said(ui, 'Kept your version')).toBe(true)
  expect(await label(ui)).toBe('✦')
  await close(ui)
})

test('where the box takes no rewrite, nothing is claimed', async ($, on) => {
  const w = world(on, { fill: false })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.box.text).toBe(DRAFT)
  expect(await said(ui, 'Could not replace the draft')).toBe(true)
  expect(await label(ui)).toBe('✦')
  await close(ui)
})

test('the rewrite runs on the model the session runs on, at a low effort', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.requests).toEqual([{ model: SESSION_MODEL, effort: 'low' }])
  await close(ui)
})

test('a recalled entry is enhanced like a typed one', async ($, on) => {
  const w = world(on)
  await recall($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.box.text).toBe(ENHANCED)
  await close(ui)
})

test('the rewrite goes to the clipboard too: ctrl+z leaves nothing to redo, so ctrl+v brings it back', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  // What a paste then puts in the box is the rewrite, whole, and only once
  expect(w.copies).toEqual([{ text: ENHANCED, surface: 'desktop' }])

  await change($, ENHANCED, UNDONE)
  expect(w.box.text).toBe(DRAFT)
  expect(w.copies).toHaveLength(1)

  // Pasted back, it is the person's own text: nothing is left to revert
  await change($, DRAFT, ENHANCED)
  expect(await label(ui)).toBe('✦')
  expect(await words(ui)).not.toMatch(QUIET)
  await close(ui)
})

test('where the clipboard takes nothing, the rewrite still lands and it is said', async ($, on) => {
  const w = world(on, { copy: false })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  await ui.press({ key: 'enhance' })

  expect(w.box.text).toBe(ENHANCED)
  expect(await label(ui)).toBe('↺')
  expect(await said(ui, 'Could not copy the rewrite')).toBe(true)
  await close(ui)
})

test('nothing goes to the clipboard without a rewrite', async ($, on) => {
  const w = world(on, { model: 'abort' })
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)

  // A completion that fails, then a draft too short for the gate
  await ui.press({ key: 'enhance' })
  await type($, 'fix it')
  await ui.press({ key: 'enhance' })
  expect(w.copies).toEqual([])
  await close(ui)
})
