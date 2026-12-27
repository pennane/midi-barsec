import { Spec } from 'parser'
import { expect, test } from 'vitest'
import { ControllerGroup } from '../src/models'
import { processEvent } from '../src/processors/eventProcessors'
import {
  bendFullyUp,
  controlChange,
  createTestContext,
  noteOff,
  noteOn,
  vibratoCentsOf
} from './helpers'

const {
  AllNotesOff,
  ChannelVolumeMSB,
  DataEntryMSB,
  Effects1Depth,
  ExpressionControllerMSB,
  ModulationWheelMSB,
  PanMSB,
  RegisteredParameterLSB,
  RegisteredParameterMSB,
  SustainPedal
} = Spec.MidiControllerChange

const HARD_LEFT = 0
const A4 = 69
const A4_HZ = 440

const playWithout = (...ignored: ControllerGroup[]) => {
  const { ctx, oscillators } = createTestContext()
  for (const group of ignored) ctx.strategies[group] = { type: 'disabled' }

  processEvent(ctx, controlChange(ChannelVolumeMSB, 0))
  processEvent(ctx, controlChange(ExpressionControllerMSB, 0))
  processEvent(ctx, controlChange(PanMSB, HARD_LEFT))
  processEvent(ctx, controlChange(ModulationWheelMSB, 127))
  processEvent(ctx, controlChange(Effects1Depth, 127))
  processEvent(ctx, controlChange(SustainPedal, 127))
  processEvent(ctx, noteOn(A4))
  processEvent(ctx, noteOff(A4))

  const channel = ctx.channels.get(0)!
  return {
    volume: channel.gain.gain.value,
    pan: channel.panner.pan.value,
    isHeldByPedal: !oscillators[0].stopped,
    vibratoCents: vibratoCentsOf(oscillators[0]),
    reverb: ctx.outputs.channels[0].reverbSend.gain.value
  }
}

const asWritten = {
  volume: 0,
  pan: -1,
  isHeldByPedal: true,
  vibratoCents: 50,
  reverb: 1
}

test('each group of controllers is ignored on its own', () => {
  expect(playWithout()).toEqual(asWritten)
  expect(playWithout('mix')).toEqual({ ...asWritten, volume: 1, pan: 0 })
  expect(playWithout('pedal')).toEqual({ ...asWritten, isHeldByPedal: false })
  expect(playWithout('effects')).toEqual({
    ...asWritten,
    vibratoCents: 0,
    reverb: 0
  })
})

test('bend range and all notes off are followed with every group ignored', () => {
  const { ctx, oscillators } = createTestContext()
  ctx.strategies.mix = { type: 'disabled' }
  ctx.strategies.pedal = { type: 'disabled' }
  ctx.strategies.effects = { type: 'disabled' }

  processEvent(ctx, controlChange(RegisteredParameterMSB, 0))
  processEvent(ctx, controlChange(RegisteredParameterLSB, 0))
  processEvent(ctx, controlChange(DataEntryMSB, 12))
  processEvent(ctx, noteOn(A4))
  processEvent(ctx, bendFullyUp())
  const octaveUpHz = A4_HZ * 2
  expect(Math.abs(oscillators[0].frequency.value - octaveUpHz)).toBeLessThan(1)

  processEvent(ctx, controlChange(AllNotesOff, 0))
  expect(oscillators[0].stopped).toBe(true)
})
