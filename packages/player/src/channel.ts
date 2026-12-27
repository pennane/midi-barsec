import { Spec } from 'parser'
import { instruments, instrumentsForProgramNumber } from './sounds/instruments'
import {
  Channel,
  Instrument,
  PlaybackContext,
  SoundChannel,
  SoundStyle
} from './models'
import { synthOf } from './sounds/sounds'

export const NO_PARAMETER = { msb: 127, lsb: 127 }

const instrumentHandler = (channelIndex: number) => {
  const defaultInstrument = instruments.basic.default()
  let programInstruments: Record<SoundStyle, Instrument> = {
    chiptune: defaultInstrument,
    rich: defaultInstrument
  }

  return {
    instrument: ({ strategies }: PlaybackContext) =>
      synthOf(strategies, channelIndex) ?? programInstruments[strategies.style],
    updateProgram: (programNumber: Spec.GeneralMidiInstrument.Instrument) => {
      programInstruments = instrumentsForProgramNumber(programNumber)
    }
  }
}

export function createSoundChannel(
  audioContext: AudioContext,
  destination: AudioNode
): SoundChannel {
  const gain = audioContext.createGain()
  const panner = audioContext.createStereoPanner()
  panner.connect(gain)
  gain.connect(destination)

  const vibratoCents = audioContext.createGain()
  vibratoCents.gain.value = 0

  return {
    gain,
    panner,
    vibratoCents,
    notes: new Map(),
    amps: new Map(),
    pitchBend: 0,
    pitchBendRange: { semitones: 2, cents: 0 }
  }
}

export function getOrCreateChannel(
  ctx: PlaybackContext,
  channelIndex: number
): Channel {
  let channel = ctx.channels.get(channelIndex)
  if (channel) return channel

  const soundChannel = createSoundChannel(
    ctx.audioContext,
    ctx.outputs.channels[channelIndex].sound
  )
  ctx.vibrato.connect(soundChannel.vibratoCents)

  channel = {
    ...soundChannel,
    ...instrumentHandler(channelIndex),
    pedalDown: false,
    registeredParameter: NO_PARAMETER,
    expression: 1,
    volume: 1,
    pressure: 0
  }
  ctx.channels.set(channelIndex, channel)

  return channel
}
