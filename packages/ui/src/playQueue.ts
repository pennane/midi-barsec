import { moveAfter, Repeat } from './playOrder'

/** Songs in the order they play. The ones queued by hand follow the current. */
export type Queue<T> = {
  songs: readonly T[]
  /** Only the ones still to come */
  queuedByHand: readonly T[]
}

export function createQueue<T>(
  songs: readonly T[],
  current: T | undefined,
  queuedByHand: readonly T[]
): Queue<T> {
  const toCome = queuedByHand.filter((song) => song !== current)
  return {
    songs: toCome.reduceRight<readonly T[]>(
      (placed, song) => moveAfter(placed, current, song),
      songs
    ),
    queuedByHand: toCome
  }
}

export function addToQueue<T>(
  { songs, queuedByHand }: Queue<T>,
  current: T | undefined,
  song: T
): Queue<T> {
  const others = queuedByHand.filter((other) => other !== song)
  return createQueue(songs, current, [...others, song])
}

export function removeFromQueue<T>(
  { songs, queuedByHand }: Queue<T>,
  song: T
): Queue<T> {
  const isKept = (other: T) => other !== song
  return {
    songs: songs.filter(isKept),
    queuedByHand: queuedByHand.filter(isKept)
  }
}

/** Songs that were jumped over no longer wait for their turn */
export function moveTo<T>(
  { songs, queuedByHand }: Queue<T>,
  song: T
): Queue<T> {
  const toCome = songs.slice(songs.indexOf(song) + 1)
  return {
    songs,
    queuedByHand: queuedByHand.filter((other) => toCome.includes(other))
  }
}

/** The current song first. Repeating continues from the start. */
export function songsToCome<T>(
  { songs }: Queue<T>,
  current: T | undefined,
  repeat: Repeat
): readonly T[] {
  const index = Math.max(0, songs.findIndex((song) => song === current))
  const toCome = songs.slice(index)
  return repeat === 'all' ? [...toCome, ...songs.slice(0, index)] : toCome
}

export const hasSameSongs = <T>(a: readonly T[], b: readonly T[]): boolean =>
  a.length === b.length && a.every((song) => b.includes(song))
