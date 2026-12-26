import { MidiPlayer } from 'player'

async function toggle(player: MidiPlayer): Promise<void> {
  if (player.isPlaying()) {
    player.pause()
  } else {
    void player.play()
  }
}

export function initPlaybackController(player: MidiPlayer): void {
  const playButton = document.getElementById('play')!
  playButton.addEventListener('click', () => toggle(player))
  player.addEventListener('progressUpdate', ({ isPlaying }) => {
    playButton.classList.toggle('playing', isPlaying)
    playButton.ariaLabel = isPlaying ? 'Pause' : 'Play'
  })

  document
    .getElementById('display')!
    .addEventListener('click', () => toggle(player))
  document.addEventListener('keydown', async (event) => {
    if (event.code !== 'Space' || event.repeat) return
    event.preventDefault()
    await toggle(player)
  })
}
