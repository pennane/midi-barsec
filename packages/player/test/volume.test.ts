import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { processEvent } from '../src/eventProcessors'
import { controlChange, createTestContext } from './helpers'

const { ChannelVolumeMSB, ExpressionControllerMSB } = Spec.MidiControllerChange

test('volume and expression combine instead of overwriting each other', () => {
  const { ctx } = createTestContext()
  const loudness = () => ctx.channels.get(0)!.gain.gain.value
  const half = 64 / 127

  processEvent(ctx, controlChange(ChannelVolumeMSB, 64))
  processEvent(ctx, controlChange(ExpressionControllerMSB, 127))
  expect(loudness()).toBeCloseTo(half)

  processEvent(ctx, controlChange(ExpressionControllerMSB, 64))
  processEvent(ctx, controlChange(ChannelVolumeMSB, 127))
  expect(loudness()).toBeCloseTo(half)
})
