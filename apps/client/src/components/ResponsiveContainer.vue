<template>
  <div class="container responsive-container">
    <slot></slot>
  </div>
</template>

<style scoped>
.responsive-container {
  padding: 0 32px;
}

/* A phone has no room for desktop margins */
@media (max-width: 600px) {
  .responsive-container {
    padding: 0 20px;
  }
}
</style>
