import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/processors/eventProcessors'
import {
  controlChange,
  createTestContext,
  fadeStartOf,
  noteOff,
  noteOn,
  programChange
} from './helpers'

const { ChurchOrgan } = Spec.GeneralMidiInstrument.Instrument
const { SustainPedal } = Spec.MidiControllerChange

test('a held note starts to fade when its key is released', () => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(ChurchOrgan))

  processEvent(ctx, noteOn(60))
  ctx.scheduledTime = 1
  processEvent(ctx, noteOff(60))

  expect(fadeStartOf(oscillators[0])).toBe(1)
})

test('even the simplest instrument fades out instead of clicking', () => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, noteOn(60))
  ctx.scheduledTime = 1
  processEvent(ctx, noteOff(60))

  expect(fadeStartOf(oscillators[0])).toBe(1)
})

test('a note repeated with the pedal down fades out instead of clicking', () => {
  const { ctx, oscillators } = createTestContext()
  processEvent(ctx, programChange(ChurchOrgan))
  processEvent(ctx, controlChange(SustainPedal, 127))

  processEvent(ctx, noteOn(60))
  processEvent(ctx, noteOff(60))
  ctx.scheduledTime = 1
  processEvent(ctx, noteOn(60))

  expect(fadeStartOf(oscillators[0])).toBe(1)
})
