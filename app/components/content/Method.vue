<script setup lang="ts">
defineProps<{ examples: { title: string, body: string }[] }>()
</script>

<template>
  <section
    id="process"
    class="chapter method"
  >
    <div class="shell split">
      <div>
        <h2>Building <br>with <em>AI</em></h2>
        <div class="prose-block">
          <slot name="intro" />
        </div>
      </div>
      <div>
        <details
          v-for="(example, index) in examples"
          :key="example.title"
          :open="!index"
        >
          <summary>
            <span class="micro">0{{ index + 1 }}</span>
            {{ example.title }}
            <UIcon name="i-lucide-plus" />
          </summary>
          <p>{{ example.body }}</p>
        </details>
      </div>
    </div>
  </section>
</template>
