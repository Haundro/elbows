// What the page decides, without a browser: which move comes next, how a face changes, where eyes and head look, where somebody may walk, and what a headset does to a body.
import * as M from './moves.js';
export const ORDER = ['pip', 'hobb', 'bunn', 'gran', 'topp', 'penn', 'dabb', 'fern'];
/** The room behind each of them. */
export const ROOM = { pip: '#8ED2C4', hobb: '#F3C46B', bunn: '#8FD0B8', gran: '#F2C879', topp: '#F0B8A0', penn: '#7FC4C8', dabb: '#F09C86', fern: '#F6C9A8' };
export const MOODS = ['happy', 'angry', 'sad', 'relaxed', 'surprised'], MOUTHS = ['aa', 'ih', 'ou', 'ee', 'oh'], EXTRA = ['blink', 'laugh'];
export const next = (key, by) => ORDER[(ORDER.indexOf(key) + by + ORDER.length) % ORDER.length];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** A file; when it gets lost, a second try by itself after a moment. */
export async function get(url, kind = 'arrayBuffer', wait = 1200) { const go = async o => { const a = await fetch(url, o); if (!a.ok) throw new Error(`${url}: ${a.status}`); return await a[kind]() }; try { return await go() } catch { await new Promise(q => setTimeout(q, wait)); return go({ cache: 'reload' }) } }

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
  return ['left', 'right'].reduce((p, s) => hands[s] ? reach(person, p, s, hands[s]) : p, pose);
}
/** A mitten at a point. Round people have short arms, so an arm that does not get there grows: long.left and long.right say how many times its length (at most `most`). */
export function reach(person, pose, side, to, o = {}, most = 1.5) {
  const p = M.grab(person, pose, side, to, o), sh = M.where(person, pose, side + 'UpperArm').t, mitten = 0.075 * person.size, k = clamp((Math.hypot(...to.map((v, i) => v - sh[i])) - mitten) / person.arm, 1, most); return { ...p, long: { ...pose.long, [side]: 1 + (k - 1) * (o.k ?? 1) } };
}

/** How the person sits in a window of w x h: how far the camera stands, how much lower than his middle it looks (so that he moves up, away from the buttons), and whether the window is so low that the buttons need one row. */
export function frame(w, h) { const low = h < 480 && w > h, tall = w / h < 1; return { low, tall, wide: w > 860 && !low, dist: tall ? 8.8 : low ? 8.6 : 6.1, down: tall ? 0.30 : low ? 0.34 : 0.09 } }

/** The way from outside into his eyes, k from 0 to 1: once half round him, over his shoulder, into the head. The mirror wall stands between him and where the camera begins, so it only comes up (rise 0 to 1) when the camera is past it; veil: how milky the glass still is.
 *  own: from here on the camera is so close that his own head must not be drawn. */
export function flight(k, { out, aim, eye, to, glass, fov }) {
  const line = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), round = M.soft(clamp(k / 0.74, 0, 1)), into = M.soft(clamp((k - 0.62) / 0.38, 0, 1)), far = Math.hypot(out[0], out[2]), from = Math.atan2(out[0], out[2]), a = from + (Math.PI * 0.87 - from) * round, r = far + (1.7 - far) * round, p = [Math.sin(a) * r, out[1] + (eye[1] + 0.30 - out[1]) * round, Math.cos(a) * r];
  const z = glass - 0.45, rise = M.soft(clamp((z - p[2]) / (z + 0.35), 0, 1)), pos = line(p, eye, into), head = [eye[0], eye[1] - 0.10, eye[2]];
  return { pos, aim: line(line(aim, head, round), to, into), fov: fov[0] + (fov[1] - fov[0]) * M.soft(clamp((k - 0.25) / 0.75, 0, 1)), rise, veil: 1 - M.soft(clamp((k - 0.60) / 0.12, 0, 1)), own: into > 0.5 && Math.hypot(...pos.map((v, i) => v - eye[i])) < 0.62 };
}

// ---- the small town in the mayor's hat
/** Round the visitor, from his left to his right; how far each one's mitten is from his middle in the T-pose, and how thick he is. */
export const HATROW = ['dabb', 'fern', 'pip', 'topp', 'gran', 'hobb', 'bunn', 'penn'], RING = 4, WHEEL = 40, SIZE = { pip: [0.76, 0.47], hobb: [1.04, 0.67], bunn: [1.05, 0.62], gran: [0.92, 0.56], topp: [1.24, 0.73], penn: [0.90, 0.53], dabb: [0.99, 0.55], fern: [0.93, 0.42] };
/** The gate one comes in by (the small door, seen from the town) and the place where one stands then: x, height of the eye, z. The houses stand at z = 0. */
export const GATE = { x: -1.6, z: 8.2, high: 1.75 }, PLACE = [GATE.x, 1.30, GATE.z - 1.9];
/** Places in a half circle: a (degrees, to the right), x and z from the visitor, who looks along -z; dir: which way he turns. Neighbours stand so close that a mitten just clears the other one's belly. */
export function ring(sizes, R = RING) {
  const r = sizes.map((_, i) => R + (i % 2 ? 0.22 : 0)), step = sizes.slice(1).map((b, i) => { const a = sizes[i], s = Math.max(a.reach + b.girth, b.reach + a.girth) + 0.06; return Math.acos((r[i] ** 2 + r[i + 1] ** 2 - s * s) / (2 * r[i] * r[i + 1])) * 180 / Math.PI }), all = step.reduce((a, b) => a + b, 0); let a = -all / 2;
  return sizes.map((_, i) => { if (i) a += step[i - 1]; const w = a * Math.PI / 180; return { a, x: r[i] * Math.sin(w), z: -r[i] * Math.cos(w), dir: i % 2 ? -1 : 1 } });
}
/** The turn of one of them at second t: the wheels of a clock, each a quarter turn after the last one. */
export const wheel = (r, t) => -r.a + r.dir * WHEEL * t + (r.dir < 0 ? 90 : 0);
/** One of them at second t. since: when his elbow popped (-1: he has none); clock: where the dance is. Gives the pose, the turn, the place (x and z from the visitor) and how high he hops.
 *  The elbow snaps up and rings for a moment, he hops half a metre back, out of reach of the stiff arms beside him, turns to whoever clicked, and then he dances in step with the others. */
export const BACK = 0.5, DANCE = 1.15;
export function resident(p, r, since, t, clock) {
  const far = Math.hypot(r.x, r.z), place = b => ({ x: r.x * (far + b) / far, z: r.z * (far + b) / far }); if (since < 0) return { pose: { turns: {}, hips: [0, 0, 0], face: {}, look: [0, 0] }, yaw: wheel(r, t), y: 0, ...place(0) };
  const u = t - since, up = u <= 0 ? 0 : 88 * (1 - Math.exp(-13 * u) * Math.cos(17 * u)), was = wheel(r, since), more = ((-r.a - was + 540) % 360 + 360) % 360 - 180, on = M.soft((u - 0.30) / 0.75), hop = clamp(u / 0.42, 0, 1), calm = 1 - M.soft((u - 0.9) / 0.5);
  const popped = { turns: { leftLowerArm: M.quat([0, 0, up]), rightLowerArm: M.quat([0, 0, -up]), head: M.quat([-7 * M.soft(u / 0.12) * calm, 0, 0]) }, hips: [0, 0, 0], face: { surprised: M.soft(u / 0.08) * calm, happy: 1 - calm }, look: [0, 0] }, k = M.soft((u - DANCE) / 0.45), d = k > 0 ? M.MOVES.dance.at(clock % M.MOVES.dance.loop, p) : null;
  const pose = k >= 1 ? d : k > 0 ? { ...M.blend(popped, d, k), look: [0, 0] } : popped, low = Math.min(...M.soles(p, pose.turns).map(v => v[1])) + pose.hips[1]; if (k > 0 && k < 1 && low < 0) pose.hips = [pose.hips[0], pose.hips[1] - low, pose.hips[2]];
  return { pose, yaw: was + more * on, y: 0.13 * Math.sin(Math.PI * hop), ...place(BACK * M.soft(hop)) };
}
/** Whom a ray from the eye hits first: folk = [{x, z, tall, wide}]; -1: nobody. */
export function pick(eye, dir, folk) {
  let best = -1, far = 1e9; folk.forEach((f, i) => { const x = f.x - eye[0], z = f.z - eye[2], h = dir[0] ** 2 + dir[2] ** 2; if (h < 1e-9) return; const t = (x * dir[0] + z * dir[2]) / h, off = Math.hypot(dir[0] * t - x, dir[2] * t - z), y = eye[1] + dir[1] * t; if (t > 0 && off < f.wide && y > -0.1 && y < f.tall && t < far) { best = i; far = t } }); return best;
}
/** Who has elbows by now. */
export class Crowd {
  constructor() { this.depth = 1; this.since = HATROW.map(() => -1) }
  get free() { return this.since.filter(t => t >= 0).length }
  get done() { return this.free === HATROW.length }
  /** The elbow of number i pops at second t. Returns the number of the note it plays (0 to 7), -1 if he has one already. */
  pop(i, t) { if (this.since[i] >= 0) return -1; this.since[i] = t; return this.free - 1 }
  again() { this.depth++; this.since.fill(-1) }
  say() { const n = this.free; return this.done ? 'Everybody has elbows' : n ? `${n} of 8 ${n === 1 ? 'has' : 'have'} elbows` : this.depth === 1 ? 'Nobody here has ever met an elbow' : this.depth === 2 ? 'A hat in a hat: no elbows here either' : `Hat number ${this.depth}: no elbows here either` }
}
/** What each of them says when he meets his elbow. */
export const SAY = { dabb: 'Dabb: I have had paint on my nose for eleven years.', fern: 'Miss Fern: Hands up, everybody! No, really. Up.', pip: 'Pip: So that is what my nose feels like.', topp: 'Mayor Topp: I declare this arm open.', gran: 'Gran: Now I can hug back.', hobb: 'Hobb: I can nearly reach my own key!', bunn: 'Mrs Bunn: So that is what my buns taste like.', penn: 'Penn: I could open my letter now. I could.' };
/** The opening of the small door as the bone "hat1" sees it: the same numbers as in town/door.json, for a flight that begins before the file is there. */
export const HATDOOR = { h: 0.225, mid: [0, 0.28989, -0.38253] };
/** How much smaller the town is than the room outside when its gate is as high as the small door. */
export const scale = h => h / GATE.high;
/** The town in the hat: a matrix (16 numbers, column by column) from places in the town to places in the room; c: the middle of the opening, n: out of the hat, up, s: scale. */
export function inhat(c, n, up, s) { const r = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]], E = [GATE.x, GATE.high / 2, GATE.z], t = c.map((v, i) => v - s * (r[i] * E[0] + up[i] * E[1] + n[i] * E[2])); return [...r.map(v => v * s), 0, ...up.map(v => v * s), 0, ...n.map(v => v * s), 0, ...t, 1] }
export const at = (m, p) => [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
export function undo(m) { const q = m[0] ** 2 + m[1] ** 2 + m[2] ** 2, R = [0, 1, 2].map(i => [0, 1, 2].map(k => m[i * 4 + k] / q)), t = [m[12], m[13], m[14]]; return [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, ...[0, 1, 2].map(i => -R[i].reduce((a, v, k) => a + v * t[k], 0)), 1] }
/** The way in, k from 0 to 1, in the town's own metres: from behind the hat (95 cm outside) through the gate to one's place. */
export function wayin(k) { const u = M.soft(clamp(k, 0, 1)), out = 0.95 / scale(0.225); return { x: GATE.x, y: GATE.high * 0.5 + (PLACE[1] - GATE.high * 0.5) * M.soft(clamp((k - 0.55) / 0.45, 0, 1)), z: GATE.z + out + (PLACE[2] - GATE.z - out) * u } }
