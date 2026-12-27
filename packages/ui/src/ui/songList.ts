import { Playlist } from '../playlist'
import { Column, COLUMNS, isSortedBy, matchesSearch, nextOrder } from '../songOrder'
import { Song } from '../songStorage'
import { formatTime } from './progressBar'
import { openSongEditor } from './songEditor'

const songList = document.getElementById('song-list')!
const columnHeadings = document.getElementById('song-columns')!
const searchInput = document.getElementById('song-search') as HTMLInputElement

const COLUMN_NAMES: Record<Column, string> = {
  title: 'title',
  channels: 'ch',
  time: 'time'
}

function createText(className: string, text: string): HTMLElement {
  const element = document.createElement('span')
  element.className = className
  element.textContent = text
  return element
}

function createAction(name: string, song: Song, act: () => void): HTMLElement {
  const button = document.createElement('button')
  button.className = 'song-action'
  button.textContent = name
  button.ariaLabel = `${name} ${song.title}`
  button.addEventListener('click', act)
  return button
}

function createSongRow(
  playlist: Playlist,
  song: Song,
  play: () => Promise<void>
): HTMLElement {
  const title = createText('song-title', song.title)
  title.title = song.fileName

  const playButton = document.createElement('button')
  playButton.className = 'song-play'
  playButton.append(
    title,
    createText('song-artist', song.artist ?? ''),
    createText('song-channels', String(song.details.channelCount)),
    createText('song-time', formatTime(song.details.durationSeconds))
  )
  playButton.addEventListener('click', () => void play())

  const actions = document.createElement('div')
  actions.className = 'song-actions'
  actions.append(
    createAction('edit', song, () => openSongEditor(playlist, song)),
    createAction('remove', song, () => void playlist.remove(song))
  )

  const row = document.createElement('li')
  row.classList.toggle('current', song.id === playlist.current?.id)
  row.append(playButton, actions)
  return row
}

function renderColumnHeadings(playlist: Playlist): void {
  const { order } = playlist
  const arrow = order.direction === 'ascending' ? '↑' : '↓'

  columnHeadings.querySelectorAll('button').forEach((heading, i) => {
    const column = COLUMNS[i]
    const isSorted = isSortedBy(order, column)
    const name = order.by === 'artist' ? 'artist' : COLUMN_NAMES[column]
    heading.textContent = isSorted ? `${name} ${arrow}` : COLUMN_NAMES[column]
    heading.classList.toggle('current', isSorted)
  })
}

export function renderSongList(playlist: Playlist): void {
  const search = searchInput.value.trim()
  const found = playlist
    .sortedSongs()
    .filter((song) => matchesSearch(song, search))

  renderColumnHeadings(playlist)
  songList.replaceChildren(
    ...found.map((song) =>
      createSongRow(playlist, song, () => playlist.playFrom(found, song))
    )
  )
  if (found.length === 0) songList.textContent = 'nothing found'
}

export function initSongList(playlist: Playlist): void {
  columnHeadings.append(
    ...COLUMNS.map((column) => {
      const heading = document.createElement('button')
      heading.className = `song-${column}`
      heading.title = `Sort by ${column}`
      heading.addEventListener('click', () =>
        playlist.setOrder(nextOrder(playlist.order, column))
      )
      return heading
    })
  )

  searchInput.addEventListener('input', () => renderSongList(playlist))
  // Keeps space from also controlling the player
  searchInput.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape') event.stopPropagation()
  })
}
