import { MidiPlayer, MidiPlayerEventMap } from 'player'

type CountedEvent = { event: true; path: string; title: string }

declare global {
  var goatcounter: { count?: (event: CountedEvent) => void } | undefined
}

export function countFirstPlay(player: MidiPlayer): void {
  const countWhenPlaying = ({
    isPlaying
  }: MidiPlayerEventMap['progressUpdate']) => {
    if (!isPlaying) return
    player.removeEventListener('progressUpdate', countWhenPlaying)
    globalThis.goatcounter?.count?.({
      event: true,
      path: `${location.host} played a song`,
      title: ''
    })
  }
  player.addEventListener('progressUpdate', countWhenPlaying)
}
