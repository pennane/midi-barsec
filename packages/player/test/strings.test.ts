import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/processors/eventProcessors'
import {
  bendFullyUp,
  createTestContext,
  noteOff,
  noteOn,
  programChange
} from './helpers'

const { StringEnsemble1 } = Spec.GeneralMidiInstrument.Instrument

test('every player of a string section bends and stops with the note', () => {
  const { ctx, oscillators: players } = createTestContext()
  ctx.strategies.style = 'rich'
  processEvent(ctx, programChange(StringEnsemble1))

  processEvent(ctx, noteOn(60))
  expect(players).toHaveLength(3)
  const [unbent] = players.map(({ frequency }) => frequency.value)

  processEvent(ctx, bendFullyUp())
  for (const player of players) {
    expect(player.frequency.value).toBeGreaterThan(unbent)
  }

  processEvent(ctx, noteOff(60))
  expect(players.every(({ stopped }) => stopped)).toBe(true)
})
