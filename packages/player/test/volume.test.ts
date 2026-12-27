import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/processors/eventProcessors'
import {
  channelPressure,
  controlChange,
  createTestContext,
  loudnessOf,
  noteOn
} from './helpers'

const {
  ChannelVolumeMSB,
  ExpressionControllerMSB,
  PanMSB,
  ResetAllControllers
} = Spec.MidiControllerChange

const DRUM_CHANNEL = 9
const BASS_DRUM = 36
const HALF_VOLUME_GAIN = (64 / 127) ** 2
const HARD_LEFT = 0

test('volume and expression combine instead of overwriting each other', () => {
  const { ctx } = createTestContext()
  const loudness = () => ctx.channels.get(0)!.gain.gain.value

  processEvent(ctx, controlChange(ChannelVolumeMSB, 64))
  processEvent(ctx, controlChange(ExpressionControllerMSB, 127))
  expect(loudness()).toBeCloseTo(HALF_VOLUME_GAIN)

  processEvent(ctx, controlChange(ExpressionControllerMSB, 64))
  processEvent(ctx, controlChange(ChannelVolumeMSB, 127))
  expect(loudness()).toBeCloseTo(HALF_VOLUME_GAIN)
})

test('reset all controllers resets expression but keeps volume and pan', () => {
  const { ctx } = createTestContext()

  processEvent(ctx, controlChange(ChannelVolumeMSB, 64))
  processEvent(ctx, controlChange(PanMSB, HARD_LEFT))
  processEvent(ctx, controlChange(ExpressionControllerMSB, 32))
  processEvent(ctx, controlChange(ResetAllControllers, 0))

  const channel = ctx.channels.get(0)!
  expect(channel.gain.gain.value).toBeCloseTo(HALF_VOLUME_GAIN)
  expect(channel.panner.pan.value).toBe(-1)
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

test('channel pressure makes a channel louder until it is reset', () => {
  const { ctx } = createTestContext()
  const loudness = () => ctx.channels.get(0)!.gain.gain.value

  processEvent(ctx, controlChange(ChannelVolumeMSB, 64))
  processEvent(ctx, channelPressure(127))
  expect(loudness()).toBeCloseTo(HALF_VOLUME_GAIN * 1.1)

  processEvent(ctx, controlChange(ResetAllControllers, 0))
  expect(loudness()).toBeCloseTo(HALF_VOLUME_GAIN)
})
