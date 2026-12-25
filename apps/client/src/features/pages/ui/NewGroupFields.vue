<template>
  <FormSection
    title="New group"
    class="border-t border-border pt-4"
  >
    <TextField
      ref="nameField"
      v-model="group.name"
      label="Group name"
      :maxlength="maxGroupNameLength"
    />

    <TextField
      v-model="group.memberName"
      label="Your display name in this group"
      :maxlength="maxNameLength"
    />

    <Checkbox
      v-model="group.isPublic"
      label="Public for viewing"
      hint="Anyone with the link can read its pages."
    />

    <Checkbox
      v-model="group.isPasswordProtected"
      label="Password protected"
    />

    <PasswordField
      v-if="group.isPasswordProtected"
      v-model="group.password"
      label="Group password"
      autocomplete="new-password"
      strength
    />
  </FormSection>
</template>

<script setup lang="ts">
import { maxGroupNameLength, maxNameLength } from '@deeplib/misc';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import FormSection from 'src/shared/ui/form/FormSection.vue';
import PasswordField from 'src/shared/ui/form/PasswordField.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { ref } from 'vue';

import type { NewGroup } from './new-group';

// The group made along with a page, or to move one into
const group = defineModel<NewGroup>({ required: true });

const nameField = ref<InstanceType<typeof TextField>>();

defineExpose({ focus: () => nameField.value?.focus() });
</script>
