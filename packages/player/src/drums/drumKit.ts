import { Spec } from 'parser'

export type Tone = {
  type: 'tone'
  wave: OscillatorType
  hz: number
  endHz: number
  decaySeconds: number
}

export type Noise = {
  type: 'noise'
  filter: BiquadFilterType
  hz: number
  decaySeconds: number
}

export type Layer = Tone | Noise
export type Drum = { volume: number; layers: [Layer, ...Layer[]] }

const skin = (hz: number, decaySeconds: number): Drum => ({
  volume: 0.45,
  layers: [
    { type: 'tone', wave: 'sine', hz: hz * 1.5, endHz: hz, decaySeconds }
  ]
})

const wood = (hz: number): Drum => ({
  volume: 0.6,
  layers: [
    { type: 'tone', wave: 'triangle', hz, endHz: hz, decaySeconds: 0.06 }
  ]
})

const metal = (hz: number, decaySeconds: number): Drum => ({
  volume: 0.3,
  layers: [{ type: 'tone', wave: 'square', hz, endHz: hz, decaySeconds }]
})

const triangle = (decaySeconds: number): Drum => ({
  volume: 0.12,
  layers: [
    { type: 'tone', wave: 'square', hz: 4200, endHz: 4200, decaySeconds }
  ]
})

const whistle = (decaySeconds: number): Drum => ({
  volume: 0.3,
  layers: [{ type: 'tone', wave: 'sine', hz: 2300, endHz: 2300, decaySeconds }]
})

const hiHat = (hz: number, decaySeconds: number): Drum => ({
  volume: 0.35,
  layers: [{ type: 'noise', filter: 'highpass', hz, decaySeconds }]
})

const cymbal = (hz: number, decaySeconds: number): Drum => ({
  volume: 0.17,
  layers: [{ type: 'noise', filter: 'highpass', hz, decaySeconds }]
})

const rattle = (hz: number, decaySeconds: number): Drum => ({
  volume: 0.5,
  layers: [{ type: 'noise', filter: 'bandpass', hz, decaySeconds }]
})

const tick = (hz: number): Drum => ({
  volume: 0.3,
  layers: [
    { type: 'tone', wave: 'square', hz, endHz: hz, decaySeconds: 0.03 }
  ]
})

const drum = Spec.GeneralMidiInstrument.Percussion

export const DRUM_KIT: Record<Spec.GeneralMidiInstrument.Percussion, Drum> = {
  [drum.AcousticBassDrum]: {
    volume: 1,
    layers: [
      { type: 'tone', wave: 'sine', hz: 130, endHz: 40, decaySeconds: 0.65 }
    ]
  },
  [drum.BassDrum1]: {
    volume: 1,
    layers: [
      { type: 'tone', wave: 'sine', hz: 160, endHz: 48, decaySeconds: 0.5 }
    ]
  },
  [drum.AcousticSnare]: {
    volume: 0.6,
    layers: [
      {
        type: 'tone',
        wave: 'triangle',
        hz: 240,
        endHz: 170,
        decaySeconds: 0.12
      },
      { type: 'noise', filter: 'highpass', hz: 1500, decaySeconds: 0.3 }
    ]
  },
  [drum.ElectricSnare]: {
    volume: 0.5,
    layers: [
      {
        type: 'tone',
        wave: 'triangle',
        hz: 330,
        endHz: 210,
        decaySeconds: 0.1
      },
      { type: 'noise', filter: 'highpass', hz: 2500, decaySeconds: 0.22 }
    ]
  },
  [drum.HandClap]: rattle(1500, 0.14),
  [drum.SideStick]: wood(1700),
  [drum.Slap]: {
    volume: 0.8,
    layers: [
      {
        type: 'tone',
        wave: 'triangle',
        hz: 380,
        endHz: 220,
        decaySeconds: 0.06
      },
      { type: 'noise', filter: 'bandpass', hz: 1800, decaySeconds: 0.12 }
    ]
  },

  [drum.LowFloorTom]: skin(75, 0.65),
  [drum.HighFloorTom]: skin(95, 0.58),
  [drum.LowTom]: skin(115, 0.52),
  [drum.LowMidTom]: skin(140, 0.46),
  [drum.HiMidTom]: skin(170, 0.4),
  [drum.HighTom]: skin(205, 0.35),

  [drum.ClosedHiHat]: hiHat(8000, 0.07),
  [drum.PedalHiHat]: hiHat(9000, 0.05),
  [drum.OpenHiHat]: hiHat(7000, 0.5),
  [drum.CrashCymbal1]: cymbal(4000, 2.8),
  [drum.CrashCymbal2]: cymbal(3500, 2.5),
  [drum.ChineseCymbal]: cymbal(2500, 1.8),
  [drum.SplashCymbal]: cymbal(5500, 1),
  [drum.RideCymbal1]: cymbal(6500, 1.1),
  [drum.RideCymbal2]: cymbal(6000, 1),
  [drum.RideBell]: metal(2100, 0.4),

  [drum.HiBongo]: skin(400, 0.12),
  [drum.LowBongo]: skin(300, 0.16),
  [drum.MuteHiConga]: skin(260, 0.07),
  [drum.OpenHiConga]: skin(250, 0.25),
  [drum.LowConga]: skin(185, 0.3),
  [drum.HighTimbale]: skin(480, 0.2),
  [drum.LowTimbale]: skin(350, 0.25),
  [drum.MuteCuica]: skin(600, 0.08),
  [drum.OpenCuica]: skin(450, 0.25),
  [drum.MuteSurdo]: skin(70, 0.2),
  [drum.OpenSurdo]: skin(60, 0.9),

  [drum.Claves]: wood(2500),
  [drum.HiWoodBlock]: wood(1100),
  [drum.LowWoodBlock]: wood(750),
  [drum.Sticks]: wood(2100),
  [drum.Castanets]: {
    volume: 0.5,
    layers: [
      {
        type: 'tone',
        wave: 'triangle',
        hz: 1400,
        endHz: 1400,
        decaySeconds: 0.04
      },
      { type: 'noise', filter: 'bandpass', hz: 2800, decaySeconds: 0.04 }
    ]
  },
  [drum.SquareClick]: tick(1600),
  [drum.MetronomeClick]: tick(2400),
  [drum.HighQ]: {
    volume: 0.3,
    layers: [
      { type: 'tone', wave: 'sine', hz: 2800, endHz: 1200, decaySeconds: 0.04 }
    ]
  },

  [drum.Cowbell]: metal(620, 0.18),
  [drum.HighAgogo]: metal(950, 0.25),
  [drum.LowAgogo]: metal(680, 0.25),
  [drum.MuteTriangle]: triangle(0.08),
  [drum.OpenTriangle]: triangle(0.7),

  [drum.Tambourine]: rattle(8000, 0.2),
  [drum.Cabasa]: rattle(6500, 0.09),
  [drum.Maracas]: rattle(7500, 0.06),
  [drum.Shaker]: rattle(5500, 0.08),
  [drum.JingleBell]: {
    volume: 0.1,
    layers: [
      { type: 'tone', wave: 'sine', hz: 5200, endHz: 5200, decaySeconds: 0.3 },
      { type: 'tone', wave: 'sine', hz: 7100, endHz: 7100, decaySeconds: 0.25 },
      { type: 'noise', filter: 'highpass', hz: 8000, decaySeconds: 0.2 }
    ]
  },
  [drum.Vibraslap]: rattle(3000, 0.6),
  [drum.ShortGuiro]: rattle(3500, 0.1),
  [drum.LongGuiro]: rattle(3500, 0.35),
  [drum.ShortWhistle]: whistle(0.12),
  [drum.LongWhistle]: whistle(0.45)
}
