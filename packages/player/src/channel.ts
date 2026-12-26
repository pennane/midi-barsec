import { Spec } from 'parser'
import { instruments, instrumentsForProgramNumber } from './sounds/instruments'
import { Channel, Instrument, PlaybackContext, SoundStyle } from './models'
import { soundOf, SOUNDS } from './sounds/sounds'

export const NO_PARAMETER = { msb: 127, lsb: 127 }

const instrumentHandler = (channelIndex: number) => {
  const defaultInstrument = instruments.basic.default()
  let programInstruments: Record<SoundStyle, Instrument> = {
    chiptune: defaultInstrument,
    rich: defaultInstrument
  }

  return {
    instrument: (ctx: PlaybackContext) => {
      const sound = soundOf(ctx.strategies, channelIndex)
      const instruments =
        sound === 'as written' ? programInstruments : SOUNDS[sound]
      return instruments[ctx.strategies.style]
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
    ...instrumentHandler(channelIndex),
    notes: new Map(),
    amps: new Map(),
    pedalDown: false,
    pitchBend: 0,
    pitchBendRange: { semitones: 2, cents: 0 },
    registeredParameter: NO_PARAMETER,
    expression: 1,
    volume: 1,
    pressure: 0
  }
  ctx.channels.set(channelIndex, channel)

  return channel
}
