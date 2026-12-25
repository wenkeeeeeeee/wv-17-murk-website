// the music: heard through the glass when the volume is low, wide open when it is high. Tells the liquid where the beat is.
import { clamp, sm } from './liquid.js';
const get = async u => (await fetch(u)).arrayBuffer();
export class Sound {
  constructor() { this.on = true; this.own = null; this.hits = [[0, 1], [.5, 1], [1, 1], [1.5, 1]]; this.loop = 2; this.hist = new Float32Array(256); this.at = 0; this.files = Promise.all(['track', 'splash', 'suck'].map(n => get(`sound/${n}.m4a`))).catch(() => null); fetch('sound/hits.json').then(r => r.json()).then(j => { this.hits = j.hits; this.loop = j.loop; }).catch(() => {}); }
  async start() {                                                    // browsers only allow this after a touch or a click
    if (this.ctx) { this.ctx.state === 'suspended' && this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(); c.resume();
    this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.Q.value = .8; this.low.frequency.value = 200; this.gain = c.createGain(); this.gain.gain.value = 0; this.master = c.createGain(); this.master.gain.value = this.on ? 1 : 0; const ear = (type, f) => { const b = c.createBiquadFilter(), a = c.createAnalyser(); b.type = type; b.frequency.value = f; b.Q.value = -3; a.fftSize = 1024; b.connect(a); return { b, a, d: new Float32Array(1024), top: .001, was: [0, 0, 0, 0, 0], since: 9 }; }; this.drums = ear('lowpass', 130); this.snap = ear('highpass', 2200);
    this.low.connect(this.gain).connect(this.master).connect(c.destination);
    const f = await this.files; if (!f) return; const [track, splash, suck] = await Promise.all(f.map(b => c.decodeAudioData(b))); this.wet = { splash, suck }; if (!this.own) this.play(track, this.loop);
  }
  play(buffer, loop) { this.src?.stop(); const s = this.src = this.ctx.createBufferSource(); s.buffer = buffer; s.loop = true; if (loop) { s.loopStart = 1; s.loopEnd = 1 + loop; } s.connect(this.low); s.connect(this.drums.b); s.connect(this.snap.b); this.began = this.ctx.currentTime + .02; s.start(this.began, 0); }
  async song(file) { await this.start(); const b = await this.ctx.decodeAudioData(await file.arrayBuffer()); this.own = file.name.replace(/\.[a-z0-9]+$/i, ''); this.env = 0; this.drums.top = this.snap.top = .001; this.play(b); return this.own; }      // stays on this computer
  say(n, g = .5) { if (!this.wet || this.ctx.state !== 'running') return; const s = this.ctx.createBufferSource(), v = this.ctx.createGain(); s.buffer = this.wet[n]; v.gain.value = g; s.connect(v).connect(this.master); s.start(); }
  mute(on) { this.on = on; if (this.ctx) this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, .03); }
  // where we are in the music, whether it can be heard or not
  clock(now) { return this.src && this.ctx.state === 'running' ? Math.max(0, this.ctx.currentTime - this.began - (this.ctx.outputLatency || this.ctx.baseLatency || 0)) : now; }
  drum(t) { const p = ((t % this.loop) + this.loop) % this.loop; let v = 0; for (const [a, g] of this.hits) { let d = p - a; if (d < 0) d += this.loop; if (d < .6) v = Math.max(v, g * Math.exp(-d * 7.5) * sm(0, .03, d)); } return v; }
  // beat now and, for each of 64 places further from the speaker, the beat that has only just reached them
  hear(now, dt, vol, echo) {
    const t = this.clock(now); if (this.ctx && this.gain) { const c = this.ctx.currentTime, open = sm(-.15, .82, vol); this.low.frequency.setTargetAtTime(420 * Math.pow(45, open), c, .03); this.gain.gain.setTargetAtTime(vol < .02 ? 0 : (.16 + .84 * vol ** 1.4) * .8, c, .03); }
    if (!this.own) { for (let i = 0; i < 64; i++) echo[i] = this.drum(t - i / 60); return { t, beat: this.drum(t) }; }
    // someone's own song: a kick is a quick rise in the lows, a snare or a clap a quick rise in the highs. Held bass notes do not count.
    const rise = (e, n, least) => { e.a.getFloatTimeDomainData(e.d); let s = 0; for (let i = 1024 - n; i < 1024; i++) s += e.d[i] ** 2; const v = Math.sqrt(s / n); e.top = Math.max(v, e.top * Math.exp(-dt * .22), least); const x = v / e.top, r = x - Math.min(...e.was); e.since += dt; return [r, x]; };
    const [a, x] = rise(this.drums, 800, .01), [b, y] = rise(this.snap, 500, .004); let hit = 0; if (a > .33 && this.drums.since > .17) { hit = Math.min(1, .62 + .6 * a); this.drums.since = 0; } else if (b > .42 && this.snap.since > .2 && this.drums.since > .1) { hit = .3 + .32 * b; this.snap.since = 0; }
    this.env = Math.max(hit, (this.env || 0) * Math.exp(-dt * 7.5)); this.clocked = (this.clocked || 0) + dt; while (this.clocked > 1 / 60) { this.clocked -= 1 / 60; this.drums.was.shift(); this.drums.was.push(x); this.snap.was.shift(); this.snap.was.push(y); }
    this.gone = (this.gone || 0) + dt; while (this.gone > 1 / 60) { this.gone -= 1 / 60; this.at = (this.at + 1) & 255; this.hist[this.at] = this.env; } for (let i = 0; i < 64; i++) echo[i] = this.hist[(this.at - i) & 255]; return { t, beat: this.env };
  }
}
