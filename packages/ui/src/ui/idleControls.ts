import { MidiPlayer } from 'player'

const IDLE_AFTER_MS = 3000

/** Leaves only the waves on screen while a song plays undisturbed */
export function initIdleControls(player: MidiPlayer): void {
  const { classList } = document.body
  let lastActivityMs = performance.now()
  let pressOnlyShowsControls = false

  const showControls = () => {
    lastActivityMs = performance.now()
    classList.remove('idle')
  }

  document.addEventListener('pointerdown', () => {
    pressOnlyShowsControls = classList.contains('idle')
    showControls()
  })
  document.addEventListener(
    'click',
    (event) => {
      if (!pressOnlyShowsControls) return
      pressOnlyShowsControls = false
      event.preventDefault()
      event.stopPropagation()
    },
    { capture: true }
  )
  for (const type of ['pointermove', 'keydown', 'focusin']) {
    document.addEventListener(type, showControls)
  }

  player.addEventListener('progressUpdate', ({ isPlaying }) => {
    const isIdle = performance.now() - lastActivityMs > IDLE_AFTER_MS
    classList.toggle('idle', isPlaying && isIdle)
  })
}
