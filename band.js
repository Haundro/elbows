// The band in the hat: eight loops of four seconds, one for everybody who has elbows, and a pop for every click. All of it is worked out here from sines and noise; no sound is loaded.
// The tune is the dance tune of the film (sound/tune.py). It starts only when somebody presses a button.
export const BEAT = 0.5, LOOP = 8 * BEAT, SCALE = 'C5 D5 E5 F5 G5 A5 B5 C6'.split(' ');
export const TUNE = [[0, 'C5'], [0.25, 'D5'], [0.5, 'E5'], [0.75, 'F5'], [1, 'G5'], [1.25, 'A5'], [1.5, 'B5'], [1.75, 'C6'], [2, 'A5'], [2.25, 'F5'], [2.5, 'G5'], [2.75, 'E5'], [3, 'D5'], [3.25, 'B4'], [3.5, 'C5']];
export const BASS = 'C3 G2 C3 G2 F2 C3 G2 C3'.split(' '), PAH = 'E4 G4 C5,F4 G4 B4,E4 G4 C5,E4 G4 C5,F4 A4 C5,E4 G4 C5,F4 G4 B4,E4 G4 C5'.split(',').map(s => s.split(' '));
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, { sin, exp, min, PI } = Math;
export const hertz = p => 440 * 2 ** ((STEP[p[0]] + (p[1] === 'b' ? -1 : 0) + 12 * (+p.at(-1) + 1) - 69) / 12);
/** One note into a loop; what rings longer than the loop comes in again at its beginning. over: [times the pitch, how loud, how fast it dies away]. */
function note(a, rate, t, p, { dur = 9, amp = 1, rise = 0.003, fall = 0.03, over = [[1, 1, 6]], wave = 0 }) {
  const f = hertz(p), n = a.length, from = Math.round(t * rate), long = Math.round(min(dur + fall * 5, 1.6) * rate); for (let i = 0; i < long; i++) { const s = i / rate, env = min(1, s / rise) * (s > dur ? exp(-(s - dur) / fall) : 1), w = wave ? wave * sin(2 * PI * 5.4 * s) * min(1, s / 0.25) : 0; let v = 0; for (const [m, k, d] of over) if (f * m < rate * 0.45) v += k * exp(-d * s) * sin(2 * PI * f * m * s + w * m); a[(from + i) % n] += amp * env * v }
}
let seed = 7; const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
function tap(a, rate, t, { amp = 1, tone = 0, die = 60, long = 0.09 }) { const n = a.length, from = Math.round(t * rate); let old = 0; for (let i = 0; i < long * rate; i++) { const s = i / rate, x = noise(), hiss = x - old; old = x; a[(from + i) % n] += amp * min(1, s / 0.0015) * min(1, (long - s) / 0.01) * exp(-die * s) * (tone ? sin(2 * PI * tone * s) + 0.35 * sin(2 * PI * tone * 2.7 * s) : 0.5 * hiss) } }
const WOOD = [[1, 1, 7], [3.93, 0.26, 24], [9.2, 0.06, 60]], BELL = [[1, 1, 3.2], [2.76, 0.30, 6], [5.4, 0.10, 12]], REED = [[1, 1, 0], [2, 0.55, 0], [3, 0.36, 0], [4, 0.16, 0], [5, 0.10, 0]], BRASS = [[1, 1, 3], [2, 0.62, 5], [3, 0.30, 8], [4, 0.12, 12]], STRING = [[1, 1, 9], [2, 0.5, 13], [3, 0.28, 18], [4, 0.14, 26]];
/** Who plays what, and how loud its loudest moment is. */
const PARTS = {
  dabb: [0.21, (a, r) => { for (const [t, p] of TUNE) note(a, r, t, p, { over: WOOD, dur: 0.24, fall: 0.03 }) }],
  fern: [0.10, (a, r) => { for (const [t, p] of TUNE) if (t % 0.5 === 0) note(a, r, t, p.replace(/\d/, d => +d + 1), { over: BELL }) }],
  pip: [0.10, (a, r) => { for (const [t, p, d] of [[0, 'E5', 0.42], [0.5, 'F5', 0.42], [1, 'G5', 0.92], [2, 'A5', 0.42], [2.5, 'G5', 0.42], [3, 'F5', 0.42], [3.5, 'E5', 0.42]]) note(a, r, t, p, { over: [[1, 1, 0], [2, 0.08, 0]], dur: d, rise: 0.04, fall: 0.03, wave: 0.35 }) }],
  topp: [0.17, (a, r) => BASS.forEach((p, i) => note(a, r, i * BEAT, p, { over: BRASS, dur: 0.20, rise: 0.012, fall: 0.035 }))],
  gran: [0.06, (a, r) => { for (let i = 0; i < 32; i++) tap(a, r, i * BEAT / 4, { amp: [1, 0.35, 0.7, 0.35][i % 4], die: 55 }) }],
  hobb: [0.08, (a, r) => { for (let i = 0; i < 16; i++) tap(a, r, i * BEAT / 2, { tone: i % 2 ? 1180 : 880, amp: i % 2 ? 0.7 : 1, die: 90, long: 0.07 }) }],
  bunn: [0.11, (a, r) => PAH.forEach((c, i) => c.forEach(p => note(a, r, i * BEAT + BEAT / 2, p, { over: REED, dur: 0.12, rise: 0.012, fall: 0.025 })))],
  penn: [0.09, (a, r) => PAH.forEach((c, i) => [0, 1, 2, 1].forEach((n, q) => note(a, r, i * BEAT + q * BEAT / 4, c[n], { over: STRING, dur: 0.10, fall: 0.03 })))],
};
/** One loop as plain numbers. */
export function part(who, rate) { const [loud, play] = PARTS[who], a = new Float32Array(Math.round(LOOP * rate)); seed = 7; play(a, rate); let top = 0; for (const v of a) top = Math.max(top, Math.abs(v)); for (let i = 0; i < a.length; i++) a[i] *= loud / top; return a }
/** The pop of an elbow and the note that belongs to it: number 0 to 7 of the scale. */
export function pop(n, rate) {
  const long = 0.62, a = new Float32Array(Math.round(long * rate)); let turn = 0; for (let i = 0; i < 0.05 * rate; i++) { const s = i / rate; turn += 2 * PI * (260 + 1500 * (s / 0.05) ** 2) / rate; a[i] += 0.32 * min(1, s / 0.002) * min(1, (0.05 - s) / 0.012) * sin(turn) }
  const w = new Float32Array(a.length); note(w, rate, 0, SCALE[n], { over: [[1, 1, 5], [3.93, 0.22, 22]], dur: 0.45, fall: 0.03, amp: 0.27 }); const from = Math.round(0.046 * rate); for (let i = from; i < a.length; i++) a[i] += w[i - from] * min(1, (a.length - 1 - i) / (0.04 * rate)); return a;
}
/** The small door: a chord that wants to go on, upwards. */
export function creak(rate) { const a = new Float32Array(Math.round(1.5 * rate)); 'G4 B4 D5 F5 G5 B5 D6 F6'.split(' ').forEach((p, i) => note(a, rate, 0.02 + i * 0.075, p, { over: BELL, amp: 0.09, dur: 0.7, fall: 0.08 })); for (let i = 0; i < a.length; i++) a[i] *= min(1, (a.length - 1 - i) / (0.2 * rate)); return a }

export class Band {
  constructor() { const A = this.a = new (window.AudioContext || window.webkitAudioContext)(); this.out = A.createGain(); this.out.gain.value = 0.85; const lid = A.createDynamicsCompressor(); lid.threshold.value = -9; lid.ratio.value = 6; this.out.connect(lid).connect(A.destination); this.store = {}; this.play = {}; A.resume() }
  sheet(name, make) { if (!this.store[name]) { const d = make(this.a.sampleRate), b = this.a.createBuffer(1, d.length, this.a.sampleRate); b.copyToChannel(d, 0); this.store[name] = b } return this.store[name] }
  once(name, make, loud = 1) { const s = this.a.createBufferSource(), g = this.a.createGain(); s.buffer = this.sheet(name, make); g.gain.value = loud; s.connect(g).connect(this.out); s.start() }
  pop(n) { this.once('pop' + n, r => pop(n, r)) }
  creak() { this.once('creak', creak) }
  /** From the next half beat on `who` plays along. clock: the second the dance is at. */
  join(who, clock) { if (this.play[who]) return; const s = this.a.createBufferSource(), half = BEAT / 2, wait = Math.ceil(clock / half + 0.2) * half - clock; s.buffer = this.sheet(who, r => part(who, r)); s.loop = true; s.connect(this.out); s.start(this.a.currentTime + wait, (clock + wait) % LOOP); this.play[who] = s }
  hush() { for (const k in this.play) this.play[k].stop(); this.play = {} }
  loud(on) { this.out.gain.setTargetAtTime(on ? 0.85 : 0, this.a.currentTime, 0.05) }
}
