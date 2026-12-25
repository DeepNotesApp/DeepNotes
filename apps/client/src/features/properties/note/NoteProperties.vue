<template>
  <div>
    <PanelSection title="Link">
      <LinkURL
        :model-value="note.react.collab.link"
        @update:model-value="
          (event) => {
            changeProp(event, (selectedNote, value) => {
              selectedNote.react.collab.link = value;
            });

            void createPageBacklink({
              sourcePageId: page.id,
              targetUrl: event,
            });
          }
        "
      />

      <SplitButton
        label="Create new page"
        icon="mdi-note-plus"
        class="new-page-button"
        :disabled="page.readOnly"
        :action="createNewPageQuick"
      >
        <ListItem
          clickable
          @click="showNewPageDialog()"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-note-plus" />
          </ListItemSection>

          <ListItemSection>
            <ListItemLabel>Create with options</ListItemLabel>
          </ListItemSection>
        </ListItem>
      </SplitButton>
    </PanelSection>

    <PanelSection
      title="Content"
      columns
    >
      <Checkbox
        label="Head"
        :disabled="page.readOnly"
        :model-value="note.react.collab.head.enabled"
        title="Toggle head section"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.body.enabled ||=
              selectedNote.react.numEnabledSections === 1 && !value;
            selectedNote.react.collab.head.enabled = value;
          })
        "
      />
      <Checkbox
        label="Body"
        :disabled="page.readOnly"
        :model-value="note.react.collab.body.enabled"
        title="Toggle body section"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.head.enabled ||=
              selectedNote.react.numEnabledSections === 1 && !value;
            selectedNote.react.collab.body.enabled = value;
          })
        "
      />
      <div class="col-span-2 grid">
        <PanelButton
          icon="mdi-cached"
          :disabled="page.readOnly"
          @click="
            changeProp(null, (note) => {
              appRuntime
                .tiptap()
                .swapXmlFragments(
                  note.react.collab.head.value,
                  note.react.collab.body.value,
                );
            })
          "
        >
          Swap head and body
        </PanelButton>
      </div>
    </PanelSection>

    <NoteContainerProperties />

    <PanelSection title="Collapsing">
      <template #action>
        <Switch
          aria-label="Collapsible"
          :disabled="page.readOnly"
          :model-value="note.react.collab.collapsing.enabled"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.collapsing.enabled = value;
            })
          "
        />
      </template>

      <template v-if="note.react.collab.collapsing.enabled">
        <Checkbox
          label="Collapsed"
          :model-value="note.react.collab.collapsing.collapsed"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.collapsing.collapsed = value;
            })
          "
          :disabled="page.readOnly || !note.react.collab.collapsing.enabled"
        />
        <Checkbox
          label="Local collapsing"
          :model-value="note.react.collab.collapsing.localCollapsing"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.collapsing.localCollapsing = value;
            })
          "
          :disabled="page.readOnly || !note.react.collab.collapsing.enabled"
        />
        <Checkbox
          label="Locally collapsed"
          :model-value="note.react.collapsing.locallyCollapsed"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collapsing.locallyCollapsed = value;
            })
          "
          :disabled="
            page.readOnly ||
            !note.react.collab.collapsing.enabled ||
            !note.react.collab.collapsing.localCollapsing
          "
          v-if="note.react.collab.collapsing.localCollapsing"
        />
      </template>
    </PanelSection>

    <PanelSection
      title="Behavior"
      columns
    >
      <Checkbox
        label="Movable"
        :disabled="page.readOnly"
        :model-value="note.react.collab.movable"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.movable = value;
          })
        "
      />
      <Checkbox
        label="Resizable"
        :disabled="page.readOnly"
        :model-value="note.react.collab.resizable"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.resizable = value;
          })
        "
      />
      <Checkbox
        label="Wrap head"
        :disabled="page.readOnly"
        :model-value="note.react.collab.head.wrap"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.head.wrap = value;
          })
        "
      />
      <Checkbox
        label="Wrap body"
        :disabled="page.readOnly"
        :model-value="note.react.collab.body.wrap"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.body.wrap = value;
          })
        "
      />
      <Checkbox
        label="Read-only"
        :disabled="page.readOnly"
        :model-value="note.react.collab.readOnly"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.readOnly = value;
          })
        "
      />
    </PanelSection>

    <PanelSection title="Color">
      <Checkbox
        label="Inherit color from parent"
        :disabled="page.readOnly"
        :model-value="note.react.collab.color.inherit"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.color.inherit = value;
          })
        "
      />
      <ColorPicker
        type="notes"
        :model-value="toColorName(note.react.collab.color.value)"
        :disabled="page.readOnly"
        @select="
          changeProp($event, (selectedNote, value) => {
            if (selectedNote.react.region.type === 'note') {
              selectedNote.react.collab.color.inherit = false;
            }

            selectedNote.react.collab.color.value = value;
          })
        "
      />
    </PanelSection>

    <PanelSection
      title="Position"
      columns
    >
      <TextField
        label="X position"
        :model-value="note.react.collab.pos.x"
        @update:model-value="
          changeProp(parseFloat(String($event)), (selectedNote, value) => {
            selectedNote.react.collab.pos.x = isNaN(value) ? 0 : value;
          })
        "
        :disabled="page.readOnly"
        :maxlength="25"
      />
      <TextField
        label="Y position"
        :model-value="note.react.collab.pos.y"
        @update:model-value="
          changeProp(parseFloat(String($event)), (selectedNote, value) => {
            selectedNote.react.collab.pos.y = isNaN(value) ? 0 : value;
          })
        "
        :disabled="page.readOnly"
        :maxlength="25"
      />
      <SelectField
        label="X anchor"
        :disabled="page.readOnly"
        :model-value="note.react.collab.anchor.x"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.pos.x +=
              (value - selectedNote.react.collab.anchor.x) *
              selectedNote.react.size.x;
            selectedNote.react.collab.anchor.x = value;
          })
        "
        :options="[
          { label: 'Left', value: 0 },
          { label: 'Center', value: 0.5 },
          { label: 'Right', value: 1 },
        ]"
      />
      <SelectField
        label="Y anchor"
        :disabled="page.readOnly"
        :model-value="note.react.collab.anchor.y"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.pos.y +=
              (value - selectedNote.react.collab.anchor.y) *
              selectedNote.react.size.y;
            selectedNote.react.collab.anchor.y = value;
          })
        "
        :options="[
          { label: 'Top', value: 0 },
          { label: 'Center', value: 0.5 },
          { label: 'Bottom', value: 1 },
        ]"
      />
    </PanelSection>

    <PanelSection
      title="Size"
      columns
    >
      <Combobox
        label="Width"
        :disabled="page.readOnly"
        :options="[
          { value: 'Auto' },
          ...(note.react.collapsing.collapsed ? [{ value: 'Minimum' }] : []),
        ]"
        :model-value="note.react.collab.width[note.react.sizeProp]"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.width[note.react.sizeProp] = value;
          })
        "
      />
      <Combobox
        label="Head height"
        :disabled="page.readOnly"
        :options="[{ value: 'Auto' }]"
        :model-value="note.react.collab.head.height[note.react.sizeProp]"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.head.height[note.react.sizeProp] = value;
          })
        "
      />
      <Combobox
        label="Body height"
        :disabled="page.readOnly"
        :options="[{ value: 'Auto' }]"
        :model-value="note.react.collab.body.height[note.react.sizeProp]"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.body.height[note.react.sizeProp] = value;
          })
        "
      />
      <Combobox
        label="Container height"
        :disabled="page.readOnly"
        :options="[{ value: 'Auto' }]"
        :model-value="note.react.collab.container.height[note.react.sizeProp]"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.height[note.react.sizeProp] =
              value;
          })
        "
      />
    </PanelSection>

    <PanelSection title="Note">
      <PanelButton
        icon="mdi-content-copy"
        @click="
          async () => {
            await setClipboardText(
              `https://deepnotes.app/pages/${page.id}?elem=${note.id}`,
            );

            showToast({
              message: 'Copied to clipboard.',
              type: 'positive',
            });
          }
        "
      >
        Copy link
      </PanelButton>
      <PanelButton
        icon="mdi-content-save"
        title="Set this note as the default note"
        @click="setAsDefault(pages, () => userSession.symmetricKeyring)"
        :disabled="page.readOnly"
      >
        Set as default note style
      </PanelButton>
      <NoteExport />
    </PanelSection>

    <PanelDates
      :dates="[
        {
          label: 'Created',
          value: page.collab.store.notes[note.id]?.createdAt,
        },
        { label: 'Edited', value: page.collab.store.notes[note.id]?.editedAt },
        {
          label: 'Moved',
          title: 'The last time this note was moved between containers',
          value: page.collab.store.notes[note.id]?.movedAt,
        },
      ]"
    />
  </div>
</template>

<script setup lang="ts">
import { setClipboardText } from '@stdlib/misc';
import { appRuntime } from 'src/core/app-runtime-state';
import { userSession } from 'src/core/user-session';
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import { createPageBacklink } from 'src/features/pages/api/backlinks/create';
import LinkURL from 'src/features/pages/ui/LinkURL.vue';
import { usePages } from 'src/features/pages/use-pages';
import AppIcon from 'src/shared/components/AppIcon.vue';
import ColorPicker from 'src/shared/components/ColorPicker.vue';
import SplitButton from 'src/shared/ui/button/SplitButton.vue';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import Combobox from 'src/shared/ui/form/Combobox.vue';
import SelectField from 'src/shared/ui/form/SelectField.vue';
import Switch from 'src/shared/ui/form/Switch.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import { showToast } from 'src/shared/ui/toast';
import { toColorName } from 'src/shared/utils/colors';
import { injectStrict } from 'src/shared/utils/inject-strict';
import type { Ref } from 'vue';
import { computed } from 'vue';

import { useNewPageFromNote } from '../../pages/ui/use-new-page-from-note';
import PanelButton from '../PanelButton.vue';
import PanelDates from '../PanelDates.vue';
import PanelSection from '../PanelSection.vue';
import NoteContainerProperties from './NoteContainerProperties.vue';
import NoteExport from './NoteExport.vue';
import { setAsDefault } from './set-default-note';

const pages = usePages();

const page = injectStrict<Ref<Page>>('page');

const note = computed(() => page.value.activeElem.value as PageNote);

function changeProp<T>(value: T, func: (note: PageNote, value: T) => void) {
  page.value.collab.doc.transact(() => {
    for (const selectedNote of page.value.selection.notes) {
      func(selectedNote, value);
    }
  });
}

const { createNewPageQuick, showNewPageDialog } = useNewPageFromNote(
  page,
  changeProp,
);
</script>
