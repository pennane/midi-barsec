import { Playlist } from '../playlist'
import { Song } from '../songStorage'
import { formatTime } from './progressBar'
import { openSongEditor } from './songEditor'
import { showToast } from './textAnnouncer'

const SIDEBAR_OPEN = 'sidebarOpen'

const sidebar = document.getElementById('sidebar')!
const sidebarToggle = document.getElementById('sidebar-toggle')!
const songList = document.getElementById('song-list')!
const songInput = document.getElementById('song-input') as HTMLInputElement
const previousButton = document.getElementById('previous')!
const nextButton = document.getElementById('next') as HTMLButtonElement

function setOpen(open: boolean): void {
  sidebar.classList.toggle('open', open)
  sidebarToggle.ariaExpanded = String(open)
  localStorage.setItem(SIDEBAR_OPEN, String(open))
}

async function addFiles(playlist: Playlist, files: File[]): Promise<void> {
  if (files.length > 0) setOpen(true)
  for (const file of files) {
    try {
      const buffer = await file.arrayBuffer()
      const duplicate = playlist.findDuplicate(buffer)
      if (duplicate) showToast(`Already in the list: ${duplicate.title}`)
      else await playlist.add(file.name, buffer)
    } catch (error) {
      console.error(error)
      showToast(`Could not add ${file.name}`)
    }
  }
}

function createSongRow(playlist: Playlist, song: Song): HTMLElement {
  const { durationSeconds, channelCount, initialBpm } = song.details
  const artistAndYear = [song.artist, song.year].filter(Boolean).join(' ')

  const name = document.createElement('span')
  name.className = 'song-name'
  name.textContent = song.title
  name.title = song.fileName

  const details = document.createElement('small')
  details.textContent = [
    ...(artistAndYear ? [artistAndYear] : []),
    formatTime(durationSeconds),
    `${channelCount} ${channelCount === 1 ? 'channel' : 'channels'}`,
    `${initialBpm} bpm`
  ].join(' · ')

  const playButton = document.createElement('button')
  playButton.className = 'song-play'
  playButton.append(name, details)
  playButton.addEventListener('click', () => void playlist.play(song))

  const editButton = document.createElement('button')
  editButton.className = 'song-action'
  editButton.textContent = 'rename'
  editButton.ariaLabel = `Edit ${song.title}`
  editButton.addEventListener('click', () => openSongEditor(playlist, song))

  const removeButton = document.createElement('button')
  removeButton.className = 'song-action'
  removeButton.textContent = 'remove'
  removeButton.ariaLabel = `Remove ${song.title}`
  removeButton.addEventListener('click', () => void playlist.remove(song))

  const actions = document.createElement('div')
  actions.className = 'song-actions'
  actions.append(editButton, removeButton)

  const row = document.createElement('li')
  row.classList.toggle('current', song.id === playlist.current?.id)
  row.append(playButton, actions)
  return row
}

function render(playlist: Playlist): void {
  songList.replaceChildren(
    ...playlist.songs.map((song) => createSongRow(playlist, song))
  )
  nextButton.disabled = !playlist.neighbor(1)
}

export function initSidebar(playlist: Playlist): void {
  playlist.onChange = () => render(playlist)
  render(playlist)

  setOpen(localStorage.getItem(SIDEBAR_OPEN) === 'true')
  sidebarToggle.addEventListener('click', () =>
    setOpen(!sidebar.classList.contains('open'))
  )
  document.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') setOpen(false)
  })

  previousButton.addEventListener('click', () => void playlist.previous())
  nextButton.addEventListener('click', () => void playlist.next())

  songInput.addEventListener('change', () => {
    const files = [...(songInput.files ?? [])]
    songInput.value = ''
    void addFiles(playlist, files)
  })

  document.addEventListener('dragover', (event) => event.preventDefault())
  document.addEventListener('drop', (event) => {
    event.preventDefault()
    void addFiles(playlist, [...(event.dataTransfer?.files ?? [])])
  })
}
