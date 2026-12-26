import { Spec } from 'parser'
import { EventProcessor } from '../models'
import { drumGroupOf, getOrCreateDrumBus } from '../drums/drumGroups'
import { DRUM_KIT } from '../drums/drumKit'
import { playDrum } from '../drums/playDrum'

/** Drums are too quiet next to the instruments without this */
const PERCUSSION_BOOST = 2

export const percussionProcessors = {
  noteOn: (ctx, event) => {
    if (ctx.strategies.percussion.type === 'disabled') return

    const drumNumber = event.data1 as Spec.GeneralMidiInstrument.Percussion
    const drum = DRUM_KIT[drumNumber]
    if (!drum) {
      console.info('unhandled drum', event.data1)
      return
    }

    const group = drumGroupOf(drumNumber)
    const velocity = (event.data2 ?? 127) / 127
    playDrum(
      ctx,
      getOrCreateDrumBus(ctx, event.channel, group),
      velocity * drum.volume * PERCUSSION_BOOST,
      drum
    )
    ctx.emit('noteQueued', {
      output: ctx.outputs.drums[group],
      startSeconds: ctx.scheduledTime
    })
  },

  noteOff: (_ctx, _event) => {
    // no-op, percussion designed as shoot and forget
  }
} as const satisfies Record<string, EventProcessor<Spec.MidiChannelMessage>>
