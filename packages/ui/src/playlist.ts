import { createMidiParser, readSongDetails } from 'parser'
import { MidiPlayer, outputOf, Part, SoundChoice } from 'player'
import { formatOrder, parseOrder, SongOrder, sortSongs } from './songOrder'
import {
  addSong,
  listSongs,
  removeSong,
  Song,
  updateSong
} from './songStorage'
import { readFileName, SongTitle } from './songTitle'

const LAST_SONG_ID = 'lastSongId'
const SONG_ORDER = 'songOrder'
const NEAR_START_SECONDS = 3

const isSameFile = (a: ArrayBuffer, b: ArrayBuffer): boolean => {
  if (a.byteLength !== b.byteLength) return false
  const bytes = new Uint8Array(b)
  return new Uint8Array(a).every((byte, i) => byte === bytes[i])
}

export class Playlist {
  songs: Song[] = []
  current?: Song
  order = parseOrder(localStorage.getItem(SONG_ORDER))
  onChange = () => {}

  constructor(private readonly player: MidiPlayer) {
    player.addEventListener('ended', () => void this.next())
  }

  async restore(): Promise<void> {
    this.songs = await listSongs()
    const lastSongId = Number(localStorage.getItem(LAST_SONG_ID))
    const song = this.songs.find(({ id }) => id === lastSongId) ?? this.songs[0]
    if (song) await this.select(song)
  }

  sortedSongs(): Song[] {
    return sortSongs(this.songs, this.order)
  }

  setOrder(order: SongOrder): void {
    this.order = order
    localStorage.setItem(SONG_ORDER, formatOrder(order))
    this.onChange()
  }

  findDuplicate(file: ArrayBuffer): Song | undefined {
    return this.songs.find((song) => isSameFile(song.file, file))
  }

  async add(fileName: string, file: ArrayBuffer): Promise<void> {
    const details = readSongDetails(createMidiParser(file))
    if (details.channelCount === 0) throw new Error('The song has no notes')

    const newSong = { ...readFileName(fileName), fileName, details, file }
    this.songs.push(await addSong(newSong))
    this.onChange()
  }

  async edit(song: Song, songTitle: SongTitle): Promise<void> {
    await updateSong({ ...song, ...songTitle })
    Object.assign(song, songTitle)
    this.onChange()
  }

  /** Without a sound, the channel plays like the rest of the song */
  async pickSound(channel: number, sound?: SoundChoice): Promise<void> {
    const channelSounds = {
      ...this.player.currentStrategies().channelSounds,
      [channel]: sound
    }
    this.player.updateStrategies({ channelSounds })

    if (!this.current) return
    this.current.channelSounds = channelSounds
    await updateSong(this.current)
  }

  async saveVolume(part: Part, volume: number): Promise<void> {
    if (!this.current) return
    this.current.volumes.set(part, volume)
    await updateSong(this.current)
  }

  async remove(song: Song): Promise<void> {
    await removeSong(song.id)

    if (song === this.current) {
      const wasPlaying = this.player.isPlaying()
      const replacement = this.neighbor(1) ?? this.neighbor(-1)
      this.player.pause()
      this.current = undefined
      if (replacement) await this.select(replacement)
      if (replacement && wasPlaying) await this.player.play()
    }

    this.songs = this.songs.filter(({ id }) => id !== song.id)
    this.onChange()
  }

  async play(song: Song): Promise<void> {
    await this.select(song)
    await this.player.play()
  }

  async next(): Promise<void> {
    const song = this.neighbor(1)
    if (song) await this.play(song)
  }

  async previous(): Promise<void> {
    const song = this.neighbor(-1)
    const isNearStart = this.player.position().currentTime < NEAR_START_SECONDS
    if (song && isNearStart) await this.play(song)
    else this.player.seek(0)
  }

  neighbor(offset: 1 | -1): Song | undefined {
    const songs = this.sortedSongs()
    const index = songs.findIndex(({ id }) => id === this.current?.id)
    return songs[index + offset]
  }

  private async select(song: Song): Promise<void> {
    await this.player.load(createMidiParser(song.file), song.channelSounds)
    for (const [part, volume] of song.volumes) {
      this.player.setVolume(outputOf(this.player.outputs, part), volume)
    }
    this.current = song
    localStorage.setItem(LAST_SONG_ID, String(song.id))
    this.onChange()
  }
}
