// What the page decides, without a browser: which move comes next, how a face changes, where eyes and head look, where somebody may walk, and what a headset does to a body.
import * as M from './moves.js';
export const ORDER = ['pip', 'hobb', 'bunn', 'gran', 'topp', 'penn', 'dabb', 'fern'];
/** The room behind each of them. */
export const ROOM = { pip: '#8ED2C4', hobb: '#F3C46B', bunn: '#8FD0B8', gran: '#F2C879', topp: '#F0B8A0', penn: '#7FC4C8', dabb: '#F09C86', fern: '#F6C9A8' };
export const MOODS = ['happy', 'angry', 'sad', 'relaxed', 'surprised'], MOUTHS = ['aa', 'ih', 'ou', 'ee', 'oh'], EXTRA = ['blink', 'laugh'];
export const next = (key, by) => ORDER[(ORDER.indexOf(key) + by + ORDER.length) % ORDER.length];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Plays one move and fades into the next in a third of a second. Boots never go through the floor on the way. */
export class Mover {
  constructor(name = 'idle', fade = 0.35) { this.name = name; this.start = 0; this.fade = fade; this.from = null; this.since = -9 }
  go(name, now, person) { if (name === this.name || !M.MOVES[name]) return; const half = now - this.since < this.fade, old = { name: this.name, start: this.start }; const frozen = half ? this.at(now, person) : null; this.from = half ? () => frozen : t => M.MOVES[old.name].at(t - old.start, person); this.name = name; this.start = this.since = now }
  at(now, person) {
    const a = M.MOVES[this.name].at(now - this.start, person), k = (now - this.since) / this.fade; if (!this.from || k >= 1) return a;
    const p = M.blend(this.from(now), a, M.soft(k)), low = Math.min(...M.soles(person, p.turns).map(v => v[1])) + p.hips[1]; if (low < 0) p.hips = [p.hips[0], p.hips[1] - low, p.hips[2]]; return p;
  }
}

/** Weights that run after their goals. One mood at a time, one mouth at a time; blinking goes on by itself. */
export class Mimic {
  constructor(rate = 14) { this.rate = rate; this.w = {}; this.mood = ''; this.mouth = ''; this.extra = '' }
  pick(kind, name) { this[kind] = this[kind] === name ? '' : name; return this[kind] }
  step(dt, more = {}) {
    const goal = { ...more }; for (const n of [this.mood, this.mouth, this.extra]) if (n) goal[n] = 1; if (this.mood || this.extra === 'laugh') for (const n of MOODS) if (n !== this.mood) delete goal[n];
    const k = 1 - Math.exp(-this.rate * dt); for (const n of new Set([...Object.keys(goal), ...Object.keys(this.w)])) { const v = (this.w[n] || 0) + ((goal[n] || 0) - (this.w[n] || 0)) * k; if (v < 0.002 && !goal[n]) delete this.w[n]; else this.w[n] = v } return this.w;
  }
}

/** A direction (x to his left, y up, z the way he faces) as degrees: the head takes the first part, the eyes the rest. */
export function gaze([x, y, z], head = 0.55, most = [48, 22]) {
  let yaw = Math.atan2(x, z) * 180 / Math.PI, pitch = -Math.atan2(y, Math.hypot(x, z)) * 180 / Math.PI; if (Math.abs(yaw) > 115) { yaw = 0; pitch = 0 } yaw = clamp(yaw, -85, 85);
  const h = [clamp(yaw * head, -most[0], most[0]), clamp(pitch * head, -most[1], most[1])]; return { head: h, eyes: [clamp(yaw - h[0], -50, 50), clamp(pitch - h[1], -40, 40)] };
}
/** Adds a look to a pose. The turn is shared from the waist to the head, and a nod is kept small, so that a round body does not fold. */
export const NOD = 20;
export function look(pose, [yaw, pitch]) {
  const p = clamp(pitch, -NOD, NOD), add = (b, y, x) => { pose.turns[b] = M.mul(pose.turns[b] || M.ONE, M.quat([p * x, yaw * y, 0])) }; pose.turns = { ...pose.turns }; add('spine', 0, 0.25); add('chest', 0.20, 0.25); add('neck', 0.30, 0.22); add('head', 0.50, 0.28); return pose;
}

/** Walking in front of the mirror: x sideways, z towards the glass (at `glass`). */
export class Feet {
  constructor(glass = 1.5) { this.glass = glass; this.x = 0; this.z = 0; this.vx = 0; this.vz = 0; this.phase = 0 }
  step(dt, right, ahead, yaw, person, pace = 0.85) {
    const a = yaw * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), l = Math.hypot(right, ahead) || 1, r = right / Math.max(1, l), f = ahead / Math.max(1, l), k = 1 - Math.exp(-9 * dt); this.vx += ((s * f - c * r) * pace - this.vx) * k; this.vz += ((c * f + s * r) * pace - this.vz) * k;
    const x = clamp(this.x + this.vx * dt, -1.1, 1.1), z = clamp(this.z + this.vz * dt, -1.4, this.glass - 0.62); const went = Math.hypot(x - this.x, z - this.z), back = (x - this.x) * s + (z - this.z) * c < -1e-6; this.x = x; this.z = z; const one = M.stride(M.PACE, person); this.phase += (back ? -1 : 1) * went / one * M.PACE; this.speed = went / Math.max(dt, 1e-6); return Math.min(1, this.speed / 0.45);
  }
}

/** The body under a headset. head: [x, y, z] of the eyes, turn: quaternion, hands: {left, right}: points; everything as seen from the place where he stands, already in his size. */
export function wear(person, base, eye, { head, turn, hands = {} }) {
  const e = M.euler(turn), low = clamp(eye[1] - head[1], -0.03, person.leg * 0.72), l = M.reach(person, 0, person.leg - low, 0), pose = { ...base, turns: { ...base.turns, spine: M.quat([low * 14, 0, 0]), chest: M.quat([0, e[1] * 0.25, 0]), neck: M.quat([e[0] * 0.3 - low * 7, e[1] * 0.3, e[2] * 0.3]), head: M.quat([e[0] * 0.7 - low * 7, e[1] * 0.45, e[2] * 0.7]), hips: M.ONE }, hips: [0, -Math.max(0, low), 0], look: [0, 0] };
  for (const s of ['left', 'right']) { pose.turns[s + 'UpperLeg'] = M.quat([l.a, s === 'left' ? 9 * low / person.leg : -9 * low / person.leg, 0]); pose.turns[s + 'LowerLeg'] = M.quat([l.k, 0, 0]); pose.turns[s + 'Foot'] = M.quat([l.foot, 0, 0]) }
  return ['left', 'right'].reduce((p, s) => hands[s] ? M.grab(person, p, s, hands[s]) : p, pose);
}
