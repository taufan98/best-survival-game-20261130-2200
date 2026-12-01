// All sound is synthesised with WebAudio: no audio files, no network. A tiny helper
// builds short blips and thumps; the fire crackle is filtered noise whose gain follows
// how close the ranger stands to a campfire.

export function createAudio() {
  let context = null;
  let master = null;
  let crackleGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      // Crackle: a looping noise buffer through a low-pass filter, silent until near a fire.
      const length = context.sampleRate * 1;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      crackleGain = context.createGain();
      crackleGain.gain.value = 0;
      noise.connect(filter);
      filter.connect(crackleGain);
      crackleGain.connect(master);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ensure() || muted) return;
    if (context.state === 'suspended') context.resume();
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function thump(freq, duration, volume) {
    if (!ensure() || muted) return;
    if (context.state === 'suspended') context.resume();
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** How close the nearest campfire is, 0 far to 1 beside it: drives the crackle. */
    setFireProximity(amount) {
      if (!ensure()) return;
      crackleGain.gain.setTargetAtTime(muted ? 0 : amount * 0.22, context.currentTime, 0.2);
    },
    chop() {
      thump(180, 0.09, 0.5);
      tone(900, 0.05, 'square', 0.08, 500);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.25, 990);
    },
    craft() {
      tone(392, 0.12, 'triangle', 0.3);
      setTimeout(() => tone(523, 0.14, 'triangle', 0.3), 90);
    },
    eat() {
      thump(320, 0.07, 0.3);
      setTimeout(() => thump(280, 0.07, 0.3), 110);
    },
    cook() {
      tone(523, 0.1, 'sine', 0.25, 784);
      setTimeout(() => tone(784, 0.16, 'sine', 0.25), 100);
    },
    swing() {
      tone(300, 0.12, 'sawtooth', 0.07, 120);
    },
    hit() {
      thump(140, 0.12, 0.55);
    },
    hurt() {
      tone(220, 0.25, 'sawtooth', 0.3, 110);
    },
    growl() {
      tone(70, 0.5, 'sawtooth', 0.16, 55);
    },
    wolfDown() {
      tone(330, 0.2, 'square', 0.18, 110);
      setTimeout(() => tone(220, 0.3, 'square', 0.15, 90), 120);
    },
    dawn() {
      [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.25), i * 130));
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.28), i * 150));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.25), i * 180));
    },
    denied() {
      tone(160, 0.15, 'square', 0.18, 120);
    },
  };
}
