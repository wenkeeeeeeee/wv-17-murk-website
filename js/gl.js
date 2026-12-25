// a thin layer over WebGL2: programs, textures, targets and the little maths the room needs
export function open(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  gl.wide = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  return gl;
}
export function program(gl, vs, fs, name) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + src); gl.compileShader(s); return s; };
  const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  return { p, a, b, name, u: null };
}
export function ready(gl, q) {                                       // checked late, so the graphics card can compile them all at once
  if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(q.name + ': ' + (gl.getShaderInfoLog(q.a) || '') + (gl.getShaderInfoLog(q.b) || '') + (gl.getProgramInfoLog(q.p) || ''));
  q.u = {}; let unit = 0;
  for (let i = 0; i < gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i++) {
    const n = gl.getActiveUniform(q.p, i), k = n.name.replace('[0]', ''), at = gl.getUniformLocation(q.p, n.name), T = n.type;
    q.u[k] = T === gl.SAMPLER_2D ? (un => t => { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at, un); })(unit++)
      : T === gl.FLOAT ? v => typeof v === 'number' ? gl.uniform1f(at, v) : gl.uniform1fv(at, v)
      : T === gl.INT || T === gl.BOOL ? v => gl.uniform1i(at, v) : T === gl.FLOAT_VEC2 ? v => gl.uniform2fv(at, v)
      : T === gl.FLOAT_VEC3 ? v => gl.uniform3fv(at, v) : T === gl.FLOAT_VEC4 ? v => gl.uniform4fv(at, v) : v => gl.uniformMatrix4fv(at, false, v);
  }
}
export function use(gl, q, ...sets) { gl.useProgram(q.p); for (const s of sets) for (const k in s) q.u[k] && q.u[k](s[k]); }
export function texture(gl, w, h, kind, data, smooth) {              // kind: '8' | '16' | '32' | '1' (one 32 bit number)
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const [i, f, y] = { 8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], 16: [gl.RGBA16F, gl.RGBA, gl.FLOAT], 32: [gl.RGBA32F, gl.RGBA, gl.FLOAT], 1: [gl.R32F, gl.RED, gl.FLOAT] }[kind];
  gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, y, data); const m = smooth ? gl.LINEAR : gl.NEAREST;
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, m], [gl.TEXTURE_MAG_FILTER, m], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
export function target(gl, w, h, { depth = false, samples = 0 } = {}) {
  const fmt = gl.wide ? gl.RGBA16F : gl.RGBA8, o = { w, h, fb: gl.createFramebuffer(), tex: null, msaa: null, bin: [] };
  if (samples) samples = Math.min(samples, ...gl.getInternalformatParameter(gl.RENDERBUFFER, fmt, gl.SAMPLES).slice(0, 1));
  const rb = (f, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); samples ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); o.bin.push(() => gl.deleteRenderbuffer(r)); };
  o.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0);
  if (samples) { o.msaa = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.msaa); rb(fmt, gl.COLOR_ATTACHMENT0); }
  if (depth) rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
  o.bind = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, o.msaa || o.fb); gl.viewport(0, 0, w, h); };
  o.settle = (r = [0, 0, w, h]) => { if (!o.msaa) return; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.msaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.fb); gl.blitFramebuffer(...r, ...r, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
  o.free = () => { gl.deleteTexture(o.tex); gl.deleteFramebuffer(o.fb); o.msaa && gl.deleteFramebuffer(o.msaa); o.bin.forEach(f => f()); };
  return o;
}
// a mesh from named arrays: [location, size, data, normalized?, integer?, divisor?]
export function mesh(gl, parts, index) {
  const va = gl.createVertexArray(); gl.bindVertexArray(va); const buf = [];
  for (const [at, size, data, norm, whole, each] of parts) {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, each ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(at); buf.push(b);
    const T = data instanceof Int16Array ? gl.SHORT : data instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.FLOAT;
    whole ? gl.vertexAttribIPointer(at, size, T, 0, 0) : gl.vertexAttribPointer(at, size, T, !!norm, 0, 0); if (each) gl.vertexAttribDivisor(at, each);
  }
  let n = parts[0][2].length / parts[0][1];
  if (index) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); n = index.length; }
  gl.bindVertexArray(null);
  return { buf, draw(k) { gl.bindVertexArray(va); k ? gl.drawElementsInstanced(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0, k) : index ? gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0) : gl.drawArrays(gl.TRIANGLES, 0, n); } };
}
export const V = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(...a), unit: a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, k) => a.map((x, i) => x + (b[i] - x) * k),
};
export function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
