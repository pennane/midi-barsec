import { Playlist } from '../playlist'
import { Song } from '../songStorage'

const editor = document.getElementById('song-editor') as HTMLDialogElement
const form = editor.querySelector('form')!
const titleInput = document.getElementById(
  'song-title-input'
) as HTMLInputElement
const artistInput = document.getElementById(
  'song-artist-input'
) as HTMLInputElement
const yearInput = document.getElementById('song-year-input') as HTMLInputElement
const fileName = document.getElementById('song-file-name')!
const details = document.getElementById('song-details')!
const cancelButton = document.getElementById('song-editor-cancel')!

export function openSongEditor(playlist: Playlist, song: Song): void {
  titleInput.value = song.title
  artistInput.value = song.artist ?? ''
  yearInput.value = String(song.year ?? '')
  fileName.textContent = song.fileName

  const { channelCount, initialBpm } = song.details
  const channels = channelCount === 1 ? 'channel' : 'channels'
  details.textContent = `${channelCount} ${channels} · ${initialBpm} bpm`

  form.onsubmit = () => {
    void playlist.edit(song, {
      title: titleInput.value.trim() || song.title,
      artist: artistInput.value.trim() || null,
      year: Number(yearInput.value) || null,
      trackNumber: song.trackNumber
    })
  }
  editor.showModal()
  titleInput.select()
}

export function initSongEditor(): void {
  cancelButton.addEventListener('click', () => editor.close())
  // Keeps space and Esc from also controlling the player and the sidebar
  editor.addEventListener('keydown', (event) => event.stopPropagation())
}
