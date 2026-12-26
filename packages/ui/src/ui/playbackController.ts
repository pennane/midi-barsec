import { MidiPlayer } from 'player'

async function toggle(player: MidiPlayer): Promise<void> {
  if (player.isPlaying()) {
    player.pause()
  } else {
    void player.play()
  }
}

export function initPlaybackController(player: MidiPlayer): void {
  document
    .getElementById('display')!
    .addEventListener('click', () => toggle(player))
  document.addEventListener('keydown', async (event) => {
    if (event.code !== 'Space' || event.repeat) return
    event.preventDefault()
    await toggle(player)
  })
}
