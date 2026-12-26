const REPEATS = ['off', 'all', 'one'] as const
export type Repeat = (typeof REPEATS)[number]

export const parseRepeat = (saved: string | null): Repeat =>
  REPEATS.find((repeat) => repeat === saved) ?? 'off'

export const nextRepeat = (repeat: Repeat): Repeat =>
  REPEATS[(REPEATS.indexOf(repeat) + 1) % REPEATS.length]

const indexOf = <T>(songs: readonly T[], song: T | undefined): number =>
  songs.findIndex((other) => other === song)

const insertAt = <T>(songs: readonly T[], index: number, song: T): T[] => [
  ...songs.slice(0, index),
  song,
  ...songs.slice(index)
]

export function shuffleFrom<T>(first: T, songs: readonly T[]): T[] {
  const rest = songs.filter((song) => song !== first)
  for (let i = rest.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1))
    ;[rest[i], rest[other]] = [rest[other], rest[i]]
  }
  return [first, ...rest]
}

/** Keeps the songs around it, so nothing is skipped or forgotten */
export function moveAfter<T>(
  songs: readonly T[],
  current: T | undefined,
  song: T
): T[] {
  if (song === current) return [...songs]
  const others = songs.filter((other) => other !== song)
  return insertAt(others, indexOf(others, current) + 1, song)
}

export function insertAfterAtRandom<T>(
  songs: readonly T[],
  current: T | undefined,
  song: T
): T[] {
  const first = indexOf(songs, current) + 1
  const choices = songs.length - first + 1
  return insertAt(songs, first + Math.floor(Math.random() * choices), song)
}

export function neighborOf<T>(
  songs: readonly T[],
  current: T | undefined,
  offset: 1 | -1,
  repeat: Repeat
): T | undefined {
  const index = indexOf(songs, current) + offset
  if (repeat !== 'all') return songs[index]
  return songs[(index + songs.length) % songs.length]
}
