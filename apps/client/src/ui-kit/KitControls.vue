<template>
  <div class="grid gap-6">
    <div class="flex flex-wrap items-center gap-2">
      <Button>Default</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Destructive</Button>
      <Button variant="destructive-outline">Leads to it</Button>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <Button icon="mdi-star">With icon</Button>
      <Button disabled>Disabled</Button>
      <Button loading>Loading</Button>
      <Button size="lg">Large</Button>
      <IconButton
        icon="mdi-star"
        tooltip="Icon button"
      />
      <IconButton
        icon="mdi-star"
        tooltip="Active"
        active
      />
      <IconButton
        icon="mdi-star"
        tooltip="Disabled"
        disabled
      />
    </div>

    <!-- On one line, they are all as tall as each other -->
    <div class="flex items-center gap-2">
      <TextField
        v-model="text"
        placeholder="Field"
        class="min-w-0 flex-1"
      />
      <SelectField
        v-model="choice"
        :options="CHOICES"
      />
      <Button variant="outline">Button</Button>
    </div>

    <div class="grid grid-cols-2 items-start gap-4">
      <TextField
        v-model="text"
        label="Label"
        hint="A hint under the field."
        help="More about it."
      />
      <TextField
        v-model="text"
        label="With an error"
        error="This is not right."
      />
      <TextField
        model-value="Cannot be changed"
        label="Read-only"
        readonly
        copyable
      />
      <TextField
        model-value="Not now"
        label="Disabled"
        disabled
      />
      <PasswordField
        v-model="password"
        label="Password"
        autocomplete="new-password"
      />
      <Combobox
        v-model="text"
        label="Combobox"
        :options="[{ value: 'Auto' }, { value: 'Minimum' }]"
      />
      <SelectField
        v-model="none"
        label="Nothing chosen"
        placeholder="Choose one"
        :options="CHOICES"
      />
      <FileField label="File" />
      <TextArea
        v-model="long"
        label="Text area"
        counter
        :maxlength="200"
        class="min-h-20"
      />
      <ColorPicker type="notes" />
    </div>

    <div class="grid grid-cols-3 items-start gap-4">
      <div class="grid gap-2">
        <Checkbox
          v-model="on"
          label="Checked"
        />
        <Checkbox
          v-model="off"
          label="Unchecked"
          hint="With a hint."
        />
        <Checkbox
          :model-value="false"
          indeterminate
          label="Some of them"
        />
        <Checkbox
          :model-value="true"
          disabled
          label="Disabled"
        />
      </div>

      <div class="grid gap-2">
        <Switch
          v-model="on"
          label="On"
        />
        <Switch
          v-model="off"
          label="Off"
        />
        <Switch
          :model-value="true"
          disabled
          label="Disabled"
        />
      </div>

      <div class="grid gap-2">
        <Radio
          v-for="option in CHOICES"
          :key="option.value"
          v-model="choice"
          :name="name"
          :value="option.value"
          :label="option.label"
        />
        <SegmentedControl
          v-model="choice"
          label="Segmented"
          :options="CHOICES"
        />
      </div>
    </div>

    <div class="grid grid-cols-2 items-start gap-4">
      <div class="rounded-lg border border-border bg-popover p-1">
        <ListItem clickable>
          <ListItemSection avatar><AppIcon name="mdi-star" /></ListItemSection>
          <ListItemSection>Row</ListItemSection>
        </ListItem>
        <ListItem
          clickable
          active
        >
          <ListItemSection avatar><AppIcon name="mdi-star" /></ListItemSection>
          <ListItemSection>
            <ListItemLabel>Active</ListItemLabel>
            <ListItemLabel caption>With a caption</ListItemLabel>
          </ListItemSection>
        </ListItem>
        <ListItem
          clickable
          disabled
        >
          <ListItemSection avatar><AppIcon name="mdi-star" /></ListItemSection>
          <ListItemSection>Disabled</ListItemSection>
        </ListItem>
      </div>

      <SelectionList
        :item-ids="['One', 'Two', 'Three']"
        :selected="selected"
      >
        <template #item="{ itemId }">
          <ListItemSection>{{ itemId }}</ListItemSection>
        </template>
        <template #actions>
          <Button variant="outline">Do something</Button>
        </template>
      </SelectionList>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <Badge>Badge</Badge>
      <Alert>Something to know.</Alert>
      <Alert variant="destructive">Something is wrong.</Alert>
      <Spinner :size="20" />
    </div>
  </div>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import ColorPicker from 'src/shared/components/ColorPicker.vue';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Badge from 'src/shared/ui/badge/Badge.vue';
import Button from 'src/shared/ui/button/Button.vue';
import IconButton from 'src/shared/ui/button/IconButton.vue';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import Combobox from 'src/shared/ui/form/Combobox.vue';
import FileField from 'src/shared/ui/form/FileField.vue';
import PasswordField from 'src/shared/ui/form/PasswordField.vue';
import Radio from 'src/shared/ui/form/Radio.vue';
import SegmentedControl from 'src/shared/ui/form/SegmentedControl.vue';
import SelectField from 'src/shared/ui/form/SelectField.vue';
import Switch from 'src/shared/ui/form/Switch.vue';
import TextArea from 'src/shared/ui/form/TextArea.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import SelectionList from 'src/shared/ui/list/SelectionList.vue';
import { Spinner } from 'src/shared/ui/spinner';
import { ref } from 'vue';

defineProps<{
  /** Tells the radios of one copy from those of another */
  name: string;
}>();

const CHOICES = [
  { value: 'one', label: 'One' },
  { value: 'two', label: 'Two' },
];

const text = ref('Some text');
const long = ref('Several lines\nof text');
const password = ref('correct horse');
const choice = ref('one');
const none = ref<string>();
const on = ref(true);
const off = ref(false);
const selected = ref(new Set(['One']));
</script>
