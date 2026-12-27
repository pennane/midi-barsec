import { MidiPlayer } from 'player'
import { OwnSounds } from '../ownSounds'
import { Playlist } from '../playlist'
import { initIdleControls } from './idleControls'
import { initOwnSoundList } from './ownSoundList'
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
  ownSounds: OwnSounds,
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
  initStrategyControl(player, ownSounds)
  initOwnSoundList(player, ownSounds)
  initTextAnnouncer(player)
  initVolumeControl(gainNode)
  initVisualizer(player, playlist, analyserNode)
}
