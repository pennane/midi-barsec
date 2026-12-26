import { nextRepeat, Repeat } from '../playOrder'
import { Playlist } from '../playlist'

const REPEAT_LABELS: Record<Repeat, string> = {
  off: 'Repeat: off',
  all: 'Repeat: all songs',
  one: 'Repeat: this song'
}

export function initPlayOrderButtons(playlist: Playlist): void {
  const shuffleButton = document.getElementById('shuffle')!
  const repeatButton = document.getElementById('repeat')!

  const show = () => {
    shuffleButton.ariaPressed = String(playlist.isShuffled())
    repeatButton.dataset.repeat = playlist.repeat
    repeatButton.ariaLabel = REPEAT_LABELS[playlist.repeat]
    repeatButton.title = REPEAT_LABELS[playlist.repeat]
  }

  shuffleButton.addEventListener('click', () => {
    playlist.setShuffled(!playlist.isShuffled())
    show()
  })
  repeatButton.addEventListener('click', () => {
    playlist.setRepeat(nextRepeat(playlist.repeat))
    show()
  })
  show()
}
