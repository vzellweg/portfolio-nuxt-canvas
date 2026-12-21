<script setup lang="ts">
const { email, socials } = useAppConfig()
const route = useRoute()
const menu = ref(false)
const toggle = useTemplateRef('toggle')
function dismiss() {
  if (menu.value) {
    menu.value = false
    toggle.value?.focus()
  }
}
</script>

<template>
  <div
    :class="{ landing: route.path === '/' }"
    @keydown.esc="dismiss"
  >
    <a
      href="#main"
      class="skip"
    >Skip to content</a>
    <header class="mast">
      <div class="shell">
        <NuxtLink
          to="/"
          class="identity"
          aria-label="Victor Zellweger home"
          @click="menu = false"
        ><Mark /></NuxtLink>
        <button
          ref="toggle"
          class="menu circle"
          :aria-expanded="menu"
          aria-controls="nav"
          aria-label="Menu"
          @click="menu = !menu"
        >
          <UIcon :name="menu ? 'i-lucide-x' : 'i-lucide-menu'" />
        </button>
        <nav
          id="nav"
          :class="{ opened: menu }"
          @click="menu = false"
        >
          <NuxtLink to="/#work">Work</NuxtLink>
          <NuxtLink to="/#process">Building with AI</NuxtLink>
          <NuxtLink to="/#about">About</NuxtLink>
          <NuxtLink
            class="contact-link"
            to="/contact"
          >Get in touch <UIcon name="i-lucide-arrow-up-right" /></NuxtLink>
        </nav>
      </div>
    </header>
    <main id="main">
      <slot />
    </main>
    <footer>
      <div class="shell">
        <NuxtLink
          v-if="route.path !== '/contact'"
          to="/contact"
          class="end-title"
        >Get in touch <UIcon name="i-lucide-arrow-up-right" /></NuxtLink>
        <div class="bottom">
          <a :href="'mailto:' + email">{{ email }}</a>
          <a :href="socials.github">GitHub ↗</a>
          <a :href="socials.linkedin">LinkedIn ↗</a>
          <a
            class="circle"
            href="#"
            aria-label="Back to top"
          ><UIcon name="i-lucide-arrow-up" /></a>
        </div>
      </div>
    </footer>
  </div>
</template>
