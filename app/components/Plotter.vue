<script setup lang="ts">
const canvas = useTemplateRef('canvas')
const shapes = ['Trefoil', 'Ripple', 'Orbit']
const shape = ref(0)
const motion = usePreferredReducedMotion()
const playing = ref(true)
const running = computed(() => playing.value && motion.value !== 'reduce')
const visible = useElementVisibility(canvas)
const mode = useColorMode()
const { width } = useElementSize(canvas)
const { sin, cos, PI } = Math
let angle = 0.45
let tilt = 0.38
let lastX = 0
let lastY = 0

function draw() {
  const surface = canvas.value
  const ctx = surface?.getContext('2d')
  if (!surface || !ctx || !width.value) return
  const size = Math.round(width.value * Math.min(devicePixelRatio, 2))
  if (surface.width !== size) surface.width = surface.height = size
  ctx.resetTransform()
  ctx.clearRect(0, 0, size, size)
  ctx.strokeStyle = getComputedStyle(surface).getPropertyValue('--signal')
  const scale = size / [8.1, 6.8, 7.7][shape.value]!
  ctx.translate(size / 2, size / 2)
  ctx.scale(scale, scale)
  ctx.rotate(-0.32)
  ctx.lineWidth = Math.max(0.013, 0.62 / scale)
  const a = cos(angle)
  const b = sin(angle)
  const c = cos(tilt)
  const d = sin(tilt)
  const count = width.value < 480 ? 60 : 92
  for (let i = 0; i < count; i++) {
    const phase = 2 * PI * i / count
    ctx.beginPath()
    for (let j = 0; j <= 300; j++) {
      const t = 2 * PI * j / 300
      const u = t * 3 + phase
      const r = 0.97 * cos(u)
      let x, y, z
      switch (shape.value) {
        case 1:
          x = (1.9 + r) * cos(t)
          y = (1.9 + r) * sin(t)
          z = 1.3 * cos(4 * t) + sin(u)
          break
        case 2:
          x = 2.3 * cos(t) + r * cos(t)
          y = 2 * sin(2 * t) + r * sin(t)
          z = 1.3 * sin(t) + sin(u)
          break
        default:
          x = sin(t) + (2 + r) * sin(2 * t)
          y = cos(t) - (2 + r) * cos(2 * t)
          z = -1.2 * sin(3 * t) + sin(u)
      }
      ctx.lineTo(a * x - b * z, c * y - d * (b * x + a * z))
    }
    ctx.stroke()
  }
}

const dragging = ref(false)
function start(event: PointerEvent) {
  canvas.value!.setPointerCapture(event.pointerId)
  dragging.value = true
  lastX = event.clientX
  lastY = event.clientY
}
function drag(event: PointerEvent) {
  if (!dragging.value) return
  angle += (event.clientX - lastX) / 120
  tilt += (event.clientY - lastY) / 120
  lastX = event.clientX
  lastY = event.clientY
  draw()
}
function rotate(delta: number) {
  angle += delta
  draw()
}
function change(delta: number) {
  shape.value = (shape.value + delta + 3) % 3
  angle = 0.45
  tilt = 0.38
  draw()
}

const { pause, resume } = useRafFn(({ delta }) => rotate(Math.min(delta, 70) * 0.000115), { immediate: false, fpsLimit: 30 })
watchEffect(() => running.value && visible.value && !dragging.value ? resume() : pause())
watch([width, () => mode.value], draw, { flush: 'post' })
</script>

<template>
  <figure class="instrument">
    <canvas
      ref="canvas"
      role="img"
      :aria-label="'Interactive line drawing, ' + shapes[shape] + '. Drag or use arrow keys to rotate.'"
      tabindex="0"
      @pointerdown="start"
      @pointermove="drag"
      @lostpointercapture="dragging = false"
      @keydown.left.prevent="rotate(-.12)"
      @keydown.right.prevent="rotate(.12)"
    />
    <figcaption class="controls">
      <span class="micro hint"><UIcon name="i-lucide-move" /> Drag to rotate</span>
      <button
        class="circle auto-motion"
        :aria-label="playing ? 'Pause rotation' : 'Resume rotation'"
        @click="playing = !playing"
      >
        <UIcon :name="playing ? 'i-lucide-pause' : 'i-lucide-play'" />
      </button>
      <span
        class="micro"
        aria-live="polite"
      >Form 0{{ shape + 1 }} / {{ shapes[shape] }}</span>
      <button
        class="circle"
        aria-label="Previous form"
        @click="change(-1)"
      >
        <UIcon name="i-lucide-arrow-left" />
      </button>
      <button
        class="circle"
        aria-label="Next form"
        @click="change(1)"
      >
        <UIcon name="i-lucide-arrow-right" />
      </button>
    </figcaption>
  </figure>
</template>
