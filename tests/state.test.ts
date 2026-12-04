import { expect, test } from 'claude-code/testing'

import type { Modes } from './world'
import { DRAFT, MODES, ROW, ZH_DRAFT, label, recall, type, world } from './world'

// The engine's own part beneath the mod: the labels and rows it would draw
const engine = (on: Parameters<typeof world>[0]) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return Text({ children: 'engine labels' })
  })
}

// Whether the glyph is drawn dim: nothing in the box worth enhancing
const dim = async (ui: Modes) => (await ui.find({ type: 'Button', key: 'enhance' }))?.props.dimColor === true

test('the glyph is always there, and lights only for a draft that passes the gate', async ($, on) => {
  world(on)
  engine(on)
  const ui = await $.ui.mount(MODES)
  expect(await label(ui)).toBe('✦')
  expect(await dim(ui)).toBe(true)

  await type($, DRAFT)
  expect(await dim(ui)).toBe(false)

  // A recalled entry, too short for the gate
  await recall($, 'a')
  expect(await dim(ui)).toBe(true)

  // A Chinese draft, six characters and no space
  await type($, ZH_DRAFT)
  expect(await dim(ui)).toBe(false)
  await ui.unmount()
})

test('sending the draft clears it', async ($, on) => {
  world(on)
  engine(on)
  await type($, DRAFT)
  const ui = await $.ui.mount(MODES)
  expect(await dim(ui)).toBe(false)

  await $.prompt.submit({ text: DRAFT, wait: false, origin: { kind: 'composer' } })
  expect(await dim(ui)).toBe(true)
  await ui.unmount()
})

test('the glyph is drawn on the desktop alone', async ($, on) => {
  world(on)
  engine(on)

  const terminal = await $.ui.mount({ ...MODES, surface: 'terminal' })
  expect(await terminal.find({ key: 'enhance' })).toBeUndefined()
  expect(await terminal.find({ text: 'engine labels' })).toBeDefined()
  await terminal.unmount()

  // On the desktop the engine's own labels stay in the tree, with the glyph after them
  const ui = await $.ui.mount(MODES)
  expect(await ui.find({ text: 'engine labels' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'enhance', text: '✦' })).toBeDefined()
  await ui.unmount()
})

test('nothing is drawn over the message box: no row of its own', async ($, on) => {
  world(on)
  engine(on)

  const ui = await $.ui.mount(ROW)
  expect(await ui.find({ key: 'enhance' })).toBeUndefined()
  expect(await ui.find({ text: 'engine labels' })).toBeDefined()
  await ui.unmount()
})
