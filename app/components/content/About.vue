<script setup lang="ts">
defineProps<{ experiences: { title: string, company: string, date: string }[] }>()
const { profilePicture, socials } = useAppConfig()
</script>

<template>
  <section
    id="about"
    class="chapter bio"
  >
    <div class="shell split">
      <div>
        <h2>About me</h2>
        <img
          :src="profilePicture"
          alt="Victor Zellweger"
          loading="lazy"
          width="350"
          height="350"
        >
      </div>
      <div class="prose-block">
        <slot name="intro" />
        <h3>Experience</h3>
        <div
          v-for="job in experiences"
          :key="job.title"
          class="job"
        >
          <div>{{ job.title }}<small>{{ job.company }}</small></div>
          <small>{{ job.date }}</small>
        </div>
        <h3>Outside work</h3>
        <slot name="outside" />
        <a
          class="inline-link"
          :href="socials.soundcloud"
        >Listen on SoundCloud <UIcon name="i-lucide-arrow-up-right" /></a>
      </div>
    </div>
  </section>
</template>
