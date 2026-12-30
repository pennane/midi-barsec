import { MidiPlayer } from 'player'
import { Playlist } from '../playlist'
import { SoundPicks } from '../soundPicks'
import { initIdleControls } from './idleControls'
import { initPlayOrderButtons } from './playOrderButtons'
import { initPlaybackController } from './playbackController'
import { initProgressBar } from './progressBar'
import { initSaveWavButton } from './saveWavButton'
import { initSettingsPanel } from './settingsPanel'
import { initSidebar } from './sidebar'
import { initSoundEditor } from './soundEditor'
import { initSongEditor } from './songEditor'
import { initStrategyControl } from './strategyControl'
import { initTextAnnouncer } from './textAnnouncer'
import { initTheme } from './theme'
import { initVisualizer } from './visualizer'
import { initVolumeControl } from './volumeControl'

export function initUi(
  player: MidiPlayer,
  playlist: Playlist,
  soundPicks: SoundPicks,
  gainNode: GainNode,
  analyserNode: AnalyserNode
) {
  initTheme()
  initProgressBar(player)
  initSidebar(playlist)
  initPlayOrderButtons(playlist)
  initSongEditor()
  initSaveWavButton(player, playlist)
  initSettingsPanel()
  initIdleControls(player)
  initPlaybackController(player)
  initStrategyControl(player, soundPicks)
  initTextAnnouncer(player)
  initVolumeControl(gainNode)
  const soundEditor = initSoundEditor(player, soundPicks.ownSounds)
  initVisualizer(player, playlist, soundPicks, soundEditor, analyserNode)
}
