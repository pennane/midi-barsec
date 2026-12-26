import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import { controlChange, createTestContext } from './helpers'

const { ChannelVolumeMSB, ExpressionControllerMSB, ResetAllControllers } =
  Spec.MidiControllerChange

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
