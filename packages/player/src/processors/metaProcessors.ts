import { readSongText, SongText, Spec, Util } from 'parser'

import { EventProcessor } from '../models'

/** When it is heard, not when it is queued */
export const announce: EventProcessor<SongText> = (ctx, text) => {
  const currentTime = ctx.audioContext.currentTime
  const delaySeconds = Math.max(0, ctx.scheduledTime - currentTime)
  const delayMs = delaySeconds * 1000
  setTimeout(() => {
    if (ctx.stopped) return
    ctx.emit('announcement', text)
  }, delayMs)
}

const announceMessage: EventProcessor<Spec.MetaEvent> = (ctx, event) =>
  announce(ctx, readSongText(event, ctx.isKaraoke))

const setTempo: EventProcessor<Spec.MetaEvent> = (ctx, event) => {
  const newTempo = Util.readUint24BE(event.data, 0)
  ctx.tickDuration = Util.calculateTickDuration(newTempo, ctx.division)
}

export const metaProcessors = {
  [Spec.MetaEventType.SetTempo]: setTempo,
  [Spec.MetaEventType.Lyric]: announceMessage,
  [Spec.MetaEventType.CopyrightNotice]: announceMessage,
  [Spec.MetaEventType.EndOfTrack]: () => {}, // other tracks may still be playing
  [Spec.MetaEventType.TextEvent]: announceMessage
} as { [key in Spec.MetaEventType]?: EventProcessor<Spec.MetaEvent> }
