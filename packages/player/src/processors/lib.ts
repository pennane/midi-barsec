import { Spec } from 'parser'
import { instruments, instrumentsForProgramNumber, silent } from '../instruments'
import { Channel, Instrument, PlaybackContext, SoundStyle } from '../models'

const instrumentHandler = () => {
  const defaultInstrument = instruments.basic.default()
  let programInstruments: Record<SoundStyle, Instrument> = {
    chiptune: defaultInstrument,
    rich: defaultInstrument
  }

  return {
    instrument: (ctx: PlaybackContext) => {
      if (ctx.strategies.instruments.type === 'disabled') {
        return silent
      } else if (ctx.strategies.instruments.type === 'fixed') {
        return ctx.strategies.instruments.instrument
      }
      return programInstruments[ctx.strategies.instruments.style]
    },
    updateProgram: (programNumber: Spec.GeneralMidiInstrument.Instrument) => {
      programInstruments = instrumentsForProgramNumber(programNumber)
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
  gain.connect(ctx.outputs.channels[channelIndex].sound)

  const vibratoCents = ctx.audioContext.createGain()
  vibratoCents.gain.value = 0
  ctx.vibrato.connect(vibratoCents)

  channel = {
    gain,
    panner,
    vibratoCents,
    ...instrumentHandler(),
    notes: new Map(),
    amps: new Map(),
    pedalDown: false,
    pitchBend: 0,
    expression: 1,
    volume: 1,
    pressure: 0
  }
  ctx.channels.set(channelIndex, channel)

  return channel
}
