export type SongTitle = {
  artist: string | null
  year: number | null
  trackNumber: number | null
  title: string
}

const EXTENSION = /\.midi?$/i
const KARAOKE_OR_SITE_TAG = /[- ]\[(k|[^\]]+\.com)\]/gi

/** 09-radiohead_2003-there_there */
const ALBUM_TRACK = /^(\d+)-(.+?)[-_](\d{4})-(.+)$/
/** Deadmau5 - Strobe */
const ARTIST_AND_TITLE = /^(.+?)[ _][-–—][ _](.+)$/

const withSpaces = (text: string): string => text.replace(/_+/g, ' ').trim()

const withoutExtension = (fileName: string): string =>
  fileName.replace(EXTENSION, '')

export function readFileName(fileName: string): SongTitle {
  const name = withoutExtension(fileName).replace(KARAOKE_OR_SITE_TAG, '')

  const albumTrack = name.match(ALBUM_TRACK)
  if (albumTrack) {
    const [, trackNumber, artist, year, title] = albumTrack
    return {
      artist: withSpaces(artist),
      year: Number(year),
      trackNumber: Number(trackNumber),
      title: withSpaces(title)
    }
  }

  const [, artist, title] = name.match(ARTIST_AND_TITLE) ?? [null, null, name]
  return {
    artist: artist && withSpaces(artist),
    year: null,
    trackNumber: null,
    title: withSpaces(title)
  }
}

/** Songs used to have only a name, which was the file name until renamed */
export function readOldName(name: string, fileName: string): SongTitle {
  const read = readFileName(fileName)
  const isRenamed = withoutExtension(name) !== withoutExtension(fileName)
  return isRenamed ? { ...read, title: name } : read
}

const FORBIDDEN_IN_FILE_NAMES = /[/\\:*?"<>|]/g

export function wavFileName({
  artist,
  title
}: Pick<SongTitle, 'artist' | 'title'>): string {
  const name = artist ? `${artist} - ${title}` : title
  return `${name.replace(FORBIDDEN_IN_FILE_NAMES, '-')}.wav`
}
