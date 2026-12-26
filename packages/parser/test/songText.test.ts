import { expect, test } from 'vitest'
import { hasKaraokeText, readSongText, Spec } from '../src'
import { parseText, textEvent } from './helpers'

const { TextEvent, Lyric } = Spec.MetaEventType

test('karaoke text starts a new line at a slash or a backslash', () => {
  const read = (text: string) => readSongText(textEvent(TextEvent, text), true)

  expect(read('/Does')).toEqual({
    type: 'lyrics',
    parts: [{ type: 'lineBreak' }, { type: 'syllable', text: 'Does' }]
  })
  expect(read('\\Just')).toEqual({
    type: 'lyrics',
    parts: [{ type: 'lineBreak' }, { type: 'syllable', text: 'Just' }]
  })
  expect(read(' and/or')).toEqual({
    type: 'lyrics',
    parts: [{ type: 'syllable', text: ' and/or' }]
  })
})

test('lyric events start a new line at a return or a line feed', () => {
  const read = (text: string) => readSongText(textEvent(Lyric, text), false)
  const lineBreak = { type: 'lyrics', parts: [{ type: 'lineBreak' }] }

  expect(read('\r')).toEqual(lineBreak)
  expect(read('\n')).toEqual(lineBreak)
})

test('titles lose their tag and technical tags are left out', () => {
  const read = (text: string) => readSongText(textEvent(TextEvent, text), true)

  expect(read('@TThere there')).toEqual({ type: 'notice', text: 'There there' })
  expect(read('@KMIDI KARAOKE FILE')).toEqual({ type: 'hidden' })
})

test('lyrics written in both ways are shown once', () => {
  expect(readSongText(textEvent(TextEvent, 'Does'), true).type).toBe('lyrics')
  expect(readSongText(textEvent(Lyric, 'Does'), true).type).toBe('hidden')
})

test('only songs that mark their lines have karaoke text', () => {
  expect(hasKaraokeText(parseText('/You'))).toBe(true)
  expect(hasKaraokeText(parseText('3/20/98'))).toBe(false)
})
