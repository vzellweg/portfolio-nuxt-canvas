<script setup lang="ts">
import { createNeuro } from '~/lib/neuro'

const stages = [
  { title: 'Primary vesicles', pose: 0, regions: ['Forebrain', 'Hindbrain'] },
  { title: 'Secondary vesicles', pose: 1, regions: ['Optic vesicle', 'Spinal cord'] },
  { title: 'Hemisphere growth', pose: 2, regions: ['Cerebral hemispheres', 'Optic cup'] },
  { title: 'Brain & spinal cord', pose: 6, regions: ['Cerebellum', 'Diencephalon', 'Midbrain'] },
]
const canvas = useTemplateRef('canvas')
const motion = usePreferredReducedMotion()
const visible = useElementVisibility(canvas)
const mode = useColorMode()
const { width } = useElementSize(canvas)
const stage = ref(0)
const current = computed(() => stages[stage.value]!)
const playing = ref(false)
const ready = ref(false)
const callout = shallowRef<{ x: number, y: number, text: string, opacity: number }>()
let renderer: ReturnType<typeof createNeuro>
let elapsed = 0.55
let yaw = -0.51
let pitch = -0.13
let pose = 0
let manual = false
let shell = 0
let part = 0
let intensity = 1
let transition: { yaw: number, pitch: number, pose: number, turn: number, time: number } | undefined

const ease = (t: number) => t * t * (3 - 2 * t)
const startAngle = (index: number) => index * Math.PI - (index === 3 ? 1 : 0.61)
const seconds = 3.6
const speed = 0.68 / seconds
const lowerLabel = computed(() => ['Forebrain', 'Spinal cord', 'Cerebral hemispheres', 'Midbrain'].includes(callout.value?.text ?? ''))

function draw() {
  if (!renderer || !canvas.value || !width.value) return
  const size = Math.round(width.value * Math.min(devicePixelRatio, 2))
  if (canvas.value.width !== size) canvas.value.width = canvas.value.height = size
  const point = renderer.render(pose, yaw, pitch, part, intensity, shell, mode.value === 'dark')
  callout.value = point && { ...point, text: current.value.regions[part]!, opacity: intensity }
}

function go(index: number, direction = 1) {
  stage.value = (index + stages.length) % stages.length
  elapsed = 0
  manual = false
  shell = 0
  const target = startAngle(stage.value)
  const delta = target - yaw
  let turn = Math.atan2(Math.sin(delta), Math.cos(delta))
  if (Math.abs(turn) > 3 && Math.sign(turn) !== direction) turn += direction * Math.PI * 2
  if (!playing.value && motion.value === 'reduce') {
    transition = undefined
    elapsed = 0.55
    yaw = target + elapsed * speed
    pitch = -0.13
    pose = current.value.pose
    part = 0
    intensity = 1
    draw()
    return
  }
  transition = { yaw, pitch, pose, turn, time: 0 }
  intensity = 0
  playing.value = true
}

function togglePlayback() {
  playing.value = !playing.value
  if (playing.value && manual) go(stage.value)
}

function advance(delta: number) {
  if (transition) {
    const from = transition
    const duration = Math.abs(from.pose - current.value.pose) > 4 ? 4 : 2.6
    from.time += delta
    const fraction = Math.min(1, from.time / duration)
    const t = ease(fraction)
    // Match the orbit speed at both ends of a forward turn.
    yaw = from.yaw + from.turn * t + (from.turn > 0.5 ? speed * duration * (fraction - t) : 0)
    // Look over the bend when the orbit turns end-on.
    const lift = (0.16 + 0.48 * Math.sin(yaw)) * Math.sin(Math.PI * fraction) ** 2
    pitch = from.pitch * (1 - t) - 0.21 * t + lift
    pose = from.pose + (current.value.pose - from.pose) * t
    if (t === 1) {
      pose = current.value.pose
      transition = undefined
    }
    return
  }
  elapsed += delta
  const count = current.value.regions.length
  const progress = elapsed / seconds
  if (progress >= count) return go(stage.value + 1)
  part = Math.floor(progress)
  const fraction = progress - part
  intensity = ease(Math.min(1, fraction * 7, (1 - fraction) * 7))
  if (pose === 6) shell = ease(Math.max(0, Math.min(1, (progress - 1) * 5, (count - progress) * 5)))
  yaw = startAngle(stage.value) + progress * 0.68
  pitch = -0.21 + 0.32 * Math.sin(Math.PI * progress / count)
}

const { pause, resume } = useRafFn(({ delta }) => {
  advance(Math.min(delta, 80) / 1000)
  draw()
}, { immediate: false })
watchEffect(() => ready.value && playing.value && visible.value ? resume() : pause())
watch([width, () => mode.value], draw, { flush: 'post' })
watch(motion, () => {
  playing.value = false
})

let lastX = 0
let lastY = 0
function grab(event: PointerEvent) {
  if (event.button !== 0) return
  canvas.value!.setPointerCapture(event.pointerId)
  lastX = event.clientX
  lastY = event.clientY
}
function rotate(x: number, y: number) {
  playing.value = false
  manual = true
  yaw += x
  pitch = Math.max(-1.5, Math.min(1.5, pitch + y))
  draw()
}
function drag(event: PointerEvent) {
  if (!canvas.value?.hasPointerCapture(event.pointerId)) return
  rotate((event.clientX - lastX) * 4 / width.value, (event.clientY - lastY) * 4 / width.value)
  lastX = event.clientX
  lastY = event.clientY
}

onMounted(async () => {
  try {
    const response = await fetch('/neuro.bin')
    if (!response.ok) return
    const data = await response.arrayBuffer()
    if (!canvas.value) return
    renderer = createNeuro(canvas.value, data)
    if (!renderer) return
    draw()
    ready.value = true
    playing.value = motion.value !== 'reduce'
  }
  catch (error) {
    console.warn('Could not load the neurodevelopment model', error)
  }
})
onBeforeUnmount(() => renderer?.dispose())
</script>

<template>
  <figure
    class="instrument"
    aria-label="Neurodevelopment"
  >
    <div class="model">
      <canvas
        ref="canvas"
        role="img"
        :aria-label="ready ? `Neurodevelopment, ${current.title}. Drag or use arrow keys to rotate.` : 'Primary brain vesicles with the forebrain highlighted'"
        :tabindex="ready ? 0 : -1"
        :class="{ poster: !ready }"
        @pointerdown="grab"
        @pointermove="drag"
        @keydown.left.prevent="rotate(-.15, 0)"
        @keydown.right.prevent="rotate(.15, 0)"
        @keydown.up.prevent="rotate(0, -.15)"
        @keydown.down.prevent="rotate(0, .15)"
      />
      <svg
        v-if="callout"
        viewBox="0 0 600 600"
        :style="{ opacity: callout.opacity }"
        class="label"
      >
        <path
          :d="`M${callout.x < 300 ? 26 : 574} ${lowerLabel ? 518 : 70} H${callout.x < 300 ? 162 : 438} L${callout.x} ${callout.y}`"
          stroke="currentColor"
          fill="none"
          stroke-width="1.3"
        />
        <circle
          :cx="callout.x"
          :cy="callout.y"
          r="6"
          fill="var(--paper)"
          stroke="var(--ink)"
          stroke-width="2"
        />
        <text
          :x="callout.x < 300 ? 26 : 574"
          :text-anchor="callout.x < 300 ? 'start' : 'end'"
          :y="lowerLabel ? 545 : 57"
          fill="currentColor"
        >{{ callout.text }}</text>
      </svg>
    </div>
    <figcaption :style="{ visibility: ready ? undefined : 'hidden' }">
      <span class="micro hint"><UIcon name="i-lucide-move" /> Drag to rotate</span>
      <button
        class="circle"
        :aria-label="playing ? 'Pause animation' : 'Play animation'"
        @click="togglePlayback"
      >
        <UIcon :name="playing ? 'i-lucide-pause' : 'i-lucide-play'" />
      </button>
      <span class="stage">
        <span class="micro">Neurodevelopment / 0{{ stage + 1 }}</span>
        {{ current.title }}
      </span>
      <button
        class="circle"
        aria-label="Previous stage"
        @click="go(stage - 1, -1)"
      >
        <UIcon name="i-lucide-arrow-left" />
      </button>
      <button
        class="circle"
        aria-label="Next stage"
        @click="go(stage + 1)"
      >
        <UIcon name="i-lucide-arrow-right" />
      </button>
    </figcaption>
  </figure>
</template>

<style scoped>
.instrument {container-type:inline-size}
.model {position:relative}
canvas {aspect-ratio:1;width:100%;height:auto;cursor:grab;touch-action:pan-y}
.poster {background:center/contain no-repeat url(/neuro.webp);pointer-events:none}
canvas:active {cursor:grabbing}
.label {position:absolute;inset:0;pointer-events:none;font:520 17px Geist,sans-serif;letter-spacing:-.02em}
figcaption {display:flex;align-items:center;gap:10px;justify-content:center}
.stage {display:grid;font-size:clamp(15px, 2.6cqw, 21px);font-weight:520;letter-spacing:-.03em;min-width:12em}
.stage .micro {color:var(--muted);font-size:max(10px,.65em);letter-spacing:.07em}
.hint {display:flex;align-items:center;gap:10px;margin-right:auto}
.hint span {font-size:18px}
.circle {width:40px;height:40px;font-size:17px}
@container (width < 540px) {
  .hint {display:none}
  .label {font-size:21px}
}
@container (width < 345px) {
  figcaption {gap:5px}
  .stage {min-width:0;flex:1;font-size:14px}
  .circle {width:36px;height:36px}
}
</style>
