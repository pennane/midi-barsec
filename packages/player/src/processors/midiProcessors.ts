import { Spec, Util } from 'parser'

import { MAX_VIBRATO_CENTS } from '../constants'
import { Channel, EventProcessor, Note, PlaybackContext } from '../models'
import { getOrCreateChannel } from './lib'

/** Bends the notes already sounding, and any played after */
const setPitchBend = (
  ctx: PlaybackContext,
  channel: Channel,
  pitchBend: number
) => {
  channel.pitchBend = pitchBend

  const bendMultiplier = Util.pitchBendToMultiplier(pitchBend)

  for (const note of channel.notes.values()) {
    for (const oscillator of note.oscillators) {
      oscillator.frequency.setValueAtTime(
        note.baseFrequency * bendMultiplier,
        ctx.scheduledTime
      )
    }
  }
}

const setPressure = (
  ctx: PlaybackContext,
  channel: Channel,
  pressure: number
) => {
  channel.pressure = pressure

  for (const note of channel.notes.values()) {
    const modulatedGain = note.baseGain * (1 + pressure * 0.1)
    const finalGain = Math.min(modulatedGain, 1)
    note.gain.gain.linearRampToValueAtTime(finalGain, ctx.scheduledTime)
  }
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

export const voiceMessageProcessors = {
  noteOn: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    const velocity = (event.data2 ?? 0) / 127
    const noteNumber = event.data1
    const existingNote = channel.notes.get(noteNumber)

    if (existingNote) {
      try {
        channel.instrument(ctx).stopNote(ctx, channel, existingNote, {
          reapplied: existingNote.keyReleased
        })
      } catch {}
      channel.notes.delete(noteNumber)
    }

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
    setPressure(ctx, channel, (event.data1 ?? 0) / 127)
  },
  programChange: (ctx, event) => {
    if (ctx.strategies.instruments.type === 'disabled') return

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

    channel.gain.gain.setValueAtTime(
      channel.volume * channel.expression,
      ctx.scheduledTime
    )
  },
  [Spec.MidiControllerChange.PanMSB]: (ctx, event) => {
    const channel = getOrCreateChannel(ctx, event.channel)
    if (!channel || event.data2 === undefined) return

    const pan = (event.data2 - 64) / 64 // Convert 0–127 to -1.0–1.0
    channel.panner.pan.setValueAtTime(pan, ctx.scheduledTime)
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
    if (channel.pressure > 0) setPressure(ctx, channel, 0)
    channel.expression = 1
    channel.gain.gain.setValueAtTime(
      channel.volume * channel.expression,
      ctx.scheduledTime
    )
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

    channel.gain.gain.setValueAtTime(
      channel.volume * channel.expression,
      ctx.scheduledTime
    )
  }
} as {
  [key in Spec.MidiControllerChange]?: EventProcessor<Spec.MidiChannelControllerChangeMessage>
}
