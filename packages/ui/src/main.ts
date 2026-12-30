import { createMidiParser } from 'parser'
import { connectMastering, createPlayer } from 'player'
import { OwnSounds } from './ownSounds.ts'
import { Playlist } from './playlist.ts'
import { SoundPicks } from './soundPicks.ts'
import './style.css'
import { initUi } from './ui/index.ts'
import { countFirstPlay } from './visitStats.ts'

import defaultMidiFile from './chaozfantasy.mid?arraybuffer'

const audioContext = new (window.AudioContext ||
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).webkitAudioContext)()

const volumeGain = audioContext.createGain()
volumeGain.gain.value = 0.5
volumeGain.connect(audioContext.destination)

const splitterGain = audioContext.createGain()
splitterGain.gain.value = 1.0

const analyserNode = audioContext.createAnalyser()

splitterGain.connect(analyserNode)
connectMastering(audioContext, splitterGain, volumeGain)

const player = createPlayer(audioContext, splitterGain)
const soundPicks = new SoundPicks(player, new OwnSounds())
const playlist = new Playlist(player, soundPicks)

async function start(): Promise<void> {
  await player.load(createMidiParser(defaultMidiFile))
  try {
    await playlist.restore()
    if (playlist.songs.length === 0) {
      await playlist.add('chaozfantasy.mid', defaultMidiFile)
      await playlist.restore()
    }
  } catch (error) {
    console.error('Failed to open the saved songs:', error)
  }
  initUi(player, playlist, soundPicks, volumeGain, analyserNode)
  countFirstPlay(player)
}

void start()
