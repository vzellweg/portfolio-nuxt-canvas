<script setup lang="ts">
const { appName } = useAppConfig()
useHead({ titleTemplate: () => appName })
</script>

<template>
  <section class="hero shell">
    <div class="intro">
      <div class="micro byline">
        <i /> Senior software engineer
      </div>
      <h1 aria-label="Victor Zellweger">
        Victor <br>Zellweger<span>.</span>
      </h1>
      <p>
        <slot
          name="hero_subtitle"
          mdc-unwrap="p"
        />
      </p>
      <div class="controls">
        <a
          class="action"
          href="#work"
        >View work <UIcon name="i-lucide-arrow-down" /></a>
        <a
          class="more"
          href="#about"
        >About me <UIcon name="i-lucide-arrow-down-right" /></a>
      </div>
    </div>
    <Neurodevelopment />
  </section>
</template>
