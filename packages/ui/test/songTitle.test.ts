import { expect, test } from 'vitest'
import { readFileName, readOldName, wavFileName } from '../src/songTitle'

test('album files tell the track, artist, year and title', () => {
  expect(readFileName('09-radiohead_2003-there_there-[k].mid')).toEqual({
    artist: 'radiohead',
    year: 2003,
    trackNumber: 9,
    title: 'there there'
  })
})

test('the artist and the title are split only at a spaced dash', () => {
  const unknown = { year: null, trackNumber: null }

  expect(readFileName('Pendulum — Witchcraft [MIDIfind.com].mid')).toEqual({
    ...unknown,
    artist: 'Pendulum',
    title: 'Witchcraft'
  })
  expect(readFileName('the-shire.mid')).toEqual({
    ...unknown,
    artist: null,
    title: 'the-shire'
  })
})

test('a song the user has renamed keeps its name', () => {
  const fileName = '01-muse_2018-algorithm-[k].mid'

  expect(readOldName('My favorite', fileName).title).toBe('My favorite')
  expect(readOldName('01-muse_2018-algorithm-[k]', fileName).title).toBe(
    'algorithm'
  )
})

test('a wav file is named after its song, without forbidden characters', () => {
  expect(wavFileName({ artist: 'Sibelius', title: 'Étude' })).toBe(
    'Sibelius - Étude.wav'
  )
  expect(wavFileName({ artist: null, title: 'Étude' })).toBe('Étude.wav')
  expect(wavFileName({ artist: 'AC/DC', title: 'Who? Me: "Live"' })).toBe(
    'AC-DC - Who- Me- -Live-.wav'
  )
})
