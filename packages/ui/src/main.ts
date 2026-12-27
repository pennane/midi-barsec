import { createMidiParser } from 'parser'
import { createPlayer } from 'player'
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

const masterGain = audioContext.createGain()
masterGain.gain.value = 0.05

const compressor = audioContext.createDynamicsCompressor()
compressor.threshold.setValueAtTime(-10, audioContext.currentTime)
compressor.knee.setValueAtTime(30, audioContext.currentTime)
compressor.ratio.setValueAtTime(12, audioContext.currentTime)
compressor.attack.setValueAtTime(0.003, audioContext.currentTime)
compressor.release.setValueAtTime(0.25, audioContext.currentTime)

const analyserNode = audioContext.createAnalyser()

splitterGain.connect(analyserNode)
splitterGain.connect(masterGain)
masterGain.connect(compressor)
compressor.connect(volumeGain)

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
