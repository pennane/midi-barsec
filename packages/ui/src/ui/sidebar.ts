import { Playlist } from '../playlist'
import { initSongList, renderSongList } from './songList'
import { showToast } from './textAnnouncer'

const SIDEBAR_OPEN = 'sidebarOpen'

const sidebar = document.getElementById('sidebar')!
const sidebarToggle = document.getElementById('sidebar-toggle')!
const songInput = document.getElementById('song-input') as HTMLInputElement
const previousButton = document.getElementById('previous')!
const nextButton = document.getElementById('next') as HTMLButtonElement
const currentTitle = document.getElementById('current-title')!
const currentArtist = document.getElementById('current-artist')!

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

function render(playlist: Playlist): void {
  renderSongList(playlist)
  nextButton.disabled = !playlist.neighbor(1)
  currentTitle.textContent = playlist.current?.title ?? ''
  currentArtist.textContent = playlist.current?.artist ?? ''
}

export function initSidebar(playlist: Playlist): void {
  initSongList(playlist)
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
