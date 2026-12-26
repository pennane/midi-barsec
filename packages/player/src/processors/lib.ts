import { Spec } from 'parser'
import { instrumentForProgramNumber, instruments, silent } from '../instruments'
import { Channel, PlaybackContext } from '../models'

const instrumentHandler = () => {
  let programInstrument = instruments.basic.default()

  return {
    instrument: (ctx: PlaybackContext) => {
      if (ctx.strategies.instruments.type === 'disabled') {
        return silent
      } else if (ctx.strategies.instruments.type === 'fixed') {
        return ctx.strategies.instruments.instrument
      }
      return programInstrument
    },
    updateProgram: (programNumber: Spec.GeneralMidiInstrument.Instrument) => {
      programInstrument = instrumentForProgramNumber(programNumber)
    }
  }
}

export function getOrCreateChannel(
  ctx: PlaybackContext,
  channelIndex: number
): Channel {
  let channel = ctx.channels.get(channelIndex)
  if (channel) return channel

  const gain = ctx.audioContext.createGain()
  const panner = ctx.audioContext.createStereoPanner()
  panner.connect(gain)
  gain.connect(ctx.gainNode)

  const vibratoCents = ctx.audioContext.createGain()
  vibratoCents.gain.value = 0
  ctx.vibrato.connect(vibratoCents)

  channel = {
    gain,
    panner,
    vibratoCents,
    ...instrumentHandler(),
    notes: new Map(),
    pedalDown: false,
    pitchBend: 0,
    expression: 1,
    volume: 1,
    pressure: 0
  }
  ctx.channels.set(channelIndex, channel)

  return channel
}
