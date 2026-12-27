import { SongDetails } from 'parser'
import { Part } from 'player'
import { readOldName, SongTitle } from './songTitle'
import { ChannelPicks } from './soundPicks'

export type NewSong = SongTitle & {
  fileName: string
  details: SongDetails
  file: ArrayBuffer
}
export type Song = NewSong & {
  id: number
  addedAtMs: number
  channelSounds?: ChannelPicks
  volumes: Map<Part, number>
}

type SongWithoutVolumes = Omit<Song, 'volumes'>
type SongWithName = Omit<SongWithoutVolumes, keyof SongTitle> & { name: string }
type SongWithOnlyName = Omit<SongWithName, 'fileName'>
/** Songs stay as they were saved until something in them changes */
type SavedSong = Song | SongWithoutVolumes | SongWithName | SongWithOnlyName

const upgradeSong = (saved: SavedSong): Song => {
  const song = { volumes: new Map<Part, number>(), ...saved }
  if ('title' in song) return song

  const named = { fileName: song.name, ...song }
  return { ...named, ...readOldName(named.name, named.fileName) }
}

const SONGS = 'songs'

const toPromise = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const openDatabase = (): Promise<IDBDatabase> => {
  const request = indexedDB.open('midi-barsec', 1)

  request.onupgradeneeded = () => {
    request.result.createObjectStore(SONGS, {
      keyPath: 'id',
      autoIncrement: true
    })
  }

  return toPromise(request)
}

let database: Promise<IDBDatabase> | undefined

const openSongs = async (mode: IDBTransactionMode): Promise<IDBObjectStore> => {
  database ??= openDatabase()
  return (await database).transaction(SONGS, mode).objectStore(SONGS)
}

/** Oldest first */
export const listSongs = async (): Promise<Song[]> => {
  const store = await openSongs('readonly')
  const saved: SavedSong[] = await toPromise(store.getAll())
  return saved.map(upgradeSong).sort((a, b) => a.addedAtMs - b.addedAtMs)
}

export const addSong = async (newSong: NewSong): Promise<Song> => {
  const store = await openSongs('readwrite')
  const volumes = new Map<Part, number>()
  const song = { ...newSong, volumes, addedAtMs: Date.now() }
  const id = await toPromise(store.add(song))
  return { ...song, id: id as number }
}

export const updateSong = async (song: Song): Promise<void> => {
  const store = await openSongs('readwrite')
  await toPromise(store.put(song))
}

export const removeSong = async (id: number): Promise<void> => {
  const store = await openSongs('readwrite')
  await toPromise(store.delete(id))
}
