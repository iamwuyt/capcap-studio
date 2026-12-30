(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FrameLabBgmSynth = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  let activeAudioCtx = null;
  let activeSource = null;

  // Deterministic pseudo-random noise table for crisp drums & shakers (zero trig overhead per sample)
  const NOISE_LEN = 16384;
  const NOISE = new Float32Array(NOISE_LEN);
  let seed = 1337;
  for (let i = 0; i < NOISE_LEN; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    NOISE[i] = (seed / 2147483648) - 1;
  }

  function osc(style, phase) {
    const p = phase - Math.floor(phase); // 0..1
    if (style === 'supersaw') {
      const s1 = 2 * p - 1;
      const p2 = (phase * 1.006) % 1;
      const p3 = (phase * 0.994) % 1;
      return (s1 + (2 * p2 - 1) * 0.7 + (2 * p3 - 1) * 0.7) * 0.42;
    }
    if (style === 'retro_square') return p < 0.5 ? 0.72 : -0.72;
    if (style === 'acid_303') return (2 * p - 1) * (p < 0.35 ? 1.15 : 0.6);
    if (style === 'bell_fm') {
      const mod = Math.sin(phase * 6.2831853 * 3.0) * 1.4;
      return Math.sin(phase * 6.2831853 + mod) * 0.85;
    }
    if (style === 'electric_piano') {
      return Math.sin(phase * 6.2831853) * 0.75 + Math.sin(phase * 12.56637) * 0.22 + Math.sin(phase * 18.84955) * 0.08;
    }
    if (style === 'marimba') {
      return Math.sin(phase * 6.2831853) * 0.82 + Math.sin(phase * 25.13274) * 0.18;
    }
    if (style === 'warm_flute') {
      return Math.sin(phase * 6.2831853) * 0.88 + (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) * 0.16;
    }
    // pluck (bright triangle + slight harmonic)
    const tri = p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    return tri * 0.75 + (2 * p - 1) * 0.25;
  }

  function bassOsc(style, phase) {
    const p = phase - Math.floor(phase);
    if (style === 'reese') {
      const p2 = (phase * 1.008) % 1;
      return ((2 * p - 1) + (2 * p2 - 1)) * 0.48;
    }
    if (style === 'acid_arp') return (2 * p - 1) * 0.85;
    if (style === 'slap_pluck') return Math.sin(phase * 6.2831853) * 0.65 + (p < 0.5 ? 0.35 : -0.35);
    if (style === 'octave_disco') return Math.sin(phase * 6.2831853) * 0.6 + Math.sin(phase * 12.56637) * 0.4;
    if (style === 'sub_808') return Math.sin(phase * 6.2831853) * 0.95;
    return Math.sin(phase * 6.2831853) * 0.8 + (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) * 0.2;
  }

  function renderTrackBuffer(track, sampleRate = 16000, startOffsetSec = 0) {
    const duration = Math.max(1, Number(track.duration) || 125);
    const totalSamples = Math.floor(duration * sampleRate);
    const left = new Float32Array(totalSamples);
    const right = new Float32Array(totalSamples);

    const bpm = track.bpm || 120;
    const beatSec = 60 / bpm;
    const stepSec = beatSec / 4; // 16th-note resolution for real rhythm variety
    const root = track.root || 261.63;
    const scale = track.scale || [0, 2, 4, 7, 9, 12];
    const chords = track.chords || [0, 5, 7, 9];
    const melody = track.melody || [0, -1, 2, 3, -1, 4, 2, -1, 1, 2, -1, 4, 5, -1, 3, 2];
    const drumStyle = track.drumStyle || 'four_on_floor';
    const leadStyle = track.leadStyle || 'pluck';
    const bassStyle = track.bassStyle || 'warm_sine';
    const energy = track.energy || 0.78;
    const swing = drumStyle === 'lofi_swing' || drumStyle === 'funk_groove' ? 0.08 : 0;

    // Precompute semitone frequency table (-24..+36)
    const freqTable = {};
    for (let s = -24; s <= 36; s++) {
      freqTable[s] = root * Math.pow(2, s / 12);
    }
    const getFreq = (semi) => {
      const k = Math.max(-24, Math.min(36, Math.round(semi)));
      return freqTable[k];
    };

    const fullSongDur = Math.max(duration, Number(track.fullDuration) || duration);

    for (let i = 0; i < totalSamples; i++) {
      const localT = i / sampleRate;
      const t = localT + startOffsetSec;

      // Multi-section song structure (Intro -> Verse -> Build -> Drop -> Breakdown -> Drop 2 -> Outro)
      const prog = (t % fullSongDur) / fullSongDur;
      let secLeadGain = 1.0;
      let secDrumGain = 1.0;
      let secBassGain = 1.0;
      let secPadGain = 0.85;
      let secOctaveShift = 0;
      if (prog < 0.08) {
        // Intro: warm pad + light lead
        secDrumGain = drumStyle === 'ambient_pulse' ? 0.35 : 0.25;
        secBassGain = 0.45;
        secLeadGain = 0.75;
        secPadGain = 1.1;
      } else if (prog < 0.26) {
        // Verse 1
        secDrumGain = 0.82;
        secBassGain = 0.88;
        secLeadGain = 0.9;
      } else if (prog < 0.34) {
        // Build-up
        secDrumGain = 0.95;
        secBassGain = 0.6;
        secLeadGain = 1.05;
        secOctaveShift = 12;
      } else if (prog < 0.58) {
        // Drop / Chorus 1 (full energy)
        secDrumGain = 1.15;
        secBassGain = 1.1;
        secLeadGain = 1.15;
        secPadGain = 1.0;
      } else if (prog < 0.70) {
        // Bridge / Breakdown (emotional contrast)
        secDrumGain = 0.18;
        secBassGain = 0.55;
        secLeadGain = 0.85;
        secPadGain = 1.25;
      } else if (prog < 0.92) {
        // Final Chorus / Drop 2
        secDrumGain = 1.18;
        secBassGain = 1.12;
        secLeadGain = 1.2;
        secOctaveShift = (Math.floor(t / (beatSec * 16)) % 2 === 1) ? 12 : 0;
      } else {
        // Outro fade down
        secDrumGain = 0.3;
        secBassGain = 0.5;
        secLeadGain = 0.6;
        secPadGain = 0.9;
      }

      const rawStep = t / stepSec;
      const stepIdx = Math.floor(rawStep);
      const stepInBar = stepIdx % 16;
      const barIdx = Math.floor(stepIdx / 16);
      let stepPos = rawStep - stepIdx;
      if (swing > 0 && stepInBar % 2 === 1) {
        stepPos = Math.max(0, (stepPos - swing) / (1 - swing));
      }

      const chordSemi = chords[barIdx % chords.length];
      const nextChordSemi = chords[(barIdx + 1) % chords.length];

      // === 1. DRUMS (10 distinct rhythmic patterns) ===
      let kickHit = false;
      let snareHit = false;
      let hatHit = false;
      let hatTight = 24;

      if (drumStyle === 'four_on_floor') {
        kickHit = (stepInBar % 4 === 0);
        snareHit = (stepInBar === 4 || stepInBar === 12);
        hatHit = (stepInBar % 2 === 1);
      } else if (drumStyle === 'trap_808') {
        kickHit = (stepInBar === 0 || stepInBar === 7 || stepInBar === 10);
        snareHit = (stepInBar === 8);
        hatHit = (stepInBar % 2 === 0 || stepInBar === 13 || stepInBar === 14 || stepInBar === 15);
        hatTight = 34;
      } else if (drumStyle === 'breakbeat') {
        kickHit = (stepInBar === 0 || stepInBar === 6 || stepInBar === 10);
        snareHit = (stepInBar === 4 || stepInBar === 12 || stepInBar === 15);
        hatHit = (stepInBar % 2 === 0);
      } else if (drumStyle === 'lofi_swing') {
        kickHit = (stepInBar === 0 || stepInBar === 10);
        snareHit = (stepInBar === 4 || stepInBar === 12);
        hatHit = (stepInBar % 2 === 0);
        hatTight = 18;
      } else if (drumStyle === 'synthwave_tom') {
        kickHit = (stepInBar === 0 || stepInBar === 8);
        snareHit = (stepInBar === 4 || stepInBar === 12);
        hatHit = (stepInBar % 2 === 1);
      } else if (drumStyle === 'funk_groove') {
        kickHit = (stepInBar === 0 || stepInBar === 3 || stepInBar === 8 || stepInBar === 11);
        snareHit = (stepInBar === 4 || stepInBar === 12);
        hatHit = true;
        hatTight = 30;
      } else if (drumStyle === 'minimal_tech') {
        kickHit = (stepInBar % 4 === 0);
        snareHit = (stepInBar === 12);
        hatHit = (stepInBar === 2 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14 || stepInBar === 15);
        hatTight = 38;
      } else if (drumStyle === 'ambient_pulse') {
        kickHit = (stepInBar === 0);
        snareHit = false;
        hatHit = (stepInBar === 4 || stepInBar === 12);
        hatTight = 14;
      } else if (drumStyle === 'acoustic_shaker') {
        kickHit = (stepInBar === 0 || stepInBar === 8);
        snareHit = (stepInBar === 4 || stepInBar === 12);
        hatHit = true;
        hatTight = 20;
      } else if (drumStyle === 'dubstep_half') {
        kickHit = (stepInBar === 0 || stepInBar === 10);
        snareHit = (stepInBar === 8);
        hatHit = (stepInBar % 4 === 2);
      }

      let drumL = 0;
      let drumR = 0;
      if (kickHit) {
        const kEnv = Math.exp(-stepPos * 9.5);
        const kFreq = 42 + 115 * Math.exp(-stepPos * 20);
        const kSig = Math.sin(6.2831853 * kFreq * (stepPos * stepSec)) * kEnv * 0.44 * energy;
        drumL += kSig;
        drumR += kSig;
      }
      if (snareHit) {
        const sEnv = Math.exp(-stepPos * 14);
        const nVal = NOISE[(i * 3) & (NOISE_LEN - 1)];
        const body = Math.sin(6.2831853 * 185 * (stepPos * stepSec)) * Math.exp(-stepPos * 18);
        const sSig = (nVal * 0.24 + body * 0.18) * sEnv * energy;
        drumL += sSig * 0.95;
        drumR += sSig * 1.05;
      }
      if (hatHit) {
        const hEnv = Math.exp(-stepPos * hatTight);
        const nVal = NOISE[(i * 7 + 19) & (NOISE_LEN - 1)];
        const hSig = nVal * hEnv * 0.085 * energy;
        drumL += hSig * (stepInBar % 2 === 0 ? 1.15 : 0.75);
        drumR += hSig * (stepInBar % 2 === 0 ? 0.75 : 1.15);
      }

      // === 2. BASSLINE (per-track bass style & rhythm) ===
      const bassStep = (bassStyle === 'octave_disco' && stepInBar % 2 === 1) ? 12 : 0;
      const bassSemi = (stepInBar >= 14 ? nextChordSemi : chordSemi) - 12 + bassStep;
      const bassFreq = getFreq(bassSemi);
      const bassEnv = bassStyle === 'sub_808' ? Math.exp(-stepPos * 2.2) : Math.exp(-stepPos * 5.2);
      const bassPlay = (bassStyle === 'acid_arp' || bassStyle === 'octave_disco')
        ? 1
        : ((stepInBar % 4 === 0 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) ? 1 : 0.35);
      const bassSig = bassOsc(bassStyle, bassFreq * t) * bassEnv * bassPlay * 0.24 * secBassGain;

      // === 3. LEAD MELODY (custom 16-step motif + phrase variation) ===
      const mIdx = (stepInBar + ((barIdx % 4 === 3) ? 2 : 0)) % melody.length;
      const deg = melody[mIdx];
      let leadL = 0;
      let leadR = 0;
      if (deg >= 0) {
        const scaleNote = scale[deg % scale.length] + Math.floor(deg / scale.length) * 12;
        const leadSemi = chordSemi + scaleNote + (secOctaveShift > 0 && stepInBar % 4 === 0 ? 12 : 0);
        const leadFreq = getFreq(leadSemi);
        const decay = leadStyle === 'bell_fm' || leadStyle === 'electric_piano' ? 4.2 : (leadStyle === 'warm_flute' ? 2.5 : 6.8);
        const lEnv = Math.min(1, stepPos * 28) * Math.exp(-stepPos * decay);
        const lRaw = osc(leadStyle, leadFreq * t) * lEnv * 0.19 * secLeadGain;
        const pan = 0.5 + 0.25 * Math.sin(barIdx * 0.9 + stepInBar * 0.4);
        leadL = lRaw * (1 - pan * 0.4);
        leadR = lRaw * (0.6 + pan * 0.4);
      }

      // === 4. STEREO CHORD PAD (3-voice chord) ===
      const p1 = getFreq(chordSemi + scale[0]);
      const p2 = getFreq(chordSemi + scale[Math.min(2, scale.length - 1)]);
      const p3 = getFreq(chordSemi + scale[Math.min(4, scale.length - 1)]);
      const sidechain = (drumStyle === 'four_on_floor' || drumStyle === 'minimal_tech') ? (0.45 + 0.55 * Math.min(1, (stepInBar % 4 + stepPos) * 0.6)) : 1.0;
      const padL = (Math.sin(6.2831853 * p1 * t) + Math.sin(6.2831853 * p2 * t * 1.003) * 0.7 + Math.sin(6.2831853 * p3 * t) * 0.5) * 0.055 * secPadGain * sidechain;
      const padR = (Math.sin(6.2831853 * p1 * t * 0.997) + Math.sin(6.2831853 * p2 * t) * 0.7 + Math.sin(6.2831853 * p3 * t * 1.004) * 0.5) * 0.055 * secPadGain * sidechain;

      // Clean edge fades
      let fade = 1;
      if (localT < 0.12) fade = localT / 0.12;
      else if (localT > duration - 0.6) fade = Math.max(0, (duration - localT) / 0.6);

      const mixL = (drumL * secDrumGain + bassSig + leadL + padL) * fade;
      const mixR = (drumR * secDrumGain + bassSig + leadR + padR) * fade;
      left[i] = Math.max(-0.95, Math.min(0.95, mixL));
      right[i] = Math.max(-0.95, Math.min(0.95, mixR));
    }

    return { left, right, sampleRate, duration };
  }

  function encodeWavBytes(left, right, sampleRate) {
    const numChannels = 2;
    const numSamples = left.length;
    const dataSize = numSamples * numChannels * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    function writeStr(offset, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true);
    view.setUint16(32, numChannels * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      view.setInt16(offset, Math.round(left[i] * 32767), true);
      offset += 2;
      view.setInt16(offset, Math.round(right[i] * 32767), true);
      offset += 2;
    }
    return new Uint8Array(buffer);
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function generateTrackWav(track) {
    const rendered = renderTrackBuffer({ ...track, fullDuration: track.duration || 125 }, 16000, 0);
    const bytes = encodeWavBytes(rendered.left, rendered.right, rendered.sampleRate);
    return {
      bytes,
      base64: typeof btoa === 'function' ? bytesToBase64(bytes) : Buffer.from(bytes).toString('base64'),
      duration: rendered.duration
    };
  }

  function stopPreview() {
    if (activeSource) {
      try { activeSource.stop(); } catch (_) {}
      activeSource = null;
    }
    if (activeAudioCtx) {
      try { activeAudioCtx.close(); } catch (_) {}
      activeAudioCtx = null;
    }
  }

  function previewTrack(track, onEnded) {
    stopPreview();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    activeAudioCtx = ctx;
    const fullDur = track.duration || 125;
    // Start preview right at the Drop/Chorus (~35% into track) so each track sounds immediately distinct!
    const rendered = renderTrackBuffer({ ...track, duration: 16, fullDuration: fullDur }, 16000, fullDur * 0.36);
    const audioBuf = ctx.createBuffer(2, rendered.left.length, rendered.sampleRate);
    audioBuf.copyToChannel(rendered.left, 0);
    audioBuf.copyToChannel(rendered.right, 1);

    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(ctx.destination);
    src.onended = () => {
      activeSource = null;
      if (typeof onEnded === 'function') onEnded();
    };
    activeSource = src;
    src.start();
  }

  return {
    renderTrackBuffer,
    encodeWavBytes,
    generateTrackWav,
    previewTrack,
    stopPreview
  };
});
