// draws one picture of the room from a plain description of it (see the frame object in liquid.js)
import { open, program, ready, use, texture, target, mesh, V, mul } from './gl.js';
import * as S from './shade.js';
import { speaker, dome, ball, floor } from './body.js';
const OS = S.OS, KEY = .55;
async function shape(url) {
  const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n, A = { pos: Int16Array, nor: Int16Array, ids: Uint16Array, tri: Uint32Array, seed: Float32Array, dir: Float32Array };
  for (const k in m.parts) m[k] = new A[k](b.slice(at + m.parts[k][0], at + m.parts[k][0] + m.parts[k][1] * A[k].BYTES_PER_ELEMENT)); return m;
}
const picture = url => new Promise((y, n) => { const i = new Image(); i.onload = () => y(i); i.onerror = n; i.src = url; });
// the studio: five soft windows and four thin strips that stay on in the dark
const aim = (p, t) => { const z = V.unit(V.sub(p, t)); let x = V.cross([0, 1, 0], z); x = V.len(x) > 1e-4 ? V.unit(x) : [1, 0, 0]; return [x, V.cross(z, x)]; };
const window_ = (p, t, w, h, watts, c, on) => ({ p, w, h, c: V.mul(c, watts / (4 * w * h)), on, ax: aim(p, t) });
function studio(O) {
  const k = KEY, a = V.add;
  return [window_([-4.5, 5, 6], [0, 0, 0], 3.4, 3.4, 720 * k, [1, .97, .93], 0), window_([6.8, 1, 3], [0, 0, .4], .7, 6, 210 * k, [.8, .9, 1], 0), window_([-6.6, -1.8, 2], [0, 0, .3], .5, 5, 120 * k, [1, .84, .72], 0), window_([0, -6.2, 3.2], [0, 0, .3], 7, .5, 120 * k, [.86, .92, 1], 0), window_([1.5, 1.2, 9.5], [.4, 0, 0], 1.2, 1.2, 60 * k, [1, 1, 1], 0),
    ...[[[-3.6, 2.4, 2.3], .35, 3.2, 150], [[3.9, 1.7, 1.9], .3, 3.2, 130], [[-1.2, -4.6, .8], 3.6, .34, 95], [[.6, 1.4, 5.2], 1.6, .22, 40]].map(([p, w, h, e]) => window_(a(O, p), a(O, [0, 0, 1]), w, h, e, [.8, .76, 1], 1))];
}
function daylight(gl, L) {                                           // what the five windows do to the floor and the backdrop, worked out once
  const W = 96, H = 128, D = new Float32Array(W * H * 4), n = 5;
  for (let j = 0; j < H; j++) { const s = (j + .5) / H * 46 - 12, a = Math.min(Math.max((s - 9) / 9, 0), Math.PI / 2), y = s < 9 ? s : 9 + 9 * Math.sin(a), z = s < 9 ? 0 : s < 23.14 ? 9 - 9 * Math.cos(a) : s - 14.14, ny = -Math.sin(a), nz = Math.cos(a);
    for (let i = 0; i < W; i++) { const x = (i + .5) / W * 28 - 14, o = (j * W + i) * 4;
      for (const l of L) { if (l.on) continue; const [X, Y] = l.ax, N = V.cross(X, Y), dA = l.w * l.h / n / n; let e = 0;
        for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) { const p = V.add(V.add(l.p, X, ((u + .5) / n - .5) * l.w), Y, ((v + .5) / n - .5) * l.h), d = [p[0] - x, p[1] - y, p[2] - z], r2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], r = Math.sqrt(r2); e += Math.max(0, V.dot(d, N) / r) * Math.max(0, (d[1] * ny + d[2] * nz) / r) / r2 * dA; }
        for (let c = 0; c < 3; c++) D[o + c] += e * l.c[c]; } } }
  return texture(gl, W, H, 16, D, true);
}
function ringlight(gl) {                                             // the light under the body, falling off over the floor, for one watt a lamp
  const n = 512, D = new Float32Array(n * 4), R = .93 * OS, h = .06 * OS + .10;
  for (let i = 0; i < n; i++) { const r = (i + .5) / n * 8; let e = 0; for (let k = 0; k < 256; k++) { const a = k / 256 * 2 * Math.PI, d = r * r + R * R - 2 * r * R * Math.cos(a) + h * h; e += h / d ** 1.5; } D[i * 4] = e / 256 * 48 / (4 * Math.PI); }
  return texture(gl, n, 1, 16, D, true);
}
export async function stage(canvas, kind) {
  const gl = open(canvas); if (!gl) return null;
  const Q = { skin: program(gl, S.SKIN_V, S.INK_F, 'skin'), arm: program(gl, S.ARM_V, S.INK_F, 'arm'), drop: program(gl, S.DROP_V, S.INK_F, 'drop'), floor: program(gl, S.FLOOR_V, S.FLOOR_F, 'floor'), body: program(gl, S.BODY_V, S.BODY_F, 'body'), dome: program(gl, S.DOME_V, S.DOME_F, 'dome'), blur: program(gl, S.FULL_V, S.BLUR_F, 'blur'), down: program(gl, S.FULL_V, S.DOWN_F, 'down'), up: program(gl, S.FULL_V, S.UP_F, 'up'), show: program(gl, S.FULL_V, S.SHOW_F, 'show') };
  const cores = shape('data/core.bin'), kinds = {}, none = gl.createVertexArray();
  const load = k => kinds[k] ||= Promise.all([shape(`data/${k}.bin`), picture(`data/${k}.png`)]).then(([m, im]) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
    const L = studio(m.O), k3 = f => new Float32Array(L.flatMap(f)); m.sdf = t; m.box = k === 'row' ? [-6, -3, 12, 6] : [-4, -4, 8, 8];
    m.light = { uLP: k3(l => [...l.p, l.on]), uLX: k3(l => [...l.ax[0], l.w / 2]), uLY: k3(l => [...l.ax[1], l.h / 2]), uLC: k3(l => l.c), uRoom: daylight(gl, L) }; return skin(m); });
  const skin = m => { m.mesh = mesh(gl, [[0, 3, m.pos, true], [1, 3, m.nor, true], [2, 3, m.ids, false, true]], m.tri); m.uSeed = texture(gl, m.seeds, 1, 32, m.seed); m.uDir = texture(gl, m.seeds, 1, 32, m.dir); m.tall = new Float32Array(m.seeds); m.uTall = texture(gl, m.seeds, 1, 1, m.tall); return m; };
  const s = speaker(), dm = dome(), bl = ball(), fl = floor(), body = mesh(gl, [[0, 3, s.P], [1, 3, s.N], [2, 2, s.M]], s.I), glass = mesh(gl, [[0, 3, dm.P]], dm.I), ground = mesh(gl, [[0, 4, fl.P]], fl.I);
  const MAX = 96, dropData = new Float32Array(MAX * 7), dropP = new Float32Array(MAX * 3), dropS = new Float32Array(MAX * 4), beads = mesh(gl, [[0, 3, bl.P], [1, 3, dropP, false, false, 1], [2, 4, dropS, false, false, 1]], bl.I);
  const R = 72, G = 22, ax = [], ai = []; for (let i = 0; i < R; i++) for (let k = 0; k <= G; k++) { ax.push((i / (R - 1)) ** 1 * (i === R - 1 ? 1 : 1), k / G * 2 * Math.PI); if (i && k < G) { const a = (i - 1) * (G + 1) + k, b = a + G + 1; ai.push(a, a + 1, b, b, a + 1, b + 1); } } const tube = mesh(gl, [[0, 2, new Float32Array(ax)]], new Uint32Array(ai));
  const uRing = ringlight(gl); const core = skin(await cores), first = await load(kind);
  for (const k in Q) ready(gl, Q[k]);
  let T = null, W = 0, H = 0, path = {};
  function size(w, h) { if (w === W && h === H) return; if (T) Object.values(T).flat().forEach(t => t.free()); W = w; H = h; const half = k => [Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))];
    T = { main: target(gl, w, h, { depth: true, samples: 4 }), wet: target(gl, ...half(1.5), { depth: true }), mir: target(gl, ...half(3), { depth: true }), mir2: target(gl, ...half(3)), glow: [2, 4, 8, 16, 32].map(k => target(gl, ...half(k))), glow2: [2, 4, 8, 16].map(k => target(gl, ...half(k))) }; }
  const pass = (t, q, u) => { t ? t.bind() : (gl.bindFramebuffer(gl.FRAMEBUFFER, null), gl.viewport(0, 0, W, H)); gl.bindVertexArray(none); use(gl, q, u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function arms(m, F) {                                              // paths of the arms for this word, sampled evenly
    if (m.arms) return m.arms; const O = m.O, top = 1.02 * OS, RT = [.20, .60, .98], D = new Float32Array(128 * 4 * 4), long = [], rad = [];
    const list = m.wide ? [[194, .25, .24, [m.L[0] + .10, -.66, .22]], [160, .15, .13, [m.L[0] - .30, .42, .22]], [-14, .24, .24, [m.U[0] - .48, -.36, .22]], [22, .18, .16, [m.U[0] - .48, .58, .22]]] : [[188, .25, .24, [m.L[0] + .30, .34, .22]], [152, .15, .13, [m.L[0] - .22, 1.50, .22]], [-88, .25, .24, [m.D[0] - .1, -.60, .20]], [-126, .18, .17, [m.U[0] + .52, -.60, .20]]];
    list.forEach(([deg, r0, r1, e], row) => { const a = deg * Math.PI / 180, d = [Math.cos(a), Math.sin(a), 0], at = (k, z) => V.add(V.add(O, d, RT[k] * OS), [0, 0, z]), q = at(2, top + .4), K0 = [at(0, top * .6), at(1, top + .4 * .62), q, V.add(V.mix(q, e, .5), [0, 0, .2]), e], K = [V.sub(V.mul(K0[0], 2), K0[1]), ...K0, V.sub(V.mul(K0[4], 2), K0[3])], P = [];
      for (let i = 1; i < K.length - 2; i++) for (let j = 0; j < 24; j++) { const t = j / 24, [A, B, C, E] = K.slice(i - 1, i + 3); P.push([0, 1, 2].map(k => .5 * (2 * B[k] + (C[k] - A[k]) * t + (2 * A[k] - 5 * B[k] + 4 * C[k] - E[k]) * t * t + (3 * B[k] - A[k] - 3 * C[k] + E[k]) * t ** 3))); } P.push(e);
      const l = [0]; for (let i = 1; i < P.length; i++) l.push(l[i - 1] + V.len(V.sub(P[i], P[i - 1]))); long.push(l.at(-1)); rad.push([r0, r1]);
      for (let i = 0, j = 0; i < 128; i++) { const x = i / 127 * l.at(-1); while (j < l.length - 2 && l[j + 1] < x) j++; D.set([...V.mix(P[j], P[j + 1], (x - l[j]) / (l[j + 1] - l[j])), 1], (row * 128 + i) * 4); } });
    return m.arms = { uPath: texture(gl, 128, 4, 32, D), long, rad, late: [0, .05, .02, .06] };
  }
  const put = (m, h) => { m.tall.set(h); gl.bindTexture(gl.TEXTURE_2D, m.uTall); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.seeds, 1, gl.RED, gl.FLOAT, m.tall); };
  const around = (cam, O, up) => { const b = [W, H, 0, 0]; for (let i = 0; i < 8; i++) { const x = O[0] + (i & 1 ? .88 : -.88) * OS, y = O[1] + (i & 2 ? .88 : -.88) * OS, z = (.44 + up + (i & 4 ? 1.07 : 0)) * OS, w = cam[3] * x + cam[7] * y + cam[11] * z + cam[15], u = ((cam[0] * x + cam[4] * y + cam[8] * z + cam[12]) / w * .5 + .5) * W, v = ((cam[1] * x + cam[5] * y + cam[9] * z + cam[13]) / w * .5 + .5) * H; b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v); } return [Math.max(0, Math.floor(b[0]) - 2), Math.max(0, Math.floor(b[1]) - 2), Math.min(W, Math.ceil(b[2]) + 2), Math.min(H, Math.ceil(b[3]) + 2)]; };
  function draw(F) {                                                 // F: everything about this moment
    const m = F.word; m.wide = m.box[2] > 10; const O = m.O; put(m, F.tall); put(core, F.coreTall);
    const room = { uEye: F.eye, uO: O, uBase: F.base, uWave: F.wave, uWaveR: F.waveR, uGlow: F.glow, uInner: V.mul(F.glow.map(x => x ** 1.6), F.innerE), uGlowE: F.glowE, uAura: F.aura, uUp: F.up, uAmb: .28, uPx: F.px, uLift: F.lift.slice(0, 3), uRing, ...m.light };
    const grp = new Float32Array([0, 0, 0, 0, 0, F.lift[0], ...F.ball, 0, 0, F.lift[3] || 0]), cz = F.lift[1];
    const inkset = (cam, eye) => ({ ...room, uEye: eye, uCam: cam });
    const wet = (cam, eye, all) => {                                 // the ball of liquid and its arms
      use(gl, Q.skin, inkset(cam, eye), { uAt: [O[0], O[1], O[2] + cz * OS], uR: core.R, uFlat: 0, uBig: F.big, uO2: [0, 0, .93 * OS], uIn: 1, uSeed: core.uSeed, uDir: core.uDir, uTall: core.uTall }); core.mesh.draw();
      const A = arms(m); let on = false; if (all) for (let i = 0; i < 4; i++) { const u = F.arm(A.late[i]); if (u < .02) continue; if (!on) { use(gl, Q.arm, inkset(cam, eye), { uPath: A.uPath, uTime: F.t, uBeat: F.beat, uIn: 0, uFat: F.fat, uAt: [0, 0, 0] }); on = true; } use(gl, Q.arm, { uRow: i, uGrow: u, uLong: A.long[i], uRad: A.rad[i] }); tube.draw(); } };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    // the floor is polished: draw the speaker upside down first, small, then blur it
    if (F.shine > .01) { const flip = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1]), cam = mul(F.cam, flip), eye = [F.eye[0], F.eye[1], -F.eye[2]];
      T.mir.bind(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); use(gl, Q.body, room, { uCam: cam, uEye: eye, uGrp: grp, uUpper: 0 }); body.draw(); wet(cam, eye, false); gl.disable(gl.DEPTH_TEST);
      const a = 1 / T.mir.w, b = 1 / T.mir.h; for (const k of [1, 2.2]) { pass(T.mir2, Q.blur, { uTex: T.mir.tex, uStep: [a * k, 0] }); gl.bindFramebuffer(gl.FRAMEBUFFER, T.mir.fb); pass(T.mir, Q.blur, { uTex: T.mir2.tex, uStep: [0, b * k * 1.8] }); } gl.enable(gl.DEPTH_TEST); }
    else { T.mir.bind(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    T.wet.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); wet(F.cam, F.eye, true);
    T.main.bind(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(gl, Q.body, room, { uCam: F.cam, uGrp: grp, uUpper: 0 }); body.draw(); wet(F.cam, F.eye, true);
    use(gl, Q.skin, inkset(F.cam, F.eye), { uR: m.R, uFlat: 1, uFront: F.front, uO2: O, uEcho: F.echo, uIn: 0, uSeed: m.uSeed, uDir: m.uDir, uTall: m.uTall }); m.mesh.draw();
    if (F.drops) { gl.bindBuffer(gl.ARRAY_BUFFER, beads.buf[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F.dropP); gl.bindBuffer(gl.ARRAY_BUFFER, beads.buf[2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F.dropS); use(gl, Q.drop, inkset(F.cam, F.eye), { uIn: 0 }); beads.draw(F.drops); }
    use(gl, Q.floor, room, { uCam: F.cam, uFront: F.front, uSdf: m.sdf, uBox: m.box, uMirror: T.mir.tex, uRes: [W, H] }); ground.draw();
    T.main.settle(); T.main.bind();
    use(gl, Q.dome, room, { uCam: F.cam, uScene: T.main.tex, uLiquid: T.wet.tex, uCoreZ: .93 + cz, uTwice: F.fine ?? 1 }); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CCW); glass.draw(); gl.disable(gl.CULL_FACE);
    T.main.settle(around(F.cam, O, F.lift[2])); gl.disable(gl.DEPTH_TEST);
    let src = T.main.tex, w = W, h = H; T.glow.forEach((t, i) => { pass(t, Q.down, { uTex: src, uStep: [.5 / w, .5 / h], uCut: i ? 0 : 1.1 }); src = t.tex; w = t.w; h = t.h; });
    for (let i = 3; i >= 0; i--) { pass(T.glow2[i], Q.up, { uTex: src, uAdd: T.glow[i].tex, uStep: [.75 / w, .75 / h], uMix: .85 }); src = T.glow2[i].tex; w = T.glow2[i].w; h = T.glow2[i].h; }
    pass(null, Q.show, { uTex: T.main.tex, uBloom: src, uSoft: F.soft ?? .035, uSeedT: F.t * 61 % 97 });
  }
  return { gl, size, draw, load, first, core, MAX };
}
