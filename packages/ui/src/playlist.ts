import { createMidiParser, readSongDetails } from 'parser'
import { MidiPlayer, outputOf, Part } from 'player'
import {
  insertAfterAtRandom,
  moveAfter,
  neighborOf,
  parseRepeat,
  Repeat,
  shuffleFrom
} from './playOrder'
import {
  createQueue,
  hasSameSongs,
  moveTo,
  Queue,
  removeFromQueue
} from './playQueue'
import { formatOrder, parseOrder, SongOrder, sortSongs } from './songOrder'
import {
  addSong,
  listSongs,
  removeSong,
  Song,
  updateSong
} from './songStorage'
import { readFileName, SongTitle } from './songTitle'
import { SoundChoice, SoundPicks } from './soundPicks'

const LAST_SONG_ID = 'lastSongId'
const SONG_ORDER = 'songOrder'
const SHUFFLED = 'shuffled'
const REPEAT = 'repeat'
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
  repeat = parseRepeat(localStorage.getItem(REPEAT))
  onChange = () => {}
  private queue: Queue<Song> = { songs: [], queuedByHand: [] }
  private shuffled = false

  constructor(
    private readonly player: MidiPlayer,
    private readonly soundPicks: SoundPicks
  ) {
    player.addEventListener('ended', () => {
      if (this.repeat === 'one') void this.player.play()
      else void this.next()
    })
  }

  async restore(): Promise<void> {
    this.songs = await listSongs()
    const lastSongId = Number(localStorage.getItem(LAST_SONG_ID))
    const song = this.songs.find(({ id }) => id === lastSongId) ?? this.songs[0]
    this.queue = createQueue(this.sortedSongs(), song, [])
    if (song) await this.select(song)
    this.setShuffled(localStorage.getItem(SHUFFLED) === 'true')
  }

  sortedSongs(): Song[] {
    return sortSongs(this.songs, this.order)
  }

  setOrder(order: SongOrder): void {
    this.order = order
    localStorage.setItem(SONG_ORDER, formatOrder(order))
    this.onChange()
  }

  isShuffled(): boolean {
    return this.shuffled
  }

  setShuffled(isShuffled: boolean): void {
    this.shuffled = isShuffled
    this.fillQueue(this.queue.songs, this.current)
    localStorage.setItem(SHUFFLED, String(isShuffled))
    this.onChange()
  }

  private fillQueue(songs: readonly Song[], first: Song | undefined): void {
    const ordered =
      this.shuffled && first
        ? shuffleFrom(first, songs)
        : sortSongs(songs, this.order)
    this.queue = createQueue(ordered, first, this.queue.queuedByHand)
  }

  setRepeat(repeat: Repeat): void {
    this.repeat = repeat
    localStorage.setItem(REPEAT, repeat)
    this.onChange()
  }

  findDuplicate(file: ArrayBuffer): Song | undefined {
    return this.songs.find((song) => isSameFile(song.file, file))
  }

  async add(fileName: string, file: ArrayBuffer): Promise<void> {
    const details = readSongDetails(createMidiParser(file))
    if (details.channelCount === 0) throw new Error('The song has no notes')

    const newSong = { ...readFileName(fileName), fileName, details, file }
    const song = await addSong(newSong)
    const playsAllSongs = hasSameSongs(this.queue.songs, this.songs)
    this.songs.push(song)
    if (playsAllSongs) this.addToEnd(song)
    this.onChange()
  }

  /** Anywhere among the songs to come in a shuffle */
  private addToEnd(song: Song): void {
    const { songs, queuedByHand } = this.queue
    this.queue = createQueue(
      this.shuffled
        ? insertAfterAtRandom(songs, this.current, song)
        : [...songs, song],
      this.current,
      queuedByHand
    )
  }

  async edit(song: Song, songTitle: SongTitle): Promise<void> {
    await updateSong({ ...song, ...songTitle })
    Object.assign(song, songTitle)
    this.onChange()
  }

  /** Without a sound, the channel plays like the rest of the song */
  async pickSound(channel: number, sound?: SoundChoice): Promise<void> {
    const channelSounds = {
      ...this.soundPicks.channelPicks,
      [channel]: sound
    }
    this.soundPicks.pickForChannels(channelSounds)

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
      const replacement = [this.neighbor(1), this.neighbor(-1)].find(
        (other) => other && other !== song
      )
      this.player.pause()
      this.current = undefined
      if (replacement) await this.select(replacement)
      if (replacement && wasPlaying) await this.player.play()
    }

    this.songs = this.songs.filter((other) => other !== song)
    this.queue = removeFromQueue(this.queue, song)
    this.onChange()
  }

  /** Continues with the other listed songs */
  async playFrom(listed: readonly Song[], song: Song): Promise<void> {
    const { songs, queuedByHand } = this.queue
    if (this.shuffled && hasSameSongs(songs, listed)) {
      // The songs still to come stay ahead
      const shuffled = moveAfter(songs, this.current, song)
      this.queue = createQueue(shuffled, song, queuedByHand)
    } else {
      this.fillQueue(listed, song)
    }
    await this.play(song)
  }

  private async play(song: Song): Promise<void> {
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
    return neighborOf(this.queue.songs, this.current, offset, this.repeat)
  }

  private async select(song: Song): Promise<void> {
    const midi = createMidiParser(song.file)
    this.player.pause()
    this.soundPicks.pickForChannels(song.channelSounds ?? {})
    await this.player.load(midi)
    for (const [part, volume] of song.volumes) {
      this.player.setVolume(outputOf(this.player.outputs, part), volume)
    }
    this.current = song
    this.queue = moveTo(this.queue, song)
    localStorage.setItem(LAST_SONG_ID, String(song.id))
    this.onChange()
  }
}
