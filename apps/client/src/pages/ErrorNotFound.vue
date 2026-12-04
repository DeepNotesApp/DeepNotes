<template>
  <div
    class="fullscreen text-center q-pa-md flex flex-center"
    style="background: var(--background); color: var(--foreground)"
  >
    <div>
      <div style="font-size: 30vh">404</div>

      <div
        class="text-h2"
        style="color: var(--muted-foreground)"
      >
        Oops. Nothing here...
      </div>

      <DeepBtn
        class="q-mt-xl"
        color="primary"
        unelevated
        :to="{ name: 'home' }"
        label="Go Home"
        no-caps
      />
    </div>
  </div>
</template>

<script lang="ts">
export default defineComponent({
  name: 'ErrorNotFound',
});
</script>
