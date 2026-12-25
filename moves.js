// Five moves for anybody with VRM bones: idle, walk, wave, dance, sit. Pure numbers: time in, turns out, no browser needed.
// Axes of glTF: x to his left, y up, z the way he looks. Turns are given as [x, y, z] degrees (z first, then x, then y) and handed out as quaternions.
export const ONE = [0, 0, 0, 1]; const R = Math.PI / 180, TAU = Math.PI * 2, { sin, cos, abs, max, min, PI } = Math;
export const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const inverse = q => [-q[0], -q[1], -q[2], q[3]];
export const about = (axis, deg) => { const s = sin(deg * R / 2); return [axis === 'x' ? s : 0, axis === 'y' ? s : 0, axis === 'z' ? s : 0, cos(deg * R / 2)] };
export const quat = ([x = 0, y = 0, z = 0]) => mul(about('y', y), mul(about('x', x), about('z', z)));
export const apply = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a] };
export const euler = q => { const [x, y, z, w] = q; return [Math.asin(max(-1, min(1, 2 * (w * x - y * z)))) / R, Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)) / R, Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z)) / R] };
export const angle = (a, b) => 2 * Math.acos(min(1, abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) / R;
export function slerp(a, b, k) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1 } let p = 1 - k, q = k; if (d < 0.9995) { const t = Math.acos(d), n = sin(t); p = sin((1 - k) * t) / n; q = sin(k * t) / n } const o = a.map((v, i) => v * p + b[i] * q * s), l = Math.hypot(...o); return o.map(v => v / l) }
export const soft = u => { u = max(0, min(1, u)); return u * u * (3 - 2 * u) }; export const mix = (a, b, k) => a + (b - a) * k; export const step = (t, a, b) => soft((t - a) / (b - a));

/** What the moves must know about somebody. place(bone) gives the rest place of a bone; extras come from the file (sit: how he sits). */
export function person(place, extras = {}) {
  const at = {}; for (const b of ['hips', 'spine', 'chest', 'neck', 'head', 'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand']) { const v = place(b); if (v) at[b] = v }
  const hip = place('leftUpperLeg'), knee = place('leftLowerLeg'), foot = place('leftFoot'), hips = place('hips'), hand = place('leftHand'), arm = place('leftUpperArm'), leg = hip[1] - foot[1];
  return { at, hip, knee, foot, hips, thigh: hip[1] - knee[1], shin: knee[1] - foot[1], ankle: foot[1], leg, arm: hand[0] - arm[0], size: foot[1] / 0.078, heel: 0.072 * foot[1] / 0.078, toe: 0.185 * foot[1] / 0.078, sit: extras.sit || { splay: 12, lift: 84, drop: hip[1] - 0.10 }, own: !!extras.sit };
}

const UP = { spine: ['hips'], chest: ['spine', 'hips'], neck: ['chest', 'spine', 'hips'], head: ['neck', 'chest', 'spine', 'hips'] }; for (const s of ['left', 'right']) { UP[s + 'Shoulder'] = ['chest', 'spine', 'hips']; UP[s + 'UpperArm'] = [s + 'Shoulder', 'chest', 'spine', 'hips']; UP[s + 'LowerArm'] = [s + 'UpperArm', ...UP[s + 'UpperArm']]; UP[s + 'Hand'] = [s + 'LowerArm', ...UP[s + 'LowerArm']] }
/** Where a bone is in a pose (as seen from the place where somebody stands): its turn q and its place t. Bones that somebody does not have are skipped. */
export function where(p, pose, bone) {
  const up = (UP[bone] || []).find(b => p.at[b]), q = pose.turns[bone] || ONE; if (!up) return { q, t: p.at.hips.map((v, i) => v + pose.hips[i]) }
  const u = where(p, pose, up); return { q: mul(u.q, q), t: apply(u.q, p.at[bone].map((v, i) => v - p.at[up][i])).map((v, i) => v + u.t[i]) };
}
/** Where a point that belongs to a bone (given in the T-pose) is in a pose. */
export const spot = (p, pose, bone, point) => { const w = where(p, pose, bone); return apply(w.q, point.map((v, i) => v - p.at[bone][i])).map((v, i) => v + w.t[i]) };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) };
/** The shortest turn from one direction to another. */
export const arc = (a, b) => { const d = dot(a, b); if (d < -0.99999) return [0, 0, 1, 0]; const c = cross(a, b), q = [...c, 1 + d], l = Math.hypot(...q); return q.map(v => v / l) };
/** The pose with one hand (the middle of the mitten) at a point. pole: where the elbow should point; twist: degrees the hand turns about the arm; k: how much of it (0..1). */
export function grab(p, pose, side, to, { pole = null, k = 1, hand = null } = {}) {
  const sg = side === 'left' ? 1 : -1, U = side + 'UpperArm', L = side + 'LowerArm', H = side + 'Hand', sh = where(p, pose, U), up = mul(sh.q, inverse(pose.turns[U] || ONE)), a = Math.hypot(...p.at[L].map((v, i) => v - p.at[U][i])), b = Math.hypot(...p.at[H].map((v, i) => v - p.at[L][i])) + 0.075 * p.size;
  const t = apply(inverse(up), to.map((v, i) => v - sh.t[i])), d = max(abs(a - b) + 0.012, min((a + b) * 0.9999, Math.hypot(...t))), dir = unit(t), c = max(-1, min(1, (d * d - a * a - b * b) / (2 * a * b))), bend = Math.acos(c), w = unit([sg * (a + b * c), 0, b * sin(bend)]);
  let u = arc(w, dir); const P = apply(inverse(up), pole || [sg * 0.55, -1, -0.25]), flat = v => unit(v.map((x, i) => x - dir[i] * dot(v, dir))), e = flat(apply(u, [sg, 0, 0])), f = flat(P), turn = Math.atan2(dot(cross(e, f), dir), dot(e, f)), s = sin(turn / 2); u = mul([dir[0] * s, dir[1] * s, dir[2] * s, cos(turn / 2)], u);
  const l = about('y', -sg * bend / R), turns = { ...pose.turns }; turns[U] = k < 1 ? slerp(pose.turns[U] || ONE, u, k) : u; turns[L] = k < 1 ? slerp(pose.turns[L] || ONE, l, k) : l; turns[H] = hand ? quat(hand) : k < 1 ? slerp(pose.turns[H] || ONE, ONE, k) : ONE; return { ...pose, turns };
}

/** Heel and toe of both boots (eight points), as seen from the place where somebody stands. */
export function soles(p, turns) {
  const H = turns.hips || ONE, pts = []; for (const s of ['left', 'right']) {
    const sg = s === 'left' ? 1 : -1, a = apply(H, [sg * p.hip[0] - p.hips[0], p.hip[1] - p.hips[1], p.hip[2] - p.hips[2]]), u = mul(H, turns[s + 'UpperLeg'] || ONE), k = apply(u, [0, -p.thigh, 0]), l = mul(u, turns[s + 'LowerLeg'] || ONE), f = apply(l, [0, -p.shin, 0]), q = mul(l, turns[s + 'Foot'] || ONE);
    for (const z of [-p.heel, p.toe]) for (const x of [-0.06, 0.06]) { const e = apply(q, [x * p.size, -p.ankle, z]); pts.push([0, 1, 2].map(i => p.hips[i] + a[i] + k[i] + f[i] + e[i])) }
  } return pts;
}
/** Lift or lower somebody so that the lower one of his boots stands on the floor. turns: quaternions. */
export const ground = (p, turns, hips = [0, 0, 0]) => [hips[0], hips[1] - min(...soles(p, turns).map(v => v[1] + hips[1])), hips[2]];
const both = (n, [x = 0, y = 0, z = 0], k = 1) => ({ ['left' + n]: quat([x, y, z]), ['right' + n]: quat([x * k, -y, -z]) }), HANG = 66;
const out = (p, t, extra = {}) => { const turns = {}; for (const k in t) turns[k] = t[k].length === 4 ? t[k] : quat(t[k]); return { turns, hips: extra.free ? extra.free : ground(p, turns, extra.hips), face: extra.face || {}, look: extra.look || [0, 0] } };

/** 0 = open, 1 = shut. seed: everybody has a rhythm of his own. */
export function blink(t, seed = 0) { let v = 0; const every = 3.4 + (seed * 0.37) % 1.3; for (const n of [Math.floor(t / every), Math.floor(t / every) + 1]) { const at = (n + 0.5 + 0.38 * sin(n * 12.9898 + seed * 78.233)) * every, two = sin(n * 4.1 + seed * 9) > 0.72; for (const a of two ? [at, at + 0.27] : [at]) { const u = (t - a) / 0.17; if (u > 0 && u < 1) v = max(v, u < 0.32 ? soft(u / 0.32) : soft((1 - u) / 0.68)) } } return v }

function idle(t, p) {
  const b = sin(t * TAU / 3), s = sin(t * TAU / 6), l = 9 * sin(t * TAU / 6 + 0.9) + 4 * sin(t * TAU / 3);
  return out(p, { hips: [0, 0, 1.4 * s], spine: [1.2 + 1.2 * b, 0, -0.8 * s], chest: [0.8 * b, l * 0.15, -0.6 * s], neck: [0, l * 0.3, 0], head: [-1.2 * b - 1, l * 0.7, 2 * sin(t * TAU / 6 + 0.4)],
    leftUpperArm: [-4, 0, -HANG + 2.5 * b], rightUpperArm: [-4, 0, HANG - 2.5 * b], leftLowerArm: [0, -22 - 3 * b, 0], rightLowerArm: [0, 22 + 3 * b, 0], leftHand: [0, 0, -6], rightHand: [0, 0, 6], leftUpperLeg: [0, 0, -1.4 * s], rightUpperLeg: [0, 0, -1.4 * s] }, { look: [l * 0.8, 0] });
}
export const PACE = 0.88;                                         // seconds for two steps
/** Thigh, knee and boot (degrees about x) that bring the ankle to `z` in front of the hip and `y` under it; flat: how the boot lies in the world (+ = heel up). */
export function reach(p, z, y, flat = 0) {
  const t = p.thigh, s = p.shin, d = min((t + s) * 0.9995, max(abs(t - s) * 1.02 + 0.001, Math.hypot(z, y))), k = Math.acos(max(-1, min(1, (d * d - t * t - s * s) / (2 * t * s)))), a = Math.atan2(z, y) + Math.atan2(s * sin(k), t + s * cos(k)); return { a: -a / R, k: k / R, foot: flat + (a - k) / R };
}
/** Half a step and the height of the hips while walking, for legs of this length. */
const gait = p => p.gait ||= (S => ({ S, H: Math.sqrt(p.leg * p.leg - (S * 1.15) ** 2) * 0.975 }))(0.37 * p.leg);
/** One leg at phase f (0..1): the first half on the floor from front to back, the second half through the air. */
function leg(f, p, dz = 0, G = gait(p)) {
  f -= Math.floor(f); const on = f < 0.5, u = on ? f * 2 : f * 2 - 1, down = u => { const P = mix(-13, 0, soft(u / 0.22)) + 24 * soft((u - 0.68) / 0.32), c = cos(P * R), s = sin(P * R), z = G.S * (1 - 2 * u); return P >= 0 ? [z + p.toe + p.ankle * s - p.toe * c, p.ankle * c + p.toe * s, P] : [z - p.heel + p.ankle * s + p.heel * c, p.ankle * c - p.heel * s, P] };
  if (on) { const [z, y, P] = down(u); return reach(p, z - dz, G.H + p.ankle - y, P) }
  const a = down(1), b = down(0), k = soft(u); return reach(p, mix(a[0], b[0], k) - dz, G.H + p.ankle - mix(a[1], b[1], k) - 0.24 * p.leg * sin(u * PI) ** 0.9, mix(a[2], b[2], soft(u * 1.15)));
}
function walk(t, p) {
  const f = t / PACE, w = sin(f * TAU), c = cos(f * TAU), dz = p.hip[0] * sin(7 * c * R), l = leg(f, p, dz), r = leg(f + 0.5, p, -dz), roll = 5.5 * sin(f * TAU + 0.5);
  return out(p, { hips: [3, -7 * c, roll], spine: [0, 5 * c, -roll * 0.5], chest: [1, 5 * c, -roll * 0.35], neck: [0, -2 * c, 0], head: [-3 + 1.5 * cos(2 * f * TAU), -1 * c, -roll * 0.35 + 1.5 * w],
    leftUpperLeg: [l.a - 3, 7 * c, -roll], leftLowerLeg: [l.k, 0, 0], leftFoot: [l.foot, 0, 0], rightUpperLeg: [r.a - 3, 7 * c, -roll], rightLowerLeg: [r.k, 0, 0], rightFoot: [r.foot, 0, 0],
    leftUpperArm: [34 * c, 0, -HANG + 6], rightUpperArm: [-34 * c, 0, HANG - 6], leftLowerArm: [0, -38 + 16 * c, 0], rightLowerArm: [0, 38 + 16 * c, 0], leftHand: [0, 0, -8], rightHand: [0, 0, 8] });
}
/** How far somebody has walked after t seconds, so that the boot on the floor stays where it is. */
export const stride = (t, p) => 4 * gait(p).S * t / PACE;
function wave(t, p) {
  const f = t / 0.55, w = sin(f * TAU), s = sin(t * TAU / 4.4), h = 0.5 - 0.5 * cos(t * TAU / 2.2);
  return out(p, { hips: [0, 0, 2.5 + 1.2 * s], spine: [0, 0, 1.5], chest: [0, 0, 1], neck: [0, 2, 2], head: [-3, 4, 6 + 2 * w], leftUpperArm: [-4, 0, -HANG + 3 * s], leftLowerArm: [0, -26, 0], leftHand: [0, 0, -6],
    rightUpperArm: [-10, 14, -30 - 4 * h], rightLowerArm: [0, 12, -52 - 26 * w], rightHand: [0, 0, -12 * sin(f * TAU - 0.9)], leftUpperLeg: [0, 0, -2.5 - 1.2 * s], rightUpperLeg: [0, 0, -2.5 - 1.2 * s] }, { face: { happy: 0.75 } });
}
export const BEAT = 0.5;                                         // 120 beats a minute
function dance(t, p) {
  // eight beats: four with the elbows out and the forearms like a clock that cannot decide, four flapping, with a turn all the way round
  const b = t / BEAT, u = b % 8, n = Math.floor(b), q = b - n, hit = 1 - soft(min(1, q / 0.55)), side = soft(q / 0.5), sg = n % 2 ? -1 : 1, s = mix(-sg, sg, side), dip = (1 - cos(b * TAU)) / 2, flap = step(u, 3.6, 4.1) * (1 - step(u, 7.6, 8)), turn = 360 * step(u, 4.2, 7.6), wing = 0.5 - 0.5 * cos(b * TAU * 1), kick = (v => max(0, sin(v * PI)))(u % 2 > 1 ? 0 : u % 2);
  const up = s * 82, La = [0, 0, mix(4, -12 + 30 * wing, flap)], Lf = [0, mix(0, -96, flap), mix(up, 8, flap)], Ra = [0, 0, mix(-4, 12 - 30 * wing, flap)], Rf = [0, mix(0, 96, flap), mix(up, -8, flap)], sw = 7 * s * (1 - flap), k = 13 + 20 * (1 - dip) * 0.7;
  return out(p, { hips: [2, turn, sw], spine: [0, 0, -sw * 0.7], chest: [3 * flap, 0, -sw * 0.6], neck: [0, 8 * s * (1 - flap), 0], head: [-3 + 5 * hit, 12 * s * (1 - flap), sw * 0.6],
    leftUpperArm: La, leftLowerArm: Lf, rightUpperArm: Ra, rightLowerArm: Rf, leftHand: [0, 0, s * 14 * (1 - flap)], rightHand: [0, 0, s * 14 * (1 - flap)],
    leftUpperLeg: [-k * 0.55, 0, -sw], leftLowerLeg: [k, 0, 0], leftFoot: [-k * 0.45, 0, 0], rightUpperLeg: [-k * 0.55, 0, -sw], rightLowerLeg: [k, 0, 0], rightFoot: [-k * 0.45, 0, 0] }, { face: { happy: 0.9 } });
}
function sit(t, p) {
  const b = sin(t * TAU / 3), s = sin(t * TAU / 6), w = sin(t * TAU / 1.5), S = p.sit, on = 0.5 - 0.5 * cos(t * TAU / 6), l = 14 * sin(t * TAU / 6 + 0.7);
  return out(p, { hips: [-1, 0, 1.2 * s], spine: [1 + 1.2 * b, 0, -s], chest: [1, l * 0.15, 0], neck: [0, l * 0.3, 0], head: [-2 - b, l * 0.7, 3 * s], leftUpperLeg: [-S.lift, S.splay + 2 * w * on, 0], rightUpperLeg: [-S.lift, -S.splay + 2 * w * on, 0], leftFoot: [9 * w * on - 4, 0, 6 * w * on], rightFoot: [-9 * w * on - 4, 0, 6 * w * on],
    leftUpperArm: [-22, 0, -56 + 2 * b], rightUpperArm: [-22, 0, 56 - 2 * b], leftLowerArm: [0, -38, 0], rightLowerArm: [0, 38, 0], leftHand: [0, 0, -4], rightHand: [0, 0, 4] }, { free: [0, -S.drop + 0.002, 0], look: [l * 0.7, 0], face: { relaxed: 0.25 } });
}
export const MOVES = { idle: { loop: 6, at: idle }, walk: { loop: PACE, at: walk }, wave: { loop: 4.4, at: wave }, dance: { loop: 8 * BEAT, at: dance }, sit: { loop: 6, at: sit } };

export function blend(a, b, k) {
  const turns = {}, face = {}; for (const j of new Set([...Object.keys(a.turns), ...Object.keys(b.turns)])) turns[j] = slerp(a.turns[j] || ONE, b.turns[j] || ONE, k);
  for (const f of new Set([...Object.keys(a.face), ...Object.keys(b.face)])) face[f] = mix(a.face[f] || 0, b.face[f] || 0, k); return { turns, face, hips: a.hips.map((v, i) => mix(v, b.hips[i], k)), look: a.look.map((v, i) => mix(v, b.look[i], k)) };
}
