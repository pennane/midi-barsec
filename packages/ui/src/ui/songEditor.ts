import { Playlist } from '../playlist'
import { Song } from '../songStorage'

const editor = document.getElementById('song-editor') as HTMLDialogElement
const form = editor.querySelector('form')!
const nameInput = document.getElementById('song-name-input') as HTMLInputElement
const fileName = document.getElementById('song-file-name')!
const cancelButton = document.getElementById('song-editor-cancel')!

export function openSongEditor(playlist: Playlist, song: Song): void {
  nameInput.value = song.title
  fileName.textContent = song.fileName
  form.onsubmit = () => {
    const name = nameInput.value.trim()
    if (name) void playlist.rename(song, name)
  }
  editor.showModal()
  nameInput.select()
}

export function initSongEditor(): void {
  cancelButton.addEventListener('click', () => editor.close())
  // Keeps space and Esc from also controlling the player and the sidebar
  editor.addEventListener('keydown', (event) => event.stopPropagation())
}
