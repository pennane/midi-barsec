import { MidiPlayer } from 'player'
import { Playlist } from '../playlist'
import { wavFileName } from '../songTitle'
import { encodeWav, levelAndTrim } from '../wav'

const DOWNLOAD_STARTED_MS = 10_000

const button = document.getElementById('save-wav') as HTMLButtonElement
const LABEL = button.textContent

function download(file: ArrayBuffer, fileName: string): void {
  const url = URL.createObjectURL(new Blob([file], { type: 'audio/wav' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_STARTED_MS)
}

const showProgress = (progress: number) => {
  button.textContent = `saving ${Math.floor(progress * 100)}%`
}

export function initSaveWavButton(
  player: MidiPlayer,
  playlist: Playlist
): void {
  button.addEventListener('click', async () => {
    const { current } = playlist
    const fileName = current ? wavFileName(current) : 'song.wav'
    button.disabled = true
    showProgress(0)

    try {
      const sound = await player.render(showProgress)
      const ears = [sound.getChannelData(0), sound.getChannelData(1)]
      download(encodeWav(levelAndTrim(ears), sound.sampleRate), fileName)
      button.textContent = LABEL
    } catch (error) {
      console.error('Failed to save the song:', error)
      button.textContent = 'saving failed'
    }
    button.disabled = false
  })
}
