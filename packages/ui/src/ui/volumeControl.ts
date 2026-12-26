const VOLUME = 'volume'

/** Louder than this, the loudest songs would clip */
const MAX_VOLUME = 2.5

export function initVolumeControl(volumeGain: GainNode): void {
  const slider = document.getElementById('volume-slider') as HTMLInputElement
  const applySlider = () => {
    volumeGain.gain.value = (Number(slider.value) / 100) * MAX_VOLUME
  }

  slider.value =
    localStorage.getItem(VOLUME) ??
    String((volumeGain.gain.value / MAX_VOLUME) * 100)
  applySlider()

  slider.addEventListener('input', () => {
    localStorage.setItem(VOLUME, slider.value)
    applySlider()
  })
}
