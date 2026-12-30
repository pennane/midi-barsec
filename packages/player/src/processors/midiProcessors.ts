import { Spec } from 'parser'

import { MAX_VIBRATO_CENTS } from '../constants'
import { Channel, EventProcessor, Note, PlaybackContext } from '../models'
import { bendMultiplier } from '../sounds/pitchBend'
import { getOrCreateChannel, NO_PARAMETER } from '../channel'
import { reverbLevel } from '../reverb'

/** Bends the notes already sounding, and any played after */
const setPitchBend = (
  ctx: PlaybackContext,
  channel: Channel,
  pitchBend: number
) => {
  channel.pitchBend = pitchBend

  const multiplier = bendMultiplier(channel)

  for (const note of channel.notes.values()) {
    for (const oscillator of note.pitched) {
      oscillator.frequency.setValueAtTime(
        note.baseFrequency * multiplier,
        ctx.scheduledTime
      )
    }
  }
}

/** The only registered parameter we support, others are ignored */
const setPitchBendRange = (
  ctx: PlaybackContext,
  channel: Channel,
  range: Channel['pitchBendRange']
) => {
  const { msb, lsb } = channel.registeredParameter
  const isPitchBendRange = msb === 0 && lsb === 0
  if (!isPitchBendRange) return

  channel.pitchBendRange = range
  setPitchBend(ctx, channel, channel.pitchBend)
}

const LOUDER_AT_FULL_PRESSURE = 0.1

/** Squared, as half the wave still sounds much louder than half as loud */
const updateLoudness = (ctx: PlaybackContext, channel: Channel) => {
  channel.gain.gain.setValueAtTime(
    (channel.volume * channel.expression) ** 2 *
      (1 + channel.pressure * LOUDER_AT_FULL_PRESSURE),
    ctx.scheduledTime
  )
}

const releaseKey = (ctx: PlaybackContext, channel: Channel, note: Note) => {
  if (channel.pedalDown) {
    note.keyReleased = true
  } else {
    channel.instrument(ctx).stopNote(ctx, channel, note, { reapplied: false })
    channel.notes.delete(note.noteNumber)
  }
}

const liftSustainPedal = (ctx: PlaybackContext, channel: Channel) => {
  channel.pedalDown = false

  for (const note of channel.notes.values()) {
    if (note.keyReleased) {
      channel.instrument(ctx).stopNote(ctx, channel, note, { reapplied: false })
    }
  }
}

/** Makes room for a new note on the same key */
export const stopStruckAgain: EventProcessor<Spec.MidiChannelMessage> = (
  ctx,
  event
) => {
  const channel = getOrCreateChannel(ctx, event.channel)
  const note = channel.notes.get(event.data1)
  if (!note) return

  try {
    channel.instrument(ctx).stopNote(ctx, channel, note, {
      reapplied: note.keyReleased
    })
  } catch {}
  channel.notes.delete(event.data1)
}

export const voiceMessageProcessors = {
  noteOn: (ctx, event) => {
    stopStruckAgain(ctx, event)
    const channel = getOrCreateChannel(ctx, event.channel)
    const velocity = (event.data2 ?? 0) / 127
    const noteNumber = event.data1

    const newNote = channel.instrument(ctx).playNote(ctx, channel, {
      noteNumber,
      velocity
    })

    channel.notes.set(noteNumber, newNote)
    ctx.emit('noteQueued', {
      output: ctx.outputs.channels[event.channel],
      startSeconds: ctx.scheduledTime
    })
  },
  noteOff: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    const noteNumber = event.data1
    const note = channel.notes.get(noteNumber)
    if (!note) return

    releaseKey(ctx, channel, note)
  },
  pitchBend: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    const lsb = event.data1 ?? 0
    const msb = event.data2 ?? 0
    const value = ((msb << 7) | lsb) - 8192 // 14-bit value, centered on 0
    setPitchBend(ctx, channel, value)
  },
  channelPressure: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    channel.pressure = (event.data1 ?? 0) / 127
    updateLoudness(ctx, channel)
  },
  programChange: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    channel.updateProgram(
      (event.data1 as Spec.GeneralMidiInstrument.Instrument) ?? 0
    )
  }
} as const satisfies Record<string, EventProcessor<Spec.MidiChannelMessage>>

export const controllerProcessors = {
  [Spec.MidiControllerChange.ModulationWheelMSB]: (ctx, event) => {
    if (event.data2 === undefined) return
    const channel = getOrCreateChannel(ctx, event.channel)

    channel.vibratoCents.gain.setValueAtTime(
      (event.data2 / 127) * MAX_VIBRATO_CENTS,
      ctx.scheduledTime
    )
  },
  [Spec.MidiControllerChange.ChannelVolumeMSB]: (ctx, event) => {
    if (event.data2 === undefined) return
    const channel = getOrCreateChannel(ctx, event.channel)
    channel.volume = event.data2 / 127

    updateLoudness(ctx, channel)
  },
  [Spec.MidiControllerChange.PanMSB]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    if (!channel || event.data2 === undefined) return

    const pan = (event.data2 - 64) / 64 // Convert 0–127 to -1.0–1.0
    channel.panner.pan.setValueAtTime(pan, ctx.scheduledTime)
  },
  [Spec.MidiControllerChange.Effects1Depth]: (ctx, event) => {
    const written = (event.data2 ?? 0) / 127
    const { reverbSend } = ctx.outputs.channels[event.channel]
    reverbSend.gain.setValueAtTime(
      reverbLevel(ctx.strategies.reverb, written),
      ctx.scheduledTime
    )
  },
  [Spec.MidiControllerChange.SustainPedal]: (ctx, event) => {
    if (event.data2 === undefined) return
    const isDown = event.data2 >= 64
    const channel = getOrCreateChannel(ctx, event.channel)

    if (isDown) {
      channel.pedalDown = true
    } else {
      liftSustainPedal(ctx, channel)
    }
  },
  [Spec.MidiControllerChange.ResetAllControllers]: (ctx, event): void => {
    const channel = ctx.channels.get(event.channel)
    if (!channel) return

    liftSustainPedal(ctx, channel)
    setPitchBend(ctx, channel, 0)
    channel.vibratoCents.gain.setValueAtTime(0, ctx.scheduledTime)
    channel.pressure = 0
    channel.expression = 1
    channel.registeredParameter = NO_PARAMETER
    updateLoudness(ctx, channel)
  },
  [Spec.MidiControllerChange.RegisteredParameterMSB]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    const msb = event.data2 ?? 0
    channel.registeredParameter = { ...channel.registeredParameter, msb }
  },
  [Spec.MidiControllerChange.RegisteredParameterLSB]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    const lsb = event.data2 ?? 0
    channel.registeredParameter = { ...channel.registeredParameter, lsb }
  },
  [Spec.MidiControllerChange.NonRegisteredParameterMSB]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    channel.registeredParameter = NO_PARAMETER
  },
  [Spec.MidiControllerChange.NonRegisteredParameterLSB]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    channel.registeredParameter = NO_PARAMETER
  },
  [Spec.MidiControllerChange.DataEntryMSB]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    const semitones = event.data2 ?? 0
    setPitchBendRange(ctx, channel, { ...channel.pitchBendRange, semitones })
  },
  [Spec.MidiControllerChange.DataEntryLSB]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    const cents = event.data2 ?? 0
    setPitchBendRange(ctx, channel, { ...channel.pitchBendRange, cents })
  },
  [Spec.MidiControllerChange.AllNotesOff]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    for (const note of channel.notes.values()) {
      releaseKey(ctx, channel, note)
    }
  },
  [Spec.MidiControllerChange.ExpressionControllerMSB]: (ctx, event) => {
    const value = event.data2 ?? 0
    const channel = getOrCreateChannel(ctx, event.channel)
    channel.expression = value / 127

    updateLoudness(ctx, channel)
  }
} as {
  [key in Spec.MidiControllerChange]?: EventProcessor<Spec.MidiChannelControllerChangeMessage>
}
