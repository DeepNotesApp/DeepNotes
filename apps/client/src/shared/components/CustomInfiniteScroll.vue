<template>
  <q-infinite-scroll>
    <slot></slot>

    <template v-slot:loading>
      <div class="row q-my-md justify-center">
        <q-circular-progress
          indeterminate
          size="md"
        />
      </div>
    </template>
  </q-infinite-scroll>
</template>
