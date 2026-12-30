/** Brings many notes at once down to a level that doesn't clip */
export function connectMastering(
  audioContext: BaseAudioContext,
  source: AudioNode,
  destination: AudioNode
): void {
  const masterGain = audioContext.createGain()
  masterGain.gain.value = 0.05

  const compressor = audioContext.createDynamicsCompressor()
  compressor.threshold.value = -10
  compressor.knee.value = 30
  compressor.ratio.value = 12
  compressor.attack.value = 0.003
  compressor.release.value = 0.25

  source.connect(masterGain)
  masterGain.connect(compressor)
  compressor.connect(destination)
}
