/* Animated greyscale page backgrounds. One WebGL 2 shader, no packages.
   Styles were picked from React Bits (Silk, Threads), Magic UI (Flickering Grid) and
   Paper Shaders (dithering); the code is written here. Without WebGL the page stays flat.
   To add one: a name here, a function in FRAGMENT and a branch in its main(). */
export const BACKDROPS = ['Silk', 'Contours', 'Dither', 'Threads', 'Grid', 'Smoke']

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1), 0, 1); }`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size; uniform float time; uniform int mode; uniform vec3 dark, light;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return v; }

float silk(vec2 p) {
  float warp = noise(p * 1.3 + time * .05) * 1.5 + noise(p * 2.6 - time * .04) * .35;
  float fold = .5 + .5 * sin(6. * (p.x * .7 + p.y * .5 + warp));
  return pow(fold, 2.5) * .8 + .12 * (.5 + .5 * sin(22. * (p.x * .7 + p.y * .5 + warp)));
}
float contours(vec2 p) {
  float h = (noise(p * 1.5 + time * .02) + .35 * noise(p * 3.1 - time * .015)) * 13.;
  float line = 1. - smoothstep(0., 1.3, abs(fract(h - .5) - .5) / fwidth(h));
  return line * (mod(floor(h + .5), 4.) < .5 ? .95 : .42);
}
float dither(vec2 px) {
  vec2 cell = floor(px / 3.);
  float v = smoothstep(.3, .85, fbm(cell * 3. / size.y * 2. + vec2(time * .03, fbm(cell * 3. / size.y * 1.5 - time * .02) * 1.6)));
  ivec2 c = ivec2(mod(cell, 4.));
  int bayer[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return step((float(bayer[c.y * 4 + c.x]) + .5) / 16., v) * .6;
}
float threads(vec2 p) {
  float v = 0., x = p.x * 1.1;
  for (int i = 0; i < 26; i++) {
    float k = float(i) / 26.;
    float y = .5 + (noise(vec2(x + k * .7, time * .08 + k * 1.4)) - .5) * (.35 + k * .9) + (k - .5) * .22;
    v += (1. - smoothstep(0., 1.6 / size.y, abs(p.y - y))) * (.25 + .5 * k);
  }
  return min(v, 1.);
}
float grid(vec2 px) {
  vec2 cell = floor(px / 11.), f = mod(px, 11.);
  float dot = step(f.x, 4.) * step(f.y, 4.), seed = hash(cell);
  float blink = .5 + .5 * sin(time * (.4 + seed * 1.6) + seed * 40.);
  return dot * (.1 + .75 * blink * blink * smoothstep(.3, .75, fbm(cell * .035 + time * .03)));
}
float smoke(vec2 p) {
  vec2 q = vec2(fbm(p * 1.4 + time * .04), fbm(p * 1.4 + 5.2 - time * .03));
  return smoothstep(.25, .95, fbm(p * 1.3 + q * 2.2)) * 1.1 + (hash(gl_FragCoord.xy) - .5) * .09;
}
void main() {
  vec2 px = gl_FragCoord.xy, p = px / size.y;
  float v = mode == 0 ? silk(p) : mode == 1 ? contours(p) : mode == 2 ? dither(px) : mode == 3 ? threads(p) : mode == 4 ? grid(px) : smoke(p);
  // Peak grey is capped so muted text on the page keeps its contrast.
  color = vec4(mix(dark, light, clamp(v, 0., 1.)) + (hash(px) - .5) / 255., 1);
}`

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

function setup(canvas, colours) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  const at = (name) => gl.getUniformLocation(program, name)
  const paint = ([from, to]) => { gl.uniform3fv(at('dark'), rgb(from)); gl.uniform3fv(at('light'), rgb(to)) }
  paint(colours)
  return {
    paint,
    size(w, h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
      gl.uniform2f(at('size'), w, h)
    },
    draw(mode, seconds) {
      gl.uniform1i(at('mode'), mode)
      gl.uniform1f(at('time'), 20 + seconds)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}

/** Fill host with a background. Returns a function that removes it. */
export function startBackdrop(host, name, colours, still) {
  const canvas = document.createElement('canvas')
  const view = setup(canvas, colours)
  if (!view) return undefined
  const mode = BACKDROPS.indexOf(name)
  host.append(canvas)

  let frame = 0
  let last = -100
  // Slow movement, so 30 frames a second is plenty. Browsers stop these in hidden tabs.
  const loop = (now) => {
    if (now - last > 32) { last = now; view.draw(mode, now / 1000) }
    frame = requestAnimationFrame(loop)
  }
  const resize = () => {
    view.size(window.innerWidth, window.innerHeight)
    view.draw(mode, still ? 0 : performance.now() / 1000)
  }
  window.addEventListener('resize', resize)
  resize()
  if (!still) frame = requestAnimationFrame(loop)
  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('resize', resize)
    view.free()
    canvas.remove()
  }
}

/** A still picture of one background, as a data URL, or null without WebGL. One canvas draws them all. */
let painter
const pictures = new Map()
export function backdropPicture(name, colours) {
  const id = `${name} ${colours}`
  if (!pictures.has(id)) {
    if (painter === undefined) {
      const canvas = document.createElement('canvas')
      const view = setup(canvas, colours)
      view?.size(560, 350)
      painter = view && { canvas, view }
    }
    if (!painter) return null
    painter.view.paint(colours)
    painter.view.draw(BACKDROPS.indexOf(name), 0)
    pictures.set(id, painter.canvas.toDataURL())
  }
  return pictures.get(id)
}
