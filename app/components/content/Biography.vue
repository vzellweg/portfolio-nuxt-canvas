<script setup lang="ts">
const { data: about } = await useAsyncData('biography', () => queryCollection('pages').path('/about').first())
</script>

<template>
  <ContentRenderer
    v-if="about"
    :value="about"
  />
</template>
