import { MidiPlayer } from 'player'
import { Playlist } from '../playlist'
import { initIdleControls } from './idleControls'
import { initPlayOrderButtons } from './playOrderButtons'
import { initPlaybackController } from './playbackController'
import { initProgressBar } from './progressBar'
import { initSettingsPanel } from './settingsPanel'
import { initSidebar } from './sidebar'
import { initSongEditor } from './songEditor'
import { initStrategyControl } from './strategyControl'
import { initTextAnnouncer } from './textAnnouncer'
import { initTheme } from './theme'
import { initVisualizer } from './visualizer'
import { initVolumeControl } from './volumeControl'

export function initUi(
  player: MidiPlayer,
  playlist: Playlist,
  gainNode: GainNode,
  analyserNode: AnalyserNode
) {
  initTheme()
  initProgressBar(player)
  initSidebar(playlist)
  initPlayOrderButtons(playlist)
  initSongEditor()
  initSettingsPanel()
  initIdleControls(player)
  initPlaybackController(player)
  initStrategyControl(player)
  initTextAnnouncer(player)
  initVolumeControl(gainNode)
  initVisualizer(player, playlist, analyserNode)
}
