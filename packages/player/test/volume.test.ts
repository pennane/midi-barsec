import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import {
  controlChange,
  createTestContext,
  loudnessOf,
  noteOn
} from './helpers'

const { ChannelVolumeMSB, ExpressionControllerMSB, ResetAllControllers } =
  Spec.MidiControllerChange

const DRUM_CHANNEL = 9
const BASS_DRUM = 36
const half = 64 / 127

test('volume and expression combine instead of overwriting each other', () => {
  const { ctx } = createTestContext()
  const loudness = () => ctx.channels.get(0)!.gain.gain.value

  processEvent(ctx, controlChange(ChannelVolumeMSB, 64))
  processEvent(ctx, controlChange(ExpressionControllerMSB, 127))
  expect(loudness()).toBeCloseTo(half)

  processEvent(ctx, controlChange(ExpressionControllerMSB, 64))
  processEvent(ctx, controlChange(ChannelVolumeMSB, 127))
  expect(loudness()).toBeCloseTo(half)
})

test('reset all controllers resets expression but keeps the volume', () => {
  const { ctx } = createTestContext()

  processEvent(ctx, controlChange(ChannelVolumeMSB, 64))
  processEvent(ctx, controlChange(ExpressionControllerMSB, 32))
  processEvent(ctx, controlChange(ResetAllControllers, 0))

  expect(ctx.channels.get(0)!.gain.gain.value).toBeCloseTo(half)
})

test('setting the drum channel to full volume does not make drums quieter', () => {
  const untouched = createTestContext()
  processEvent(untouched.ctx, noteOn(BASS_DRUM, DRUM_CHANNEL))

  const fullVolume = createTestContext()
  processEvent(fullVolume.ctx, controlChange(ChannelVolumeMSB, 127, DRUM_CHANNEL))
  processEvent(fullVolume.ctx, noteOn(BASS_DRUM, DRUM_CHANNEL))

  expect(loudnessOf(fullVolume.oscillators[0])).toBe(
    loudnessOf(untouched.oscillators[0])
  )
})
