// the speaker, turned on a lathe from the same profiles as the film's model. mat: 0 black 1 blades 2 mirror 3 well 4 light 5 inner light 6 copper; group: 0 base 1 well 2 ball 3 magnet
const { sin, cos, PI, hypot, abs } = Math, lin = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const arc = (x, z, r, a, b, n = 10) => lin(a, b, n + 1).map(t => [x + r * cos(t * PI / 180), z + r * sin(t * PI / 180)]);
export function speaker(seg = 144) {
  const P = [], N = [], M = [], I = [];
  const lathe = (prof, mat, grp, flat = 35, closed = false, s = seg) => {
    const L = prof.length, E = closed ? L : L - 1, seen = [];
    for (let i = 0; i < E; i++) { const a = prof[i], b = prof[(i + 1) % L], x = b[0] - a[0], z = b[1] - a[1], l = hypot(x, z) || 1; seen.push([z / l, -x / l]); }
    const lim = cos(flat * PI / 180), blend = (a, b) => { if (!a || !b || a[0] * b[0] + a[1] * b[1] < lim) return null; const l = hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    for (let i = 0; i < E; i++) {
      const at = P.length / 3, n = seen[i], prev = seen[closed ? (i + E - 1) % E : i - 1], next = seen[closed ? (i + 1) % E : i + 1];
      for (const [p, m] of [[prof[i], blend(prev, n) || n], [prof[(i + 1) % L], blend(n, next) || n]]) for (let k = 0; k <= s; k++) { const a = 2 * PI * k / s, c = cos(a), q = sin(a); P.push(p[0] * c, p[0] * q, p[1]); N.push(m[0] * c, m[0] * q, m[1]); M.push(mat, grp); }
      for (let k = 0; k < s; k++) { const a = at + k, b = a + s + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  };
  const ring = (R, r, mat, z, grp, n = 14) => lathe(lin(0, 360, n + 1).slice(0, n).map(t => [R + r * cos(t * PI / 180), z + r * sin(t * PI / 180)]), mat, grp, 60, true);
  lathe([[0, .10], [.80, .10], [.89, .125], [.925, .17]], 0, 0); lathe([[.905, .14], [.905, .40]], 5, 0);
  for (let i = 0; i < 132; i++) {                                    // slanted blades, like a turbine
    const a = 2 * PI * i / 132, c = cos(a), s = sin(a), t = 38 * PI / 180, ct = cos(t), st = sin(t), h = [.0375, .00425, .15];
    for (let f = 0; f < 6; f++) { const ax = f >> 1, sg = f & 1 ? 1 : -1, u = (ax + 1) % 3, w = (ax + 2) % 3, at = P.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = sg * h[ax]; p[u] = x * h[u]; p[w] = y * h[w]; n[ax] = sg;
        for (const [v, out, o] of [[p, P, 1], [n, N, 0]]) { const y1 = v[1] * ct - v[2] * st, z1 = v[1] * st + v[2] * ct, x1 = v[0] + o * .955; out.push(x1 * c - y1 * s, x1 * s + y1 * c, z1 + o * .262); } M.push(1, 0); }
      I.push(at, at + 1, at + 2, at, at + 2, at + 3); }
  }
  lathe([[.86, .112], [.955, .112], ...arc(.975, .128, .016, -90, 90, 8), [.90, .144]], 2, 0); ring(.935, .0085, 4, .392, 0);
  lathe([[.80, .395], ...arc(.972, .428, .033, -90, 70, 12), [.90, .476], [.862, .480], [.80, .480]], 2, 0);
  const st = [[.80, .474]]; for (let k = 0; k < 6; k++) { const r = .80 - .095 * k, z = .440 - .040 * k; st.push([r, z], [r - .085, z]); ring(r - .004, .0052, 4, z + .006, 1, 8); }
  lathe([...st, [.21, .235]], 3, 1, 20); lathe([[.225, .235], ...lin(1, 0, 14).map(t => [.22 * t, .19 + .045 * t * t])], 2, 1); ring(.222, .010, 4, .242, 1, 10); lathe([[.80, .474], [.806, .474], [.806, .435], [.72, .395], [.24, .19], [0, .18]], 0, 1);
  lathe([[0, .36], [.30, .36], ...arc(.30, .335, .025, 90, 0, 5), [.325, .16], [.30, .12]], 2, 3); for (let i = 0; i < 7; i++) ring(.345, .012, 6, .165 + i * .024, 3, 8); lathe([[.36, .15], [.62, .15], [.62, .18], [.36, .18]], 1, 3);      // the magnet and its coil, only seen when it opens
  lathe(lin(0, PI, 26).map(t => [.088 * sin(t), -.088 * cos(t)]), 7, 2, 60, false, 48);
  return { P: new Float32Array(P), N: new Float32Array(N), M: new Float32Array(M), I: new Uint32Array(I) };
}
export function dome(seg = 120, n = 56) {                            // the outside of the glass; the inside is worked out ray by ray
  const P = [], I = [], sg = x => abs(x) ** .8;
  for (let i = 0; i < n; i++) { const t = i / (n - 1) * PI / 2; for (let k = 0; k <= seg; k++) { const a = 2 * PI * k / seg; P.push(.85 * sg(sin(t)) * cos(a), .85 * sg(sin(t)) * sin(a), .474 + sg(cos(t))); } }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  return { P: new Float32Array(P), I: new Uint32Array(I) };
}
export function ball(n = 12, m = 18) { const P = [], I = []; for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) { const t = i / n * PI, a = k / m * 2 * PI; P.push(sin(t) * cos(a), sin(t) * sin(a), cos(t)); } for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + m + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } return { P: new Float32Array(P), I: new Uint32Array(I) }; }
export function floor() {                                            // x, y, z and how far along: flat, then it curves up behind
  const prof = [[-40, 0, -40], [-6, 0, -6], [9, 0, 9], ...lin(0, PI / 2, 24).slice(1).map(a => [9 + 9 * sin(a), 9 - 9 * cos(a), 9 + 9 * a]), [18, 60, 23.14 + 51]], P = [], I = [];
  prof.forEach(([y, z, s], i) => { for (const x of [-70, 70]) P.push(x, y, z, s); if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a, a - 1, a + 1); } });
  return { P: new Float32Array(P), I: new Uint32Array(I) };
}
