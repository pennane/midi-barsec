import { LyricPart } from 'parser'
import { MidiPlayer } from 'player'

const LINE_FADED_IN_MS = 400

const target = document.getElementById('announcer')!

let currentLine: HTMLElement | undefined

function createToast(text: string): HTMLElement {
  const toast = document.createElement('div')
  toast.textContent = text
  toast.className = 'toast'
  toast.addEventListener('animationend', () => toast.remove())
  target.append(toast)
  return toast
}

export function showToast(text: string): void {
  if (text.trim()) createToast(text.trim())
}

/** The line stays until a while after its last syllable */
function keepVisible(line: HTMLElement): void {
  for (const animation of line.getAnimations()) {
    if (Number(animation.currentTime) > LINE_FADED_IN_MS) {
      animation.currentTime = LINE_FADED_IN_MS
    }
  }
}

function showLyricPart(part: LyricPart): void {
  if (part.type === 'lineBreak') {
    currentLine = undefined
    return
  }
  if (currentLine?.isConnected) {
    currentLine.textContent += part.text
    keepVisible(currentLine)
  } else if (part.text.trim()) {
    currentLine = createToast(part.text)
    currentLine.classList.add('lyric-line')
  }
}

export function initTextAnnouncer(player: MidiPlayer): void {
  player.addEventListener('announcement', (songText) => {
    if (songText.type === 'notice') showToast(songText.text)
    if (songText.type === 'lyrics') songText.parts.forEach(showLyricPart)
  })
}
