<template>
  <div>This page was created with the Pro plan.</div>
  <div>Upgrade your subscription to access this page.</div>

  <Gap style="height: 16px" />

  <DeepBtn
    label="See subscription plans"
    color="primary"
    :href="multiModePath('/pricing')"
  />
</template>

<script setup lang="ts">
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { multiModePath } from 'src/shared/utils/misc';
</script>
