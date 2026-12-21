<script setup lang="ts">
import type { Project } from '~/types/Project'

const props = defineProps<{ projects: Project[] }>()
const dialog = useTemplateRef('dialog')
const current = ref(-1)
const project = computed(() => props.projects[current.value]!)

async function show(index: number) {
  current.value = index
  await nextTick()
  const el = dialog.value!
  if (!el.open) el.showModal()
  el.scrollTop = 0
  history.replaceState(history.state, '', '#' + project.value.anchor)
}
function close() {
  if (location.hash === '#' + project.value.anchor)
    history.replaceState(history.state, '', '#work')
}
function openFromHash() {
  const index = props.projects.findIndex(p => '#' + p.anchor === location.hash)
  if (index === -1) {
    dialog.value?.close()
    return
  }
  document.getElementById(location.hash.slice(1))?.focus({ preventScroll: true })
  show(index)
}
onMounted(openFromHash)
useEventListener('hashchange', openFromHash)
defineExpose({ show })
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="detail-name"
    @close="close"
    @click.self="dialog?.close()"
  >
    <article v-if="project">
      <div class="tools">
        <span class="micro">{{ current + 1 }} / {{ projects.length }}</span>
        <button
          class="circle"
          aria-label="Previous project"
          @click="show((current + projects.length - 1) % projects.length)"
        >
          <UIcon name="i-lucide-arrow-left" />
        </button>
        <button
          class="circle"
          aria-label="Next project"
          @click="show((current + 1) % projects.length)"
        >
          <UIcon name="i-lucide-arrow-right" />
        </button>
        <button
          class="circle"
          aria-label="Close project"
          autofocus
          @click="dialog?.close()"
        >
          <UIcon name="i-lucide-x" />
        </button>
      </div>
      <div aria-live="polite">
        <img
          :src="project.image"
          :alt="project.name + ' screenshot'"
        >
        <div class="description">
          <small class="micro">{{ project.role }} · {{ project.release }}</small>
          <h2 id="detail-name">
            {{ project.name }}
          </h2>
          <p>{{ project.description }}</p>
          <small>{{ project.tags.join('  /  ') }}</small>
          <a
            v-if="project.link"
            class="action"
            :href="project.link"
            target="_blank"
            rel="noopener"
          >Open project <UIcon name="i-lucide-arrow-up-right" /></a>
        </div>
      </div>
    </article>
  </dialog>
</template>
