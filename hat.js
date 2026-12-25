// The small town in Mayor Topp's hat. His door opens, one flies in, and there stands everybody once more, as stiff as on the first day. Whoever is clicked on gets elbows, dances, and plays along in the band.
// On the way in the picture is made of two: first the room, where the opening of the door leaves a mark (stencil), then the town, only where the mark is. As soon as the opening fills the window, only the town is drawn.
import * as T from './vendor/three-vrm.min.js'; import * as M from './moves.js'; import * as L from './logic.js'; import { Band } from './band.js';
const D = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ONE = new T.Quaternion(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, SUN = V(-0.55, 0.46, 0.70).normalize(), OPEN = -114;

// ---- how the town is painted: its corners carry the light of the sky already, the sun is a lamp
const U = { now: { value: 0 }, back: { value: V(0.55, 0.40, -0.74).normalize() }, sun: { value: SUN } }, chunk = n => `#include <${n}>`, VARY = 'varying vec3 vLight;', BOUNCE = 'vec3( .34, .29, .23 )';
const LIT = 'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', SHINE = 'vec3 outgoingLight = reflectedLight.directDiffuse + diffuseColor.rgb * vLight;';
function dress(m, key, vertex, fragment = []) { m.onBeforeCompile = s => { Object.assign(s.uniforms, U); for (const [k, list] of [['vertexShader', vertex], ['fragmentShader', fragment]]) for (const [a, b] of list) { if (!s[k].includes(a)) throw new Error(`shader ${key}: ${a} is gone`); s[k] = s[k].replace(a, b) } }; m.customProgramCacheKey = () => key; return m }
const after = (n, text) => [chunk(n), chunk(n) + '\n' + text];
const LOOKS = {
  toy: () => dress(new T.MeshLambertMaterial({ vertexColors: true }), 'toy', [after('color_pars_vertex', `attribute vec3 light; uniform vec3 back; ${VARY}`), after('beginnormal_vertex', `vLight = pow( pow( light, vec3( 4. ) ) + vec3( .0011, .0014, .0020 ), vec3( .25 ) ) + ${BOUNCE} * max( 0., dot( objectNormal, back ) );`)], [after('color_pars_fragment', VARY), [LIT, SHINE]]),
  land: () => dress(new T.MeshLambertMaterial({ vertexColors: true }), 'land', [after('color_pars_vertex', `attribute vec3 light, mask; uniform vec3 back; ${VARY} varying vec2 vMask, vAt;`), after('beginnormal_vertex', `vLight = light + ${BOUNCE} * max( 0., dot( objectNormal, back ) ); vMask = mask.xy; vAt = position.xz;`)], [after('color_pars_fragment', `${VARY} varying vec2 vMask, vAt;`), after('color_fragment', `
    float wob = sin( vAt.x * 2.9 + 1.7 * sin( vAt.y * 1.9 ) ) * sin( vAt.y * 2.3 + 1.3 * sin( vAt.x * 1.3 ) ), patchy = smoothstep( .1, .9, sin( vAt.x * .83 + 2. * sin( vAt.y * .41 ) ) * sin( vAt.y * .71 + 2. * sin( vAt.x * .37 ) ) ), way = abs( vMask.x ) * 4. + .07 * wob, shore = vMask.y * 20. + .5 * wob;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .78, 1., .27 ), .17 * patchy ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .82, .63, .29 ), smoothstep( .99, .94, way ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1., .90, .57 ), smoothstep( .90, .80, way ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1., .94, .67 ), smoothstep( 9., 7.6, shore ) );`), [LIT, SHINE]]),
  plant: sway => dress(new T.MeshLambertMaterial({ vertexColors: true, side: sway ? T.DoubleSide : T.FrontSide }), 'plant' + sway, [after('color_pars_vertex', `uniform float now; uniform vec3 back; ${VARY}`), [chunk('begin_vertex'), `vec3 transformed = position; ${sway ? 'vec2 spot = instanceMatrix[ 3 ].xz; float up = position.y * position.y; transformed.xz += vec2( sin( now * 1.9 + spot.x * .8 + spot.y * .5 ), .5 * sin( now * 1.4 + spot.y ) ) * .34 * up;' : ''}
    vec3 nw = normalize( mat3( instanceMatrix ) * objectNormal ); vLight = vec3( .262, .301, .360 ) * ( .62 + .38 * nw.y ) + vec3( .10, .12, .055 ) * ( .5 - .5 * nw.y ) + ${BOUNCE} * max( 0., dot( nw, back ) );`]], [after('color_pars_fragment', VARY), [LIT, SHINE], ...(sway ? [[chunk('normal_fragment_begin'), 'vec3 normal = normalize( vNormal ), nonPerturbedNormal = normal;']] : [])]),
  cloud: () => new T.MeshBasicMaterial({ vertexColors: true, fog: false }),
  water: () => dress(new T.MeshBasicMaterial({ vertexColors: true }), 'water', [after('common', 'varying vec3 vWorld;'), after('project_vertex', 'vWorld = ( modelMatrix * vec4( transformed, 1. ) ).xyz;')], [after('common', 'varying vec3 vWorld; uniform float now; uniform vec3 sun;'), after('color_fragment', 'vec3 to = vWorld - cameraPosition; vec2 w = vWorld.xz; float g = sin( w.x * .33 + now * .6 + 2. * sin( w.y * .11 ) ) * sin( w.y * .52 - now * .8 + 1.6 * sin( w.x * .09 ) ); diffuseColor.rgb = diffuseColor.rgb * ( .90 + .05 * g ) + vec3( 1., .93, .76 ) * smoothstep( .80, .95, g ) * .55 * pow( max( 0., dot( normalize( to.xz ), normalize( sun.xz ) ) ), 6. );')]),
  sky: () => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, toneMapped: false, uniforms: U, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1. ); gl_Position = p.xyww; }', fragmentShader: `varying vec3 d; uniform vec3 sun;
    vec3 ramp( float e, vec3 a, vec3 b, vec3 c, vec3 f, vec3 g, vec4 s ){ vec3 q = mix( a, b, smoothstep( 0., s.x, e ) ); q = mix( q, c, smoothstep( s.x, s.y, e ) ); q = mix( q, f, smoothstep( s.y, s.z, e ) ); return mix( q, g, smoothstep( s.z, s.w, e ) ); }
    void main(){ vec3 v = normalize( d ); float e = max( 0., asin( v.y ) / 1.5708 ), k = pow( max( 0., .5 + .5 * dot( normalize( v.xz + 1e-5 ), normalize( sun.xz ) ) ), 2.4 );
      vec3 away = ramp( e, vec3( .867, .922, .957 ), vec3( .761, .875, .949 ), vec3( .580, .804, .933 ), vec3( .384, .698, .886 ), vec3( .227, .557, .816 ), vec4( .06, .17, .38, 1. ) ), sunny = ramp( e, vec3( 1., .925, .745 ), vec3( .965, .945, .835 ), vec3( .714, .882, .910 ), vec3( .463, .761, .902 ), vec3( .247, .596, .831 ), vec4( .10, .25, .42, 1. ) );
      vec3 c = mix( away, sunny, k ); float a = acos( clamp( dot( v, sun ), -1., 1. ) ); c += vec3( 1., .80, .42 ) * ( .30 * exp( -a * 5. ) + .10 * exp( -a * 2.2 ) ); gl_FragColor = vec4( c, 1. ); }` }),
};
/** Everything that stands still as one piece, so that it is one draw call. */
function join(list) {
  let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count } const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), lig = new Uint8Array(nv * 4), idx = new Uint32Array(ni), p = V(), n = V(), N = new T.Matrix3(); let v = 0, k = 0;
  for (const o of list) { const A = o.geometry.attributes, I = o.geometry.index, c = A.position.count; N.getNormalMatrix(o.matrixWorld); for (let i = 0; i < c; i++) { p.fromBufferAttribute(A.position, i).applyMatrix4(o.matrixWorld).toArray(pos, (v + i) * 3); n.fromBufferAttribute(A.normal, i).applyMatrix3(N).normalize(); const q = (v + i) * 4; nor[q] = n.x * 127; nor[q + 1] = n.y * 127; nor[q + 2] = n.z * 127; col[q] = A.color.getX(i) * 65535; col[q + 1] = A.color.getY(i) * 65535; col[q + 2] = A.color.getZ(i) * 65535; col[q + 3] = 65535; if (A.color_1) { lig[q] = A.color_1.getX(i) * 255; lig[q + 1] = A.color_1.getY(i) * 255; lig[q + 2] = A.color_1.getZ(i) * 255 } else { lig[q] = 78; lig[q + 1] = 88; lig[q + 2] = 98 } } for (let i = 0; i < I.count; i++) idx[k + i] = I.getX(i) + v; v += c; k += I.count }
  const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(idx, 1)); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('color', new T.BufferAttribute(col, 4, true)); g.setAttribute('light', new T.BufferAttribute(lig, 4, true)); return g;
}
/** The town as a scene of its own. */
function build(gltf) {
  const s = new T.Scene(), still = [], looks = [], look = (k, ...a) => { const m = LOOKS[k](...a); looks.push(m); return m }, land = look('land'), cloud = look('cloud'), tree = look('plant', false), grass = look('plant', true), water = look('water'); s.fog = new T.Fog('#CFE3EE', 60, 560); gltf.scene.updateMatrixWorld(true);
  const list = []; gltf.scene.traverse(o => { if (o.isMesh) list.push(o) }); for (const o of list) {
    if (o.isInstancedMesh) { const w = /^clouds/.test(o.name); o.material = w ? cloud : /^trees/.test(o.name) ? tree : grass; o.receiveShadow = false; o.renderOrder = w ? 6 : 3; s.add(o) } else if (o.material.name === 'land') { const g = o.geometry; g.setAttribute('light', g.attributes.color_1); g.setAttribute('mask', g.attributes._mask); o.material = land; o.receiveShadow = true; o.renderOrder = 4; s.add(o) } else if (o.material.name === 'water') { o.material = water; o.renderOrder = 5; s.add(o) } else still.push(o); o.frustumCulled = false
  }
  const town = new T.Mesh(join(still), look('toy')); town.receiveShadow = true; town.frustumCulled = false; const dome = new T.Mesh(new T.SphereGeometry(10, 40, 24), look('sky')); dome.frustumCulled = false; dome.renderOrder = 9; s.add(town, dome);
  const sun = new T.DirectionalLight(new T.Color(1, 0.965, 0.90), 2.55), sky = new T.HemisphereLight('#dfeaff', '#cdb89a', 1.25), c = sun.shadow.camera; sun.castShadow = true; sun.target.position.set(L.PLACE[0], 1, L.PLACE[2] - 1.2); sun.position.copy(SUN).multiplyScalar(20).add(sun.target.position); Object.assign(c, { left: -7, right: 7, top: 5, bottom: -5, near: 4, far: 36 }); sun.shadow.mapSize.set(2048, 1536); sun.shadow.radius = 4; sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0005; s.add(sun, sun.target, sky); return { scene: s, looks };
}

export class Hat {
  /** o: { r, scene, cam, rig, S, person, bytes, xr, say(text), count(text), wide() } from the page. */
  constructor(o) { Object.assign(this, o); this.state = ''; this.inside = false; this.k = 0; this.t = 0; this.clock = 0; this.yaw = 0; this.pitch = 0; this.crowd = new L.Crowd(); this.eye = new T.PerspectiveCamera(50, 1, 0.05, 1600); this.ring = L.ring(L.HATROW.map(k => ({ reach: L.SIZE[k][0], girth: L.SIZE[k][1] }))); this.over = -1; this.H = null; this.door = 0; this.ready = false;
    this.veil = new T.Mesh(new T.SphereGeometry(0.5, 16, 12), new T.MeshBasicMaterial({ color: '#FFF3D6', side: T.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.veil.renderOrder = 99; this.veil.frustumCulled = false; this.veil.visible = false; this.cam.add(this.veil) }
  /** Fetches town and people; they are asked for only once. */
  load() { return this.job ||= (async () => {
    const [g, door] = await Promise.all([new T.GLTFLoader().loadAsync('town/town.glb'), fetch('town/door.json').then(a => a.json())]); this.info = door; Object.assign(this, { town: build(g) }); this.s = L.scale(door.h); this.folk = []; for (const k of L.HATROW) { const P = await this.person(k), bones = {}; P.twin.scene.traverse(o => { if (o.isBone) bones[o.name] = o }); this.folk.push({ k, P, bones, home: new T.Group(), ink: (P.twin.materials || []).filter(m => m.isOutline), rest: Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.position.clone()])) }); await new Promise(q => setTimeout(q, 8)) }
    for (const f of this.folk) this.town.scene.add(f.home); this.mid = this.folk.findIndex(f => f.k === 'topp');
    const p = new T.BufferGeometry(); p.setAttribute('position', new T.Float32BufferAttribute(door.mesh, 3)); this.gap = new T.Mesh(p, new T.MeshBasicMaterial({ color: '#FFE9B8', side: T.DoubleSide, stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp, toneMapped: false, fog: false })); this.gap.renderOrder = 50; this.gap.frustumCulled = false; this.gap.name = 'gap';
    this.settle(0); this.r.toneMapping = T.NeutralToneMapping; const c = this.r.compileAsync(this.town.scene, this.eye); this.r.toneMapping = T.NoToneMapping; if (this.state !== 'in') this.back(); await Promise.race([c, new Promise(q => setTimeout(q, 4000))]); this.ready = true;          // the twins go back to their mirror at once: only the first step of getting the colours ready needs them
  })().catch(e => { this.job = null; throw e }) }
  /** The twins of the mirror move into the hat, and back again when one leaves. */
  settle(dt) { for (const f of this.folk) if (f.P.twin.scene.parent !== f.home) { f.home.add(f.P.twin.scene); f.P.twin.scene.position.set(0, 0, 0); f.P.twin.scene.quaternion.identity(); f.P.twin.scene.visible = true; for (const n in f.bones) { f.bones[n].quaternion.identity(); f.bones[n].position.copy(f.rest[n]); f.bones[n].scale.set(1, 1, 1) } f.calm = 3 } this.people(dt) }
  back() { for (const f of this.folk || []) f.P.mirrored.add(f.P.twin.scene) }
  marks(on) { const set = m => { m.stencilWrite = on; m.stencilRef = 1; m.stencilFunc = on ? T.EqualStencilFunc : T.AlwaysStencilFunc }; this.town.looks.forEach(set); for (const f of this.folk) f.P.twin.scene.traverse(o => { if (o.isMesh) [o.material].flat().forEach(set) }) }

  /** One step of everybody in the town. */
  people(dt) {
    const eye = V(...L.PLACE); if (this.inside) this.cam.getWorldPosition(eye); this.folk.forEach((f, i) => {
      const { P } = f, x = P.twin, a = L.resident(P.p, this.ring[i], this.crowd.since[i], this.t, this.clock); let { pose, yaw } = a; if (this.turned && i === this.mid) { const u = M.soft((this.t - this.turned) / 0.7); yaw += 180 * u; pose = M.blend(pose, M.MOVES.idle.at(0, P.p), u) }
      f.home.position.set(L.PLACE[0] + a.x, a.y, L.PLACE[2] + a.z); f.home.rotation.y = yaw * D; const s = Math.sin(yaw * D), c = Math.cos(yaw * D), dx = eye.x - f.home.position.x, dz = eye.z - f.home.position.z, g = L.gaze([dx * c - dz * s, eye.y - P.eye[1], dx * s + dz * c], 0.55), stiff = this.crowd.since[i] < 0; if (!stiff) pose = L.look(pose, g.head.map(v => v * 0.45));
      for (const n in f.bones) if (!/^(root|.*\d)$/.test(n)) f.bones[n].quaternion.identity(); if (i === this.mid && this.leaf) (pose.turns = { ...pose.turns }).door = M.quat([0, this.leaf, 0]); for (const n in pose.turns) f.bones[n]?.quaternion.fromArray(pose.turns[n]); f.bones.hips.position.set(P.hips0[0] + pose.hips[0], P.hips0[1] + pose.hips[1], P.hips0[2] + pose.hips[2]);
      const e = x.expressionManager; e.resetValues(); for (const n in pose.face) e.setValue(n, pose.face[n]); if (stiff && this.over === i) e.setValue('surprised', 0.75); else if (!pose.face.surprised) e.setValue('blink', M.blink(this.t, i)); x.lookAt.autoUpdate = false; x.lookAt.yaw = g.eyes[0]; x.lookAt.pitch = g.eyes[1]; x.lookAt._needsUpdate = true; f.home.updateMatrixWorld(true); if (f.calm) { x.springBoneManager.reset(); f.calm-- } x.update(Math.min(dt, 1 / 20));
    }); U.now.value = this.t;
  }

  // ---- the way in
  wake() { if (this.loud() && navigator.userActivation?.hasBeenActive !== false) { this.band ||= new Band(); this.band.a.resume(); this.band.loud(true) } }
  begin() { this.wake(); this.onbegin?.(); this.moved = false; this.state = 'to'; this.k = 0; this.wait = 0; this.door = 0; this.t = 0; this.clock = 0; this.crowd = new L.Crowd(); this.turned = 0; this.leaf = 0; this.yaw = this.pitch = 0; this.over = -1; this.from = null; this.inside = false; this.load().catch(e => { console.error(e); this.say('The town did not come: ' + e.message); this.leave() }) }
  /** Without a flight, for somebody who wears a headset. */
  async jump() { this.begin(); await this.load(); if (this.state !== 'to') return; this.arrive() }
  hush() { return M.soft(this.k * 1.6) }
  /** Where the camera of the page is while one flies; P: the mayor outside, start: where it would be without all this. */
  camera(dt, P, start) {
    const b = P.bones.hat1; b.updateWorldMatrix(true, false); const q = b.getWorldQuaternion(new T.Quaternion()), info = this.info || L.HATDOOR, c = V(...info.mid).applyMatrix4(b.matrixWorld), H = this.H = L.inhat(c.toArray(), V(0, 0, -1).applyQuaternion(q).toArray(), V(0, 1, 0).applyQuaternion(q).toArray(), L.scale(info.h)), turn = q.clone().multiply(new T.Quaternion(0, 1, 0, 0));
    this.t += dt; this.clock += dt; if (this.state === 'to') { this.wait += dt; if (this.wait > 0.30) this.k = Math.min(1, this.k + dt / 1.7); const w = L.wayin(0), to = V(...L.at(H, [w.x, w.y, w.z])), u = M.soft(this.k); this.cam.position.copy(start.pos).lerp(to, u); this.cam.quaternion.copy(start.turn).slerp(turn, u); this.fov = mix(start.fov, 30, u); if (this.k >= 1) { this.state = 'knock'; this.wait = 0 } }
    else { if (this.state === 'knock') { this.wait += dt; const n = this.wait % 1.1; this.door = -6 * Math.max(0, Math.sin(n * 22)) * (n < 0.29 ? 1 : 0); if (this.ready && this.wait > 0.35) { this.state = 'in'; this.k = 0; this.wait = 0; this.door = 0; this.settle(0); this.marks(true); b.add(this.gap); if (this.loud()) this.band?.creak() } }
      if (this.state === 'in') { this.wait += dt; const o = clamp(this.wait / 0.55, 0, 1); this.door = OPEN * (1 - Math.exp(-6.5 * o) * Math.cos(9 * o)); if (this.wait > 0.25) this.k = Math.min(1, this.k + dt / 3.1); this.people(dt) }
      const k = this.state === 'in' ? this.k : 0, w = L.wayin(k), p = [w.x, w.y, w.z]; this.cam.position.set(...L.at(H, p)); this.cam.quaternion.copy(turn); this.fov = mix(30, this.wide(), M.soft((k - 0.15) / 0.85)); this.eye.position.set(...p); this.eye.quaternion.identity(); this.outside = (w.z - L.GATE.z) * this.s; if (this.outside < 0.045 && this.state === 'in') this.cross() }
  }
  /** Through the door: from here on the page's camera stands in the town. */
  cross() { this.inside = true; this.gap.removeFromParent(); this.marks(false); this.town.scene.add(this.rig); this.rig.position.set(0, 0, 0); this.rig.rotation.set(0, 0, 0); this.rig.scale.setScalar(1); this.cam.near = 0.05; this.cam.far = 1600; this.cam.layers.set(0); this.cam.updateProjectionMatrix() }
  arrive() { if (this.state === '') return; this.settle(0); if (!this.inside) this.cross(); this.state = 'here'; this.k = 1; this.count(this.crowd.say()); this.onhere?.(this.crowd) }
  /** The room, and through the open door the town. */
  draw() {
    const { r } = this, c = this.cam; if (this.state !== 'in' || this.inside) return r.render(this.scene, c); this.eye.fov = c.fov; this.eye.aspect = c.aspect; this.eye.updateProjectionMatrix(); this.eye.updateMatrixWorld(true); r.render(this.scene, c); r.autoClear = false; r.clearDepth(); r.toneMapping = T.NeutralToneMapping; r.render(this.town.scene, this.eye); r.toneMapping = T.NoToneMapping; r.autoClear = true;
  }

  // ---- in the town
  tick(dt) {
    this.t += dt; this.clock += dt; const { cam, xr, S } = this; if (this.state === 'in') { this.wait += dt; this.k = Math.min(1, this.k + dt / 3.1); if (this.k >= 1) this.arrive() }
    this.tools(xr.on); if (xr.on) { this.rig.position.set(L.PLACE[0], 0, L.PLACE[2]); this.rig.rotation.set(0, 0, 0); this.rig.scale.setScalar(1); this.rig.updateMatrixWorld(true); this.over = -1; for (const i of [0, 1]) { const h = this.r.xr.getController(i); if (h.visible) { const n = this.along(h); if (n >= 0) this.over = n } } }
    else if (this.state === 'deep') this.dive(dt); else {
      const w = L.wayin(this.k), free = M.soft((this.k - 0.6) / 0.4), aim = !this.moved ? [0, 0] : this.touch ? this.aim || [0, 0] : [-S.pointer[0] * 78, S.pointer[1] * (S.pointer[1] > 0 ? 30 : 20)], e = 1 - Math.exp(-6 * dt); this.yaw += (aim[0] * free - this.yaw) * e; this.pitch += (aim[1] * free - this.pitch) * e; cam.position.set(w.x, w.y, w.z); cam.quaternion.setFromEuler(new T.Euler(this.pitch * D, this.yaw * D, 0, 'YXZ')); this.fov = mix(30, this.wide(), M.soft((this.k - 0.15) / 0.85)); cam.updateMatrixWorld(true); this.over = this.state === 'here' && !this.touch && this.moved ? this.at(S.pointer) : -1;
    }
    const v = this.veil; if (this.light > 0) { this.light = Math.max(0, this.light - dt / 0.7); v.material.opacity = this.light } v.visible = v.material.opacity > 0; this.people(dt); if (!xr.on && Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix() } this.r.toneMapping = T.NeutralToneMapping; this.r.render(this.town.scene, cam); this.r.toneMapping = T.NoToneMapping;
  }
  /** In a headset: a red mitten on each hand and a line that shows whom one points at. */
  tools(on) {
    for (const f of this.folk || []) for (const m of f.ink) m.visible = !on;          // four metres away an ink line is thinner than a point of the headset's screen: it would only flicker, and cost half of the triangles
    if (on && !this.gear) { const red = new T.MeshLambertMaterial({ color: '#E8553A' }), line = new T.MeshBasicMaterial({ color: '#FFF3D6', transparent: true, opacity: 0.6, depthWrite: false, fog: false }), ball = (w, h, d, x, y, z, turn = 0) => { const m = new T.Mesh(new T.SphereGeometry(1, 20, 14), red); m.scale.set(w, h, d); m.position.set(x, y, z); m.rotation.y = turn; return m };
      this.gear = [0, 1].map(i => { const beam = new T.Mesh(new T.CylinderGeometry(0.0025, 0.004, 3.2, 8).rotateX(-Math.PI / 2).translate(0, 0, -1.68), line), hand = new T.Group(); hand.add(ball(0.046, 0.034, 0.066, 0, 0, -0.03), ball(0.017, 0.017, 0.036, 0.048, 0.004, -0.02, -0.6), ball(0.017, 0.017, 0.036, -0.048, 0.004, -0.02, 0.6), ball(0.040, 0.036, 0.020, 0, 0, 0.045)); this.r.xr.getController(i).add(beam); this.xr.hands[i].add(hand); return { beam, hand } }) }
    for (const [i, g] of (this.gear || []).entries()) { g.beam.visible = on; g.hand.visible = on; g.hand.children[1].visible = this.xr.side[i] === 'left'; g.hand.children[2].visible = this.xr.side[i] !== 'left' }
  }
  places() { return this.folk.map((f, i) => ({ x: f.home.position.x, z: f.home.position.z, tall: f.P.tall, wide: 0.5 })) }
  ray(from, dir) { return L.pick(from.toArray(), dir.toArray(), this.places()) }
  at(pointer) { const c = new T.Raycaster(); c.setFromCamera(new T.Vector2(...pointer), this.cam); return this.ray(c.ray.origin, c.ray.direction) }
  along(h) { return this.ray(h.getWorldPosition(V()), V(0, 0, -1).applyQuaternion(h.getWorldQuaternion(new T.Quaternion()))) }
  /** Somebody was clicked on. */
  touchOne(i) {
    if (i < 0 || this.state !== 'here') return; if (this.crowd.done) { if (i === this.mid) this.deeper(); return } const n = this.crowd.pop(i, this.t); if (n < 0) return; const k = L.HATROW[i]; if (this.loud()) { this.wake(); this.band?.pop(n); this.band?.join(k, this.clock) } this.count(this.crowd.say()); this.say(L.SAY[k]); if (this.crowd.done) setTimeout(() => { if (this.state === 'here' && this.crowd.done) this.say('The mayor in here wears a hat as well.') }, 2600); this.onhere?.(this.crowd);
  }
  click(pointer) { if (this.state === 'here') this.touchOne(this.at(pointer)) }
  point(h) { this.touchOne(this.along(h)) }
  /** Into the hat of the mayor in the hat. */
  deeper() { if (this.state !== 'here' || !this.crowd.done) return; if (this.xr.on) { this.again(); return } this.state = 'deep'; this.turned = this.t; this.dk = 0; this.start = { pos: this.cam.position.clone(), turn: this.cam.quaternion.clone(), fov: this.cam.fov }; this.say(''); this.onhere?.(null) }
  dive(dt) {
    this.dk += dt; const f = this.folk[this.mid], b = f.bones.hat1, q = b.getWorldQuaternion(new T.Quaternion()), n = V(0, 0, -1).applyQuaternion(q), c = V(...this.info.mid).applyMatrix4(b.matrixWorld), turn = q.multiply(new T.Quaternion(0, 1, 0, 0)), u = M.soft((this.dk - 0.35) / 1.5), go = clamp((this.dk - 2.0) / 0.75, 0, 1), o = clamp((this.dk - 1.75) / 0.5, 0, 1); if (o > 0 && !this.leaf && this.loud()) this.band?.creak(); this.leaf = OPEN * M.soft(o) || 0; if (o > 0 && !this.gap.parent) { this.gap.material.stencilWrite = false; b.add(this.gap) }
    this.cam.position.copy(this.start.pos).lerp(c.clone().addScaledVector(n, mix(0.62, 0.06, go * go)), u); this.cam.quaternion.copy(this.start.turn).slerp(turn, u); this.fov = mix(this.start.fov, 42, u); this.veil.material.opacity = M.soft((go - 0.35) / 0.65); if (go >= 1) this.again();
  }
  again() { this.gap.removeFromParent(); this.gap.material.stencilWrite = true; this.leaf = 0; this.turned = 0; this.crowd.again(); this.band?.hush(); this.t = 0; this.clock = 0; this.light = 1; this.veil.material.opacity = 1; this.state = 'in'; this.k = 0.45; this.yaw = this.pitch = 0; for (const f of this.folk) f.calm = 3; if (this.xr.on) this.arrive(); this.count(this.crowd.say()) }
  leave() { if (!this.state) return; this.tools(false); const was = this.inside; this.state = ''; this.inside = false; this.band?.hush(); this.band?.loud(false); this.gap?.removeFromParent(); this.back(); this.veil.visible = false; this.veil.material.opacity = 0; this.light = 0; this.door = 0; this.turned = 0; this.leaf = 0; if (was) { this.scene.add(this.rig); this.rig.position.set(0, 0, 0); this.cam.near = 0.03; this.cam.far = 60; this.cam.layers.set(0); this.cam.layers.enable(10); this.cam.updateProjectionMatrix() } this.gone?.() }
}
