import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/processors/eventProcessors'
import { controlChange, createTestContext, noteOff, noteOn } from './helpers'

const { AllNotesOff, ResetAllControllers, SustainPedal } =
  Spec.MidiControllerChange

const A4 = 69

test('reset all controllers releases notes held only by the pedal', () => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, controlChange(SustainPedal, 127))
  processEvent(ctx, noteOn(A4))
  processEvent(ctx, noteOff(A4))
  expect(oscillators[0].stopped).toBe(false)

  processEvent(ctx, controlChange(ResetAllControllers, 0))
  expect(oscillators[0].stopped).toBe(true)
})

test('lifting the pedal does not cut a note whose key is still down', () => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, controlChange(SustainPedal, 127))
  processEvent(ctx, noteOn(A4))
  processEvent(ctx, controlChange(SustainPedal, 0))
  expect(oscillators[0].stopped).toBe(false)

  processEvent(ctx, noteOff(A4))
  expect(oscillators[0].stopped).toBe(true)
})

test('all notes off lets notes ring until the pedal lifts', () => {
  const { ctx, oscillators } = createTestContext()

  processEvent(ctx, controlChange(SustainPedal, 127))
  processEvent(ctx, noteOn(A4))
  processEvent(ctx, controlChange(AllNotesOff, 0))
  expect(oscillators[0].stopped).toBe(false)

  processEvent(ctx, controlChange(SustainPedal, 0))
  expect(oscillators[0].stopped).toBe(true)
})
