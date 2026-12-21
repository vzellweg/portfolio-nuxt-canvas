const vertex = `#version 300 es
layout(location=0) in vec3 p0;
layout(location=1) in vec2 shade;
layout(location=2) in vec3 n0;
layout(location=3) in float secondary;
layout(location=4) in vec3 p1;
layout(location=5) in vec2 shade1;
layout(location=6) in vec3 n1;

uniform mat3 view;
uniform float blend, zoom;
uniform int region;
out vec3 normal;
out float shadow, mask, ring;

void main() {
  vec3 pos = view * mix(p0, p1, blend);
  gl_Position = vec4(pos.xy * zoom, -pos.z * 0.8, 1.);
  normal = view * mix(n0, n1, blend);
  shadow = mix(shade.x, shade1.x, blend);
  mask = region == 0 ? shade.y : secondary;
  ring = floor(float(gl_VertexID - 1) / 64.) * .5;
}`

const fragment = `#version 300 es
precision highp float;

in vec3 normal;
in float shadow, mask, ring;
uniform float highlight, glass;
uniform bool inside, dark;
out vec4 color;

float gloss(vec3 n, vec3 h, float power) {
  return pow(max(dot(n, normalize(h)), 0.), power);
}

void main() {
  vec3 n = normalize(normal);
  float rim = pow(1. - max(n.z, 0.), 3.);
  float light = dot(n, normalize(vec3(-.55,.88,.44))) * .5 + .5;
  float ao = exp(-2.45 * shadow);
  float activeMask = inside ? 1. : smoothstep(.36, .64, mask) * highlight;
  vec3 clay = mix(vec3(.17,.18,.21), vec3(.93,.92,.88), light);
  vec3 orange = mix(vec3(.58,.055,.018), vec3(1.22,.36,.095), light);
  vec3 rgb = mix(clay, orange, activeMask) * (.26 + .74*ao);
  rgb += (.13 * gloss(n, vec3(-.38,.55,1.), 16.) +
          .4 * gloss(n, vec3(.86,.45,.35), 10.) +
          .12 * gloss(n, vec3(-.2,-1.,.4), 8.)) * ao;
  rgb += rim * vec3(.32,.29,.26) * ao;

  // Follow the same cross sections as the morph, fading subpixel lines.
  float width = max(fwidth(ring), .001);
  float line = (1. - smoothstep(0., width, abs(fract(ring + .5) - .5)))
               * (1. - smoothstep(.25, .65, width));
  if (!inside) rgb *= 1. - .23 * line;
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
  rgb += .048 * (grain - .5);
  vec3 tint = dark ? vec3(.8,.86,.94) : vec3(.18,.22,.3);
  float opacity = inside ? highlight : mix(1., .14 + .64*rim + .26*shadow + .17*line, glass);
  color = vec4(mix(rgb, tint, glass * .72), opacity);
}`

export function createNeuro(canvas: HTMLCanvasElement, data: ArrayBuffer) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true })
  if (!context) return
  const gl = context
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)!)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!)
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const view = uniform('view')
  const zoom = uniform('zoom')
  const blend = uniform('blend')
  const region = uniform('region')
  const highlight = uniform('highlight')
  const glass = uniform('glass')
  const inside = uniform('inside')
  const dark = uniform('dark')

  // scripts/neuro.py packs each pose as 12 bytes per vertex.
  let offset = 0
  const buffers: WebGLBuffer[] = []
  function upload(target: number, bytes: number) {
    const buffer = gl.createBuffer()!
    buffers.push(buffer)
    gl.bindBuffer(target, buffer)
    gl.bufferData(target, new Uint8Array(data, offset, bytes), gl.STATIC_DRAW)
    offset += bytes
    return buffer
  }

  function model(poses: number) {
    const header = new DataView(data, offset)
    const count = header.getUint32(0, true)
    const indices = header.getUint32(4, true)
    offset += 8
    const elements = upload(gl.ELEMENT_ARRAY_BUFFER, indices * 2)
    const start = offset
    const vertices = upload(gl.ARRAY_BUFFER, count * poses * 12)
    return { elements, vertices, start, count, indices }
  }

  const body = model(7)
  const inner = [model(1), model(1)]
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  for (let i = 0; i < 7; i++) gl.enableVertexAttribArray(i)

  function draw(mesh: typeof body, pose: number, intensity: number, transparency: number) {
    const frame = Math.floor(pose)
    const first = frame * mesh.count * 12
    const next = Math.ceil(pose) * mesh.count * 12
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.elements)
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices)
    for (const [i, base] of [[0, first], [4, next]] as const) {
      gl.vertexAttribPointer(i, 3, gl.SHORT, true, 12, base)
      gl.vertexAttribPointer(i + 1, 2, gl.UNSIGNED_BYTE, true, 12, base + 6)
      gl.vertexAttribPointer(i + 2, 3, gl.BYTE, true, 12, base + 8)
    }
    gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 12, first + 11)
    gl.uniform1i(inside, Number(mesh !== body))
    gl.uniform1f(blend, pose - frame)
    gl.uniform1f(highlight, intensity)
    gl.uniform1f(glass, transparency)
    gl.drawElements(gl.TRIANGLES, mesh.indices, gl.UNSIGNED_SHORT, 0)
  }

  const bytes = new DataView(data)
  function render(pose: number, yaw: number, pitch: number, part: number, intensity: number, shell: number, night: boolean) {
    const a = Math.cos(yaw)
    const b = Math.sin(yaw)
    const c = Math.cos(pitch)
    const d = Math.sin(pitch)
    const scale = 1 + Math.max(0, pose - 2) * 0.028
    const core = pose === 6 && part > 0 ? inner[part - 1] : undefined
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix3fv(view, false, [a, b * d, -b * c, 0, c, d, b, -a * d, a * c])
    gl.uniform1f(zoom, scale)
    gl.uniform1i(dark, Number(night))
    gl.uniform1i(region, part)
    if (core) draw(core, 0, intensity, 0)
    draw(body, pose, core ? 0 : intensity, shell)

    // Project the visible side of the marked area, including either half
    // of paired structures, to keep the leader on the near side.
    if (!intensity) return
    const mesh = core || body
    let x = 0
    let y = 0
    let total = 0
    let at = mesh.start + (core ? 0 : pose * mesh.count * 12)
    for (let i = 0; i < mesh.count; i++, at += 12) {
      if (!core && bytes.getUint8(at + 7 + part * 4) < 150) continue
      const facing = -b * c * bytes.getInt8(at + 8) + d * bytes.getInt8(at + 9) + a * c * bytes.getInt8(at + 10)
      const u = bytes.getInt16(at, true) / 32767
      const v = bytes.getInt16(at + 2, true) / 32767
      const w = bytes.getInt16(at + 4, true) / 32767
      const depth = c * (a * w - b * u) + d * v
      const weight = Math.max(0, facing) ** 2 * Math.exp(5 * depth)
      x += weight * (a * u + b * w)
      y += weight * (c * v - d * (a * w - b * u))
      total += weight
    }
    if (total) return { x: 300 + 300 * scale * x / total, y: 300 - 300 * scale * y / total }
  }
  return {
    render,
    dispose() {
      buffers.forEach(buffer => gl.deleteBuffer(buffer))
      gl.deleteProgram(program)
    },
  }
}
