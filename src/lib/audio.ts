import { isSoundOn } from "./settings";

const SOUNDS = ["rain", "lofi", "forest", "still-jazz", "quiet-momentum"] as const;
export type SoundName = (typeof SOUNDS)[number] | "silence";

const STORAGE_KEY = "ff_last_sound";

// Amplitude threshold below which samples are treated as encoder padding/silence.
const TRIM_THRESHOLD = 0.001;

interface LoopTrim {
  loopStart: number;
  loopEnd: number;
}

let ctx: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;
let currentGain: GainNode | null = null;
let playGeneration = 0;
const bufferCache = new Map<string, AudioBuffer>();
const loopTrimCache = new Map<string, LoopTrim>();

function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

/**
 * Scans the buffer for the first/last sample (averaged across channels)
 * whose absolute amplitude exceeds TRIM_THRESHOLD, and converts those
 * sample indices to seconds. This trims encoder-added silence/padding at
 * the start and end of the buffer, which otherwise produces an audible
 * click/gap at the loop seam.
 */
function computeLoopTrim(buffer: AudioBuffer): LoopTrim {
  const channels = buffer.numberOfChannels;
  const length = buffer.length;
  const channelData: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    channelData.push(buffer.getChannelData(c));
  }

  let firstIndex = 0;
  let lastIndex = length - 1;

  outer: for (let i = 0; i < length; i++) {
    for (let c = 0; c < channels; c++) {
      if (Math.abs(channelData[c][i]) > TRIM_THRESHOLD) {
        firstIndex = i;
        break outer;
      }
    }
  }

  outer2: for (let i = length - 1; i >= 0; i--) {
    for (let c = 0; c < channels; c++) {
      if (Math.abs(channelData[c][i]) > TRIM_THRESHOLD) {
        lastIndex = i;
        break outer2;
      }
    }
  }

  if (lastIndex <= firstIndex) {
    // Buffer is effectively silent throughout; fall back to full range.
    return { loopStart: 0, loopEnd: buffer.duration };
  }

  return {
    loopStart: firstIndex / buffer.sampleRate,
    loopEnd: lastIndex / buffer.sampleRate,
  };
}

function getLoopTrim(name: string, buffer: AudioBuffer): LoopTrim {
  let trim = loopTrimCache.get(name);
  if (!trim) {
    trim = computeLoopTrim(buffer);
    loopTrimCache.set(name, trim);
  }
  return trim;
}

export async function loadSound(name: string): Promise<AudioBuffer> {
  if (bufferCache.has(name)) return bufferCache.get(name)!;
  const audioCtx = getCtx();
  const res = await fetch(`/audio/${name}.ogg`);
  const arrayBuffer = await res.arrayBuffer();
  const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  bufferCache.set(name, audioBuffer);
  return audioBuffer;
}

export function stopLoop(): void {
  if (!ctx || !currentGain || !currentSource) return;

  const audioCtx = ctx;
  const gain = currentGain;
  const source = currentSource;

  currentSource = null;
  currentGain = null;

  const now = audioCtx.currentTime;
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + 0.2);

  setTimeout(() => {
    try { source.stop(); } catch { /* already stopped */ }
  }, 220);
}

export async function playLoop(name: SoundName): Promise<void> {
  const gen = ++playGeneration;
  stopLoop();
  if (name === "silence") return;
  if (!isSoundOn()) return;

  const audioCtx = getCtx();
  if (audioCtx.state === "suspended") await audioCtx.resume();
  if (gen !== playGeneration) return; // superseded by a newer call

  const buffer = await loadSound(name);
  if (gen !== playGeneration) return; // superseded while loading

  const { loopStart, loopEnd } = getLoopTrim(name, buffer);

  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(0.7, audioCtx.currentTime);
  gainNode.connect(audioCtx.destination);

  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = loopStart;
  source.loopEnd = loopEnd;
  source.connect(gainNode);
  source.start();

  currentSource = source;
  currentGain = gainNode;

  try {
    localStorage.setItem(STORAGE_KEY, name);
  } catch {
    // Remembering the sound is optional; playback has already started.
  }
}

export async function playCompletionSound(): Promise<void> {
  if (!isSoundOn()) return;

  const audioCtx = getCtx();
  if (audioCtx.state === "suspended") await audioCtx.resume();
  const now = audioCtx.currentTime;

  // Three ascending soft chime tones: E4 → G#4 → B4
  const tones = [
    { freq: 330, start: 0,    stop: 1.4 },
    { freq: 415, start: 0.35, stop: 1.6 },
    { freq: 494, start: 0.7,  stop: 2.2 },
  ];

  for (const { freq, start, stop } of tones) {
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0, now + start);
    gain.gain.linearRampToValueAtTime(0.55, now + start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + stop);
    gain.connect(audioCtx.destination);

    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + start);
    osc.connect(gain);
    osc.start(now + start);
    osc.stop(now + stop);
  }
}

export async function playBreakChime(kind: "quick" | "long"): Promise<void> {
  if (!isSoundOn()) return;

  const audioCtx = getCtx();
  if (audioCtx.state === "suspended") await audioCtx.resume();
  const now = audioCtx.currentTime;

  // "quick": a single soft tone for the 5-minute break mark.
  // "long": two ascending tones for the 15-minute break mark.
  const tones =
    kind === "quick"
      ? [{ freq: 415, start: 0, stop: 1.4 }]
      : [
          { freq: 330, start: 0, stop: 1.4 },
          { freq: 494, start: 0.35, stop: 1.8 },
        ];

  for (const { freq, start, stop } of tones) {
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0, now + start);
    gain.gain.linearRampToValueAtTime(0.45, now + start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + stop);
    gain.connect(audioCtx.destination);

    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + start);
    osc.connect(gain);
    osc.start(now + start);
    osc.stop(now + stop);
  }
}

// Cup-set-down-on-wood for the Arrival Card (§5.1): a soft low thump with a
// falling pitch (the wood) and one brief higher tick (the ceramic). The spec
// leans on this beat for the felt satisfaction — keep it quiet but present.
export async function playArrivalSound(): Promise<void> {
  if (!isSoundOn()) return;

  const audioCtx = getCtx();
  if (audioCtx.state === "suspended") await audioCtx.resume();
  const now = audioCtx.currentTime;

  const thumpGain = audioCtx.createGain();
  thumpGain.gain.setValueAtTime(0, now);
  thumpGain.gain.linearRampToValueAtTime(0.5, now + 0.012);
  thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  thumpGain.connect(audioCtx.destination);

  const thump = audioCtx.createOscillator();
  thump.type = "sine";
  thump.frequency.setValueAtTime(170, now);
  thump.frequency.exponentialRampToValueAtTime(85, now + 0.2);
  thump.connect(thumpGain);
  thump.start(now);
  thump.stop(now + 0.32);

  const tickGain = audioCtx.createGain();
  tickGain.gain.setValueAtTime(0, now);
  tickGain.gain.linearRampToValueAtTime(0.14, now + 0.004);
  tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  tickGain.connect(audioCtx.destination);

  const tick = audioCtx.createOscillator();
  tick.type = "sine";
  tick.frequency.setValueAtTime(920, now);
  tick.connect(tickGain);
  tick.start(now);
  tick.stop(now + 0.08);
}

export function initAudio(): void {
  getCtx();
}

export function getSharedAudioCtx(): AudioContext {
  return getCtx();
}

export async function preloadAll(): Promise<void> {
  await Promise.allSettled(SOUNDS.map(loadSound));
}

export function getLastSound(): SoundName {
  if (typeof window === "undefined") return "quiet-momentum";
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && ([...SOUNDS, "silence"] as string[]).includes(stored)) {
      return stored as SoundName;
    }
  } catch {
    return "quiet-momentum";
  }
  return "quiet-momentum";
}
