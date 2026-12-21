<script setup lang="ts">
const { data: projects } = await useAsyncData('works-projects', () =>
  queryCollection('projects').order('release', 'DESC').order('date', 'DESC').all(),
)
const detail = useTemplateRef('detail')
const preview = ref(0)
const grid = ref(false)
</script>

<template>
  <section
    v-if="projects"
    id="work"
    class="chapter shell"
  >
    <div class="work-head">
      <h2>Projects<sup>{{ projects.length }}</sup></h2>
      <div class="controls">
        <button
          class="circle"
          aria-label="List view"
          :aria-pressed="!grid"
          @click="grid = false"
        >
          <UIcon name="i-lucide-list" />
        </button>
        <button
          class="circle"
          aria-label="Grid view"
          :aria-pressed="grid"
          @click="grid = true"
        >
          <UIcon name="i-lucide-layout-grid" />
        </button>
      </div>
    </div>
    <div :class="grid ? 'tiles' : 'index'">
      <div
        v-if="!grid"
        class="preview"
      >
        <img
          :src="projects[preview]?.image"
          alt=""
          loading="lazy"
        >
        <div class="micro">
          {{ projects[preview]?.tags.join(' / ') }}
        </div>
      </div>
      <div class="rows">
        <button
          v-for="(project, i) of projects"
          :id="project.anchor"
          :key="project.id"
          class="row"
          :class="{ active: i === preview }"
          aria-haspopup="dialog"
          @mouseenter="preview = i"
          @focus="preview = i"
          @click="detail?.show(i)"
        >
          <img
            v-if="grid"
            :src="project.image"
            alt=""
            loading="lazy"
          >
          <span class="micro">{{ String(i + 1).padStart(2, '0') }}</span>
          <span>
            {{ project.name }}
            <small class="project-meta">{{ project.release }} · {{ project.role }}</small>
          </span>
          <UIcon name="i-lucide-arrow-up-right" />
        </button>
      </div>
    </div>
    <ProjectDetail
      ref="detail"
      :projects="projects"
    />
  </section>
</template>
