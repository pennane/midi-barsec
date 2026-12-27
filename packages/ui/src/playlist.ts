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
  addToQueue,
  createQueue,
  hasSameSongs,
  moveTo,
  Queue,
  removeFromQueue,
  songsToCome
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
  /** What turning the shuffle off goes back to */
  private unshuffled: readonly Song[] = []
  private shuffled = false

  constructor(
    private readonly player: MidiPlayer,
    private readonly soundPicks: SoundPicks
  ) {
    player.addEventListener('ended', () => {
      if (this.repeat === 'one') void this.player.play()
      else if (this.neighbor(1)) void this.next()
    })
  }

  async restore(): Promise<void> {
    this.songs = await listSongs()
    const lastSongId = Number(localStorage.getItem(LAST_SONG_ID))
    const song = this.songs.find(({ id }) => id === lastSongId) ?? this.songs[0]
    this.setQueue(createQueue(this.sortedSongs(), song, []))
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
    const songs =
      isShuffled && this.current
        ? shuffleFrom(this.current, this.unshuffled)
        : this.unshuffled
    this.shuffled = isShuffled
    this.setQueue(createQueue(songs, this.current, this.queue.queuedByHand))
    localStorage.setItem(SHUFFLED, String(isShuffled))
    this.onChange()
  }

  private setQueue(queue: Queue<Song>, current = this.current): void {
    this.queue = queue
    this.updateRepeating()
    this.unshuffled = this.shuffled
      ? createQueue(this.unshuffled, current, queue.queuedByHand).songs
      : queue.songs
  }

  private updateRepeating(): void {
    const isOnlySong = this.queue.songs.length === 1
    this.player.setRepeating(
      this.repeat === 'one' || (this.repeat === 'all' && isOnlySong)
    )
  }

  setRepeat(repeat: Repeat): void {
    this.repeat = repeat
    this.updateRepeating()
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
    const longer = this.shuffled
      ? insertAfterAtRandom(songs, this.current, song)
      : [...songs, song]
    this.unshuffled = [...this.unshuffled, song]
    this.setQueue(createQueue(longer, this.current, queuedByHand))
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
    this.unshuffled = this.unshuffled.filter((other) => other !== song)
    this.setQueue(removeFromQueue(this.queue, song))
    this.onChange()
  }

  /** The same songs aren't mixed again, so the ones to come stay ahead */
  private shuffleListed(
    songs: readonly Song[],
    listed: readonly Song[],
    first: Song
  ): Song[] {
    return hasSameSongs(songs, listed)
      ? moveAfter(songs, this.current, first)
      : shuffleFrom(first, listed)
  }

  /** Continues with the other listed songs */
  async playFrom(listed: readonly Song[], song: Song): Promise<void> {
    const { songs, queuedByHand } = this.queue
    this.unshuffled = listed
    this.setQueue(
      createQueue(
        this.shuffled ? this.shuffleListed(songs, listed, song) : listed,
        song,
        queuedByHand
      ),
      song
    )
    await this.play(song)
  }

  /** The current song and the ones after it */
  queuedSongs(): readonly Song[] {
    return songsToCome(this.queue, this.current, this.repeat)
  }

  queuedByHandCount(): number {
    return this.queue.queuedByHand.length
  }

  addToQueue(song: Song): void {
    this.setQueue(addToQueue(this.queue, this.current, song))
    this.onChange()
  }

  removeFromQueue(song: Song): void {
    this.unshuffled = this.unshuffled.filter((other) => other !== song)
    this.setQueue(removeFromQueue(this.queue, song))
    this.onChange()
  }

  async play(song: Song): Promise<void> {
    await this.select(song)
    await this.player.play()
  }

  /** Skipping the last song ends it */
  async next(): Promise<void> {
    const song = this.neighbor(1)
    if (song) {
      await this.play(song)
    } else {
      this.player.pause()
      this.player.seek(0)
    }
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
    this.setQueue(moveTo(this.queue, song), song)
    localStorage.setItem(LAST_SONG_ID, String(song.id))
    this.onChange()
  }
}
