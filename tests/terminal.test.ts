import { expect, test } from 'claude-code/testing'

import {
  BAND,
  DRAFT,
  ENHANCED,
  NOTICE_MS,
  ZH_DRAFT,
  gone,
  label,
  said,
  type,
  words,
  world,
} from './world'

test('the band takes no row while the box is empty or below the gate', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  expect(await gone(ui)).toBe(true)
  expect(await words(ui)).toBe('')

  await type($, 'fix it')
  expect(await gone(ui)).toBe(true)
  await ui.unmount()
})

test('the button reads Enhance ^E, with its hotkey and the chord that presses it from the prompt', async ($, on) => {
  world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(BAND)

  expect(await label(ui)).toBe('Enhance ^E')
  const button = await ui.find({ type: 'Button', key: 'enhance' })
  expect(button?.props.hotkey).toBe('e')
  expect(button?.props.action).toBe('app:cycleDiffBase')
  await ui.unmount()
})

test('the button enhances the draft in place, and again brings the original back', async ($, on) => {
  const w = world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(BAND)

  await ui.press({ key: 'enhance' })
  expect(w.box.text).toBe(ENHANCED)
  // The clipboard stands in for a redo the desktop app cannot do: not the terminal's
  expect(w.copies).toEqual([])
  expect(await label(ui)).toBe('Revert ^E')

  await ui.press({ key: 'enhance' })
  expect(w.box.text).toBe(DRAFT)
  expect(await label(ui)).toBe('Enhance ^E')
  await ui.unmount()
})

test('while the model works the band says Enhancing..., and draws no button', async ($, on) => {
  const w = world(on, { model: 'hold' })
  await type($, DRAFT)
  const ui = await $.ui.mount(BAND)

  const pressing = ui.press({ key: 'enhance' })
  await w.clock.settle()
  expect(await said(ui, 'Enhancing...')).toBe(true)
  expect(await gone(ui)).toBe(true)

  w.release()
  await pressing
  expect(await said(ui, 'Enhancing...')).toBe(false)
  expect(await label(ui)).toBe('Revert ^E')
  await ui.unmount()
})

test('what went wrong is said beside the button, and is over a moment later or at the next key', async ($, on) => {
  const w = world(on, { model: 'abort' })
  await type($, DRAFT)
  const ui = await $.ui.mount(BAND)

  await ui.press({ key: 'enhance' })
  expect(await label(ui)).toBe('Enhance ^E')
  expect(await said(ui, 'Enhance failed: aborted')).toBe(true)

  // Said, not kept: gone a moment later
  await w.clock.advance(NOTICE_MS)
  expect(await said(ui, 'Enhance failed: aborted')).toBe(false)

  await ui.press({ key: 'enhance' })
  expect(await said(ui, 'Enhance failed: aborted')).toBe(true)

  // What was said is over once the person types
  await type($, `${DRAFT} now`)
  expect(await said(ui, 'Enhance failed: aborted')).toBe(false)
  await ui.unmount()
})

test('a draft typed meanwhile stays', async ($, on) => {
  const w = world(on, { model: 'hold' })
  await type($, DRAFT)
  const ui = await $.ui.mount(BAND)

  const pressing = ui.press({ key: 'enhance' })
  await w.clock.settle()
  await type($, 'typed meanwhile by its author')
  w.release()
  await pressing

  expect(w.asks).toHaveLength(1)
  expect(w.box.text).toBe('typed meanwhile by its author')
  expect(await said(ui, 'Kept your version')).toBe(true)
  expect(await label(ui)).toBe('Enhance ^E')
  await ui.unmount()
})

test('the band yields to a survey', async ($, on) => {
  world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true } })

  expect(await gone(ui)).toBe(true)
  expect(await words(ui)).toBe('')
  await ui.unmount()
})

test('sending the draft takes the row away', async ($, on) => {
  world(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(BAND)
  expect(await label(ui)).toBe('Enhance ^E')

  await $.prompt.submit({ text: DRAFT, wait: false, origin: { kind: 'composer' } })
  expect(await gone(ui)).toBe(true)
  await ui.unmount()
})

test('a Chinese draft passes the gate', async ($, on) => {
  const w = world(on)
  await type($, ZH_DRAFT)
  const ui = await $.ui.mount(BAND)

  expect(await label(ui)).toBe('Enhance ^E')
  await ui.press({ key: 'enhance' })
  expect(w.box.text).toBe(ENHANCED)
  await ui.unmount()
})

test('vscode and mobile draw nothing', async ($, on) => {
  world(on)
  await type($, DRAFT)

  for (const surface of ['vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await gone(ui)).toBe(true)
    await ui.unmount()
  }
})
