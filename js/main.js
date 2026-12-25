// MURK: the volume, the colours, the scroll and the camera of the live room
import { stage } from './scene.js';
import { frame, camera, project, monotone, clamp, sm, COLOURS, PI, SWEEP } from './liquid.js';
import { OS } from './shade.js';
import { V } from './gl.js';
import { Sound } from './sound.js';
const $ = s => document.querySelector(s), body = document.body, canvas = $('#room'), ball = $('#ball'), num = $('.vol b'), hero = $('#top'), q = new URLSearchParams(location.search), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (a, b, k) => a + (b - a) * k, ease = (r, dt) => 1 - Math.exp(-r * dt), tall = () => innerWidth < innerHeight, small = () => tall() || innerHeight < 540;
// quiet camera by volume: height angle, side angle, width needed, height needed, lens, how far it looks at the whole word
const QUIET = { grid: [[0, 7, 17, 3.45, 3.7, 50, 0], [.28, 9, 12, 3.35, 3.7, 50, 0], [.66, 38, 6, 4.3, 5, 54, .5], [1, 81, 1, 5.3, 6, 60, 1]], row: [[0, 8, 20, 3.45, 3.75, 50, 0], [.28, 10, 14, 3.35, 3.6, 50, 0], [.66, 38, 7, 7.4, 4.4, 54, .55], [1, 80, 1, 9.7, 5.2, 60, 1]] };
const LOUD = { grid: [5.35, 6], row: [9.9, 5.2] };
try {
  const sound = new Sound(), S = await stage(canvas, tall() ? 'grid' : 'row'); if (!S) throw new Error('no WebGL2');
  let word = S.first, W = 0, H = 0, dpr = 1, own = devicePixelRatio || 1, top = +q.get('dpr') || clamp(own * 1.4, 1.4, 2), quality = q.get('dpr') ? 1 : Math.min(1, clamp(own, 1, innerWidth < 600 ? 2 : 1.6) / top), fine = q.has('film') ? 1 : 0;
  const s = { t: 0, vol: .1, want: .1, eff: .1, out: false, outT: 0, front: -.6, dropT: 0, dropB: 1, up: 0, glow: [...COLOURS[0].glow], look: 0, waveT: 9, base: COLOURS[0].night, wave: COLOURS[0].night, waveR: 90, shrink: false, col: 0, picked: false, beat: 0, echo: new Float32Array(64), camV: .1, camS: 0, loud: 0, az: 0, el: 0, azT: 0, elT: 0, part: [0, 0, 0, 0], lap: 0, magnet: [0, 0, 0, 0], lean: [0, 0, 1, 0], W: 1, H: 1 };
  const ptr = { x: .5, y: .5, in: false, t: -9 }, hold = { ball: false, look: false }; let focus = -1, scroll = 0, F = {}, last = 0, view = null, loading = false;
  const set = (c, k, v) => c.style.setProperty(k, v);
  // ------------------------------------------------------------ colours
  const css = c => 'rgb(' + c.map(x => Math.round(255 * clamp(x) ** (1 / 2.2))).join(' ') + ')';
  const dots = COLOURS.map((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--k', c.dot); b.setAttribute('aria-label', c.name); b.onclick = () => { s.picked = true; colour(i); sound.start(); }; $('.dots').append(b); return b; });
  function colour(i, quiet) {
    if (i === s.col && !quiet) return; s.col = i; const c = COLOURS[i]; dots.forEach((d, k) => d.setAttribute('aria-pressed', k === i)); set(document.documentElement, '--glow', css(c.glow)); if (quiet) return;
    s.base = s.wave; s.wave = s.out ? c.wave : c.night; s.waveT = 0; s.shrink = false; if (s.out) sound.say('splash', .22);
  } colour(0, true); dots[0].setAttribute('aria-pressed', true);
  const flood = t => 16 * sm(-.05, .55, t) ** 1.25 + 60 * sm(.3, .85, t) ** 1.5, ebb = t => 16 * (1 - sm(.02, .55, t)) ** 1.5 + 60 * (1 - sm(-.02, .3, t)) ** 2;
  function burst() { s.out = true; used(); s.outT = 0; s.front = Math.max(s.front, -.35); s.dropT = 0; s.dropB = 0; s.base = COLOURS[s.col].night; s.wave = COLOURS[s.col].wave; s.waveT = s.shrink && s.waveT < .5 ? .25 : 0; s.shrink = false; sound.say('splash', .55); navigator.vibrate?.(30); }
  function drain() { s.out = false; s.front = Math.min(s.front, word.far + 3.2); s.base = COLOURS[s.col].night; s.waveT = 0; s.shrink = true; sound.say('suck', .5); }
  // ------------------------------------------------------------ hands
  const rim = v => { const a = PI * (1 + SWEEP * v); return V.add(word.O, [1.075 * Math.cos(a) * OS, 1.075 * Math.sin(a) * OS, .27 * OS]); };
  function turnTo(x) { if (!view) return; let a = 0, b = 1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; project(view.cam, rim(m))[0] * innerWidth < x ? a = m : b = m; } s.want = a < .012 ? 0 : b > .985 ? 1 : (a + b) / 2; }
  const used = () => { body.classList.remove('fresh'); };
  let off = 0, px = 0;
  ball.onpointerdown = e => { ball.setPointerCapture(e.pointerId); hold.ball = true; px = e.clientX; off = view ? project(view.cam, rim(s.vol))[0] * innerWidth - px : 0; body.classList.add('turning'); sound.start(); used(); e.preventDefault(); ball.focus({ preventScroll: true }); };
  ball.onpointermove = e => { if (hold.ball) px = e.clientX; }; ball.onpointerup = ball.onpointercancel = () => { hold.ball = false; body.classList.remove('turning'); };
  ball.onkeydown = e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3, Home: -11, End: 11 }[e.key]; if (!k) return; e.preventDefault(); sound.start(); used(); s.want = clamp((Math.round(s.want * 11) + k) / 11); };
  addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth; ptr.y = e.clientY / innerHeight; ptr.t = s.t; ptr.in = e.pointerType === 'mouse' || hold.look; if (hold.look) { s.azT = clamp(hold.a - (e.clientX - hold.x) / innerWidth * 150, -70, 70); s.elT = clamp(hold.e + (e.clientY - hold.y) / innerHeight * 90, -50, 50); } }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { ptr.in = false; });
  canvas.onpointerdown = e => { sound.start(); if (e.button) return; Object.assign(hold, { look: true, x: e.clientX, y: e.clientY, a: s.azT, e: s.elT }); if (e.pointerType === 'mouse') body.classList.add('looking'); };
  const drop = () => { hold.look = false; body.classList.remove('looking'); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  const mute = $('#mute'); mute.onclick = () => { const on = !sound.on; sound.start(); sound.mute(on); mute.textContent = on ? 'Sound on' : 'Sound off'; mute.setAttribute('aria-pressed', !on); };
  const pick = $('.song input'), label = $('.song span'); $('.song').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.click(); } };
  pick.onchange = async () => { const f = pick.files[0]; if (!f) return; try { label.textContent = 'Loading'; label.textContent = await sound.song(f); used(); s.want = 1; } catch { label.textContent = 'That file will not play'; setTimeout(() => label.textContent = 'Play your song', 2600); } };
  document.querySelectorAll('[data-part]').forEach(b => { const i = +b.dataset.part, on = v => { focus = v ? i : focus === i ? -1 : focus; if (v) document.querySelectorAll('li').forEach((l, k) => l.classList.toggle('on', k === i)); else if (!small()) b.parentNode.classList.remove('on'); }; b.onpointerenter = e => e.pointerType === 'mouse' && on(1); b.onpointerleave = e => e.pointerType === 'mouse' && on(0); b.onfocus = () => b.matches(':focus-visible') && on(1); b.onblur = () => on(0); b.onclick = () => { on(1); clearTimeout(b.t); if (!small()) b.t = setTimeout(() => b.matches(':hover') || on(0), 2600); sound.start(); }; });
  // ------------------------------------------------------------ size
  function size() { const w = innerWidth, h = canvas.clientHeight; s.W = w; s.H = h; dpr = top * quality; W = Math.max(2, Math.round(w * dpr)); H = Math.max(2, Math.round(h * dpr)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; S.size(W, H); }
    s.gap = clamp(($('h2').getBoundingClientRect().top + scrollY - (document.documentElement.scrollHeight - innerHeight)) / innerHeight, .3, .7);       // on a phone: the room left above the headline
    const k = tall() ? 'grid' : 'row'; if ((word.wide ? 'row' : 'grid') !== k && !loading) { loading = true; S.load(k).then(m => { word = m; far(m); loading = false; }); } }
  const far = m => { m.wide = m.box[2] > 10; m.far = 0; for (let i = 0; i < m.seeds; i++) m.far = Math.max(m.far, Math.hypot(m.seed[i * 4] - m.O[0], m.seed[i * 4 + 1] - m.O[1]) - 1.019); }; far(word); size(); addEventListener('resize', size);
  // ------------------------------------------------------------ every frame
  function step(dt) {
    s.t += dt; const room = innerHeight * 1.4, open0 = sm(.3, .95, scroll); scroll += (clamp(scrollY / room, 0, 1.2) - scroll) * ease(14, dt); const down = clamp(scroll), kind = word.wide ? 'row' : 'grid';
    if (hold.ball) { turnTo(px + off); off *= Math.exp(-3 * dt); }
    s.vol += (s.want - s.vol) * ease(16, dt); if (Math.abs(s.want - s.vol) < 1e-4) s.vol = s.want; s.eff = s.vol * (1 - .55 * sm(.06, .34, down));
    if (!s.out && s.eff > .935) burst(); else if (s.out && s.eff < .82) drain();
    const h = sound.hear(s.t, dt, s.eff, s.echo); s.beat = h.beat;
    if (s.out) { s.outT += dt; s.front = Math.min(18, s.front + 5.2 * dt); s.dropT += dt; if (!s.picked && !still && s.outT > 3.6) { const bar = Math.floor(h.t / 4); if (s.bar !== undefined && bar !== s.bar) colour((s.col + 1) % 3); s.bar = bar; } else s.bar = Math.floor(h.t / 4); }
    else { s.front = Math.max(-.6, s.front - 15 * dt); s.dropB = Math.min(1, s.dropB + dt / .42 * (.35 + s.dropB)); }
    s.up += ((s.out ? 1 : .16 * open0) - s.up) * ease(s.out ? 13 : 6.5, dt); s.waveT += dt; s.waveR = s.shrink ? ebb(s.waveT) : flood(s.waveT); const C = COLOURS[s.col]; for (let i = 0; i < 3; i++) s.glow[i] += (C.glow[i] - s.glow[i]) * ease(12, dt);
    // camera: the volume lifts it, then it circles slowly over the word, then the scroll takes it to the speaker's side
    s.camV += (s.vol - s.camV) * ease(5.5, dt); s.loud += ((s.out && s.outT > .9 ? 1 : 0) - s.loud) * ease(s.out ? 1.5 : 5, dt); if (s.loud > .01 && !still) s.look += dt * s.loud; else if (!s.out) s.look = 0;
    const [el0, az0, w0, h0, lens0, m0] = monotone(QUIET[kind].map(k => k), clamp(s.camV, 0, .9999), 1.6), a = s.look / 15 * 2 * PI, c = { el: mix(el0, 61 + 21 * Math.cos(a), s.loud), az: mix(az0, -17 * Math.sin(a), s.loud), w: mix(w0, LOUD[kind][0], s.loud), h: mix(h0, LOUD[kind][1], s.loud), lens: mix(lens0, 58, s.loud), m: mix(m0, .92, s.loud), up: .92 };
    if (!hold.look) { const r = ease(1.1, dt); s.azT -= s.azT * r; s.elT -= s.elT * r; } const mx = ptr.in && !hold.ball ? (ptr.x - .5) * -9 : 0, my = ptr.in && !hold.ball ? (ptr.y - .5) * 5 : 0; s.az += (s.azT + mx - s.az) * ease(5, dt); s.el += (s.elT + my - s.el) * ease(5, dt);
    const g = sm(.02, .92, down), wide = word.wide, open = sm(.30, .95, down), as = innerWidth / innerHeight; c.el = mix(c.el, wide ? 13 : 12, g); c.az = mix(c.az, wide ? -30 + 5 * Math.sin(s.t * .35) : -22 + 5 * Math.sin(s.t * .35), g); c.w = mix(c.w, 3.9, g); c.h = mix(c.h, wide ? 6.2 : 4.16 / (s.gap - .10), g); c.lens = mix(c.lens, 60, g); c.m = mix(c.m, 0, g); c.up = mix(c.up, 1.95, g);
    const O = word.O, look = V.mix(V.add(O, [0, 0, c.up]), [0, 0, .3], c.m); s.cam = { el: clamp(c.el + s.el, 2.5, 88), az: c.az + s.az, wide: Math.max(c.w, c.h * as), lens: c.lens, look, shift: wide ? [.44 * g, 0] : [0, (1.01 - s.gap) * g] };
    for (let i = 0; i < 4; i++) s.part[i] += ((focus === i ? 1 : 0) - s.part[i]) * ease(7, dt); const f = s.part;
    s.lift = [.42 * open + .10 * f[2], .92 * open + .06 * f[1] - .05 * f[0], 1.42 * open + .30 * f[0], .02 * open]; s.lap = f[3] > .02 ? s.lap + dt * .55 * f[3] : 0; s.ballUp = f[3] * .10;
    // the pointer is a magnet too: the liquid leans to it
    view = camera(s.cam, s.W, s.H); const n = [(ptr.x * 2 - 1) - (s.cam.shift[0]), (1 - ptr.y * 2 * innerHeight / s.H) - s.cam.shift[1]], k = 18 / s.cam.lens, d = V.unit(V.add(V.add(V.mul(view.x, n[0] * k), view.y, n[1] * k / (s.W / s.H)), view.z, -1)), near = ptr.in && !hold.ball && !hold.look && s.t - ptr.t < 2.5; if (d[2] < -.05) { const l = (view.eye[2] - .5) / -d[2]; s.magnet[0] = view.eye[0] + d[0] * l; s.magnet[1] = view.eye[1] + d[1] * l; } s.magnet[3] += ((near && s.out ? 1 : 0) - s.magnet[3]) * ease(6, dt);
    const K = V.add(O, [0, 0, (.93 + s.lift[1]) * OS]), l = V.dot(V.sub(K, view.eye), d), to = V.sub(V.add(view.eye, d, l - .35), K), r = V.len(to); const u = V.unit(to), pull = near && !s.out ? clamp(1.7 - r * .8) : 0; for (let i = 0; i < 3; i++) s.lean[i] += (u[i] - s.lean[i]) * ease(9, dt); s.lean[3] += (Math.max(pull, f[1] * .5) - s.lean[3]) * ease(6, dt);
    body.classList.toggle('look', down < .5); body.classList.toggle('loud', s.out && s.outT > .6); body.classList.toggle('away', down > .16); const see = 1 - sm(.10, .34, down); if (see !== s.see) { s.see = see; hero.style.opacity = see.toFixed(3); hero.style.visibility = see ? '' : 'hidden'; }
  }
  // no drop may sit on the words: near any text it shrinks away
  let words = []; const measure = () => { words = [...document.querySelectorAll('.say, .vol, .mark, nav > *')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => [r.left, r.top, r.right, r.bottom]); }; measure(); addEventListener('resize', measure); document.fonts?.ready.then(measure);
  function clear(F) { if (s.see === 0) return; for (let n = 0; n < F.drops; n++) { const w = [F.dropP[n * 3], F.dropP[n * 3 + 1], F.dropP[n * 3 + 2]], p = project(F.cam, w), x = p[0] * innerWidth, y = p[1] * s.H, size = Math.max(F.dropS[n * 4], F.dropS[n * 4 + 1]); if (size <= 0) continue; const e = project(F.cam, V.add(w, view.x, size)), r = Math.hypot((e[0] - p[0]) * innerWidth, (e[1] - p[1]) * s.H); let g = 1; for (const [a, b, c, d] of words) { const up = b < innerHeight * .2 ? 0 : scrollY, q = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - up - y, 0, y - d + up)); g = Math.min(g, sm(3, 14 + r, q - r * .55)); } if (g < 1) for (let i = 0; i < 3; i++) F.dropS[n * 4 + i] *= Math.max(g, 1e-3); } }
  const V0 = { n: -1, ink: '' };
  function show() {
    const st = { ...s, vol: s.eff, pw: W, base: s.base, wave: s.wave, beat: s.beat * (still ? .4 : 1) }; F = frame(st, word, S.core, F); if (s.lap) { const a = PI * (1 + SWEEP * s.eff) + s.lap * 2 * PI; F.ball = [1.075 * Math.cos(a), 1.075 * Math.sin(a), .27 + s.ballUp]; } if (s.part[2] > .01) { F.glowE *= 1 + .8 * s.part[2]; F.innerE *= 1 + .5 * s.part[2]; F.aura *= 1 + .5 * s.part[2]; } clear(F); F.fine = fine; S.draw(F);
    const p = project(F.cam, rim(s.eff)); ball.style.transform = `translate(${(p[0] * innerWidth).toFixed(1)}px,${(p[1] * s.H).toFixed(1)}px)`;
    const n = Math.round(s.vol * 11); if (n !== V0.n) { V0.n = n; num.textContent = n; ball.setAttribute('aria-valuenow', n); } num.style.transform = `scale(${(1 + .07 * s.beat * s.eff * s.eff).toFixed(3)})`;
const ink = !s.out ? '#f3f0ff' : s.waveT > .24 || s.outT > 6 && s.waveT > 9 ? COLOURS[s.col].ink : V0.ink || '#f3f0ff'; if (ink !== V0.ink) { V0.ink = ink; set(document.documentElement, '--ink', ink); }
  }
  // sharpness follows the speed of the computer: down when it is really slow, back up when it copes again, and never up again after a raise that was too much. Pauses do not count.
  // The canvas is resized just before the next picture is drawn: resizing wipes it, so doing it after drawing would show one black picture.
  let times = [], warm = 0, good = 0, cap = 1, tries = 0, fresh = false; const least = () => Math.min(1, .8 * Math.min(1, devicePixelRatio || 1) / top), step_ = v => { quality = clamp(v, least(), 1); fresh = true; times = []; warm = 0; };
  function tune(raw) {
    if (q.get('dpr') || raw > .11) { times = []; warm = 0; return; } if (++warm < 30) return; times.push(raw); if (times.length < 60) return;
    const a = times.sort((x, y) => x - y)[30]; times = []; if (a > 1 / 48 && quality > least()) { if (tries) cap = 0; good = 0; step_(quality * clamp(Math.sqrt(1 / 60 / a), .75, .92)); }
    else if (a < 1 / 55 && quality < cap && ++good >= 4) { good = 0; tries++; step_(Math.min(cap, quality * 1.12)); } }
  function tick(now) { const raw = (now - last) / 1000 || .016, dt = Math.min(.05, Math.max(.001, raw)); last = now; if (document.hidden) return requestAnimationFrame(tick); if (fresh) { fresh = false; size(); } step(dt); show();
    tune(raw);
    requestAnimationFrame(tick); }
  window.murk = { s, S, sound, hold, step, show, get word() { return word; }, get F() { return F; }, get dpr() { return dpr; }, colour, size };
  step(.016); show(); body.classList.add('ready', 'fresh'); requestAnimationFrame(t => { last = t; tick(t); });
} catch (e) { console.error(e); document.documentElement.style.setProperty('--ink', '#0b0a0a'); num.textContent = 11; ball.remove(); body.insertAdjacentHTML('beforeend', '<p class="none"></p>'); }
