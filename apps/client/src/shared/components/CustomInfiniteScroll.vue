<template>
  <q-infinite-scroll>
    <slot></slot>

    <template v-slot:loading>
      <div class="my-4 flex flex-wrap justify-center">
        <q-circular-progress
          indeterminate
          size="md"
        />
      </div>
    </template>
  </q-infinite-scroll>
</template>
