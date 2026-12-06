<template>
  <div>
    <!-- Link -->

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
        :disable="page.react.readOnly"
        :action="createNewPageQuick"
      >
        <q-list>
          <q-item
            clickable
            v-close-popup
            @click="showNewPageDialog()"
          >
            <q-item-section avatar>
              <q-icon name="mdi-note-plus" />
            </q-item-section>

            <q-item-section>
              <q-item-label>Create with options</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <template #label>
          <TutorialTooltip
            v-if="pages.react.isNewUser && pages.react.tutorialStep === 4"
            ref="newPageTooltip"
            pos="bottom"
          >
            <div v-html="newPageTooltipHTML"></div>
          </TutorialTooltip>
        </template>
      </SplitButton>
    </PanelSection>

    <!-- Head and body -->

    <PanelSection title="Content">
      <div class="check-grid">
        <Checkbox
          label="Head"
          :disable="page.react.readOnly"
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
          :disable="page.react.readOnly"
          :model-value="note.react.collab.body.enabled"
          title="Toggle body section"
          @update:model-value="
            (event) => {
              changeProp(event, (selectedNote, value) => {
                selectedNote.react.collab.head.enabled ||=
                  selectedNote.react.numEnabledSections === 1 && !value;
                selectedNote.react.collab.body.enabled = value;
              });

              if (pages.react.tutorialStep === 1) {
                pages.react.tutorialStep++;
              }
            }
          "
        >
          <TutorialTooltip
            v-if="pages.react.isNewUser && pages.react.tutorialStep === 1"
            ref="bodyTooltip"
            pos="bottom"
          >
            <div v-html="bodyTooltipHTML"></div>
          </TutorialTooltip>
        </Checkbox>
      </div>

      <div style="display: flex">
        <DeepBtn
          label="Swap head and body"
          icon="mdi-cached"
          color="primary"
          :disable="page.react.readOnly"
          dense
          style="flex: 1"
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
        />
      </div>
    </PanelSection>

    <template
      v-if="
        page.collab.store.notes[note.id]?.createdAt != null ||
        page.collab.store.notes[note.id]?.editedAt != null ||
        page.collab.store.notes[note.id]?.movedAt != null
      "
    >
      <PanelSection class="meta">
        <div v-if="page.collab.store.notes[note.id]?.createdAt != null">
          <b>Created at: </b>
          <span style="font-size: 13px">
            {{
              new Intl.DateTimeFormat('en', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(page.collab.store.notes[note.id].createdAt!)
            }}
          </span>
        </div>

        <div v-if="page.collab.store.notes[note.id]?.editedAt != null">
          <b>Edited at: </b>
          <span style="font-size: 13px">
            {{
              new Intl.DateTimeFormat('en', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(page.collab.store.notes[note.id].editedAt!)
            }}
          </span>
        </div>

        <div
          v-if="page.collab.store.notes[note.id]?.movedAt != null"
          title="The last time this note was moved between containers"
        >
          <b>Moved at: </b>
          <span style="font-size: 13px">
            {{
              new Intl.DateTimeFormat('en', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(page.collab.store.notes[note.id].movedAt!)
            }}
          </span>
        </div>
      </PanelSection>
    </template>

    <PanelSection>
      <DeepBtn
        label="Copy link to this note"
        icon="mdi-content-copy"
        color="primary"
        @click="
          async () => {
            await setClipboardText(
              `https://deepnotes.app/pages/${page.id}?elem=${note.id}`,
            );

            $q.notify({
              message: 'Copied to clipboard.',
              type: 'positive',
            });
          }
        "
      />

      <DeepBtn
        label="Set as default note style"
        icon="mdi-content-save"
        color="primary"
        title="Set this note as the default note"
        @click="setAsDefault(pages)"
        :disable="page.react.readOnly"
      />
    </PanelSection>

    <!-- Anchor -->

    <PanelSection title="Position">
      <div class="display: flex">
        <div style="flex: 1">
          <TextField
            label="X position"
            :model-value="note.react.collab.pos.x"
            @update:model-value="
              changeProp(parseFloat($event as any), (selectedNote, value) => {
                selectedNote.react.collab.pos.x = isNaN(value) ? 0 : value;
              })
            "
            dense
            :disable="page.react.readOnly"
            :maxlength="25"
          />
        </div>

        <Gap style="width: 8px" />

        <div style="flex: 1">
          <TextField
            label="Y position"
            :model-value="note.react.collab.pos.y"
            @update:model-value="
              changeProp(parseFloat($event as any), (selectedNote, value) => {
                selectedNote.react.collab.pos.y = isNaN(value) ? 0 : value;
              })
            "
            dense
            :disable="page.react.readOnly"
            :maxlength="25"
          />
        </div>
      </div>

      <div class="display: flex">
        <div style="flex: 1">
          <q-select
            label="X anchor"
            :disable="page.react.readOnly"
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
            filled
            dense
            emit-value
            map-options
          />
        </div>

        <Gap style="width: 8px" />

        <div style="flex: 1">
          <q-select
            label="Y anchor"
            :disable="page.react.readOnly"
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
            filled
            dense
            emit-value
            map-options
          />
        </div>
      </div>
    </PanelSection>

    <PanelSection title="Size">
      <div style="display: flex">
        <Combobox
          label="Width"
          :disable="page.react.readOnly"
          :options="[
            { label: 'Auto', value: 'Auto' },
            ...(note.react.collapsing.collapsed
              ? [{ label: 'Minimum', value: 'Minimum' }]
              : []),
          ]"
          :model-value="note.react.collab.width[note.react.sizeProp]"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.width[note.react.sizeProp] = value;
            })
          "
          style="flex: 1; min-width: 0"
        />

        <Gap style="width: 8px" />

        <Combobox
          label="Head height"
          :disable="page.react.readOnly"
          :options="[{ label: 'Auto', value: 'Auto' }]"
          :model-value="note.react.collab.head.height[note.react.sizeProp]"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.head.height[note.react.sizeProp] =
                value;
            })
          "
          style="flex: 1; min-width: 0"
        />
      </div>

      <div style="display: flex">
        <Combobox
          label="Body height"
          :disable="page.react.readOnly"
          :options="[{ label: 'Auto', value: 'Auto' }]"
          :model-value="note.react.collab.body.height[note.react.sizeProp]"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.body.height[note.react.sizeProp] =
                value;
            })
          "
          style="flex: 1; min-width: 0"
        />

        <Gap style="width: 8px" />

        <Combobox
          label="Container height"
          :disable="page.react.readOnly"
          :options="[{ label: 'Auto', value: 'Auto' }]"
          :model-value="note.react.collab.container.height[note.react.sizeProp]"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.container.height[note.react.sizeProp] =
                value;
            })
          "
          style="flex: 1; min-width: 0"
        />
      </div>
    </PanelSection>

    <PanelSection title="Color">
      <Checkbox
        label="Inherit color from parent"
        :disable="page.react.readOnly"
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
        :disable="page.react.readOnly"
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

    <!-- Collapsing -->

    <PanelSection title="Collapsing">
      <div class="check-row">
        <Checkbox
          label="Collapsible"
          class="collapsible-checkbox"
          :disable="page.react.readOnly"
          :model-value="note.react.collab.collapsing.enabled"
          @update:model-value="
            (event) => {
              changeProp(event, (selectedNote, value) => {
                selectedNote.react.collab.collapsing.enabled = value;
              });

              if (pages.react.tutorialStep === 2) {
                pages.react.tutorialStep++;
              }
            }
          "
        >
          <TutorialTooltip
            v-if="pages.react.isNewUser && pages.react.tutorialStep === 2"
            ref="collapsibleTooltip"
            pos="bottom"
          >
            <div v-html="collapsibleTooltipHTML"></div>
          </TutorialTooltip>
        </Checkbox>

        <Checkbox
          label="Collapsed"
          :model-value="note.react.collab.collapsing.collapsed"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.collapsing.collapsed = value;
            })
          "
          :disable="
            page.react.readOnly || !note.react.collab.collapsing.enabled
          "
        />
      </div>

      <div class="check-row">
        <Checkbox
          label="Local collapsing"
          :model-value="note.react.collab.collapsing.localCollapsing"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collab.collapsing.localCollapsing = value;
            })
          "
          :disable="
            page.react.readOnly || !note.react.collab.collapsing.enabled
          "
        />

        <Checkbox
          label="Locally collapsed"
          :model-value="note.react.collapsing.locallyCollapsed"
          @update:model-value="
            changeProp($event, (selectedNote, value) => {
              selectedNote.react.collapsing.locallyCollapsed = value;
            })
          "
          :disable="
            page.react.readOnly ||
            !note.react.collab.collapsing.enabled ||
            !note.react.collab.collapsing.localCollapsing
          "
        />
      </div>
    </PanelSection>

    <NoteContainerProperties />

    <PanelSection
      title="Behavior"
      columns
    >
      <Checkbox
        label="Movable"
        :disable="page.react.readOnly"
        :model-value="note.react.collab.movable"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.movable = value;
          })
        "
      />

      <Checkbox
        label="Resizable"
        :disable="page.react.readOnly"
        :model-value="note.react.collab.resizable"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.resizable = value;
          })
        "
      />

      <Checkbox
        label="Wrap head"
        :disable="page.react.readOnly"
        :model-value="note.react.collab.head.wrap"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.head.wrap = value;
          })
        "
      />

      <Checkbox
        label="Wrap body"
        :disable="page.react.readOnly"
        :model-value="note.react.collab.body.wrap"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.body.wrap = value;
          })
        "
      />

      <Checkbox
        label="Read-only"
        :disable="page.react.readOnly"
        :model-value="note.react.collab.readOnly"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.readOnly = value;
          })
        "
      />
    </PanelSection>

    <NoteExport />
  </div>
</template>

<script setup lang="ts">
import { setClipboardText } from '@stdlib/misc';
import { useIntervalFn } from '@vueuse/core';
import { appRuntime } from 'src/core/app-runtime-state';
import { toColorName } from 'src/features/canvas/colors';
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import { createPageBacklink } from 'src/features/pages/api/backlinks/create';
import { usePages } from 'src/features/pages/use-pages';
import Checkbox from 'src/shared/components/Checkbox.vue';
import ColorPicker from 'src/shared/components/ColorPicker.vue';
import Combobox from 'src/shared/components/Combobox.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import LinkURL from 'src/shared/components/LinkURL.vue';
import SplitButton from 'src/shared/components/SplitButton.vue';
import TextField from 'src/shared/components/TextField.vue';
import TutorialTooltip from 'src/shared/components/TutorialTooltip.vue';
import type { Ref } from 'vue';
import { computed, inject, ref } from 'vue';

import PanelSection from '../PanelSection.vue';
import NoteContainerProperties from './NoteContainerProperties.vue';
import NoteExport from './NoteExport.vue';
import { setAsDefault } from './set-default-note';
import { useNewPageFromNote } from './use-new-page-from-note';

const pages = usePages();

const page = inject<Ref<Page>>('page')!;

const note = computed(() => page.value.activeElem.react.value as PageNote);

const newPageTooltipHTML =
  'Click here to create<br/>a <b>new page</b> through<br/>this note.<br/>';
const bodyTooltipHTML = 'Click here to<br/>enable the <b>note body</b>.';
const collapsibleTooltipHTML =
  'Click here to make<br/>the note <b>collapsible</b>.';

const newPageTooltip = ref<InstanceType<typeof TutorialTooltip>>();
const bodyTooltip = ref<InstanceType<typeof TutorialTooltip>>();
const collapsibleTooltip = ref<InstanceType<typeof TutorialTooltip>>();

useIntervalFn(() => {
  if (pages.react.isNewUser) {
    newPageTooltip.value?.updatePosition();
    bodyTooltip.value?.updatePosition();
    collapsibleTooltip.value?.updatePosition();
  }
}, 1);

function changeProp(value: any, func: (note: PageNote, value: any) => void) {
  page.value.collab.doc.transact(() => {
    for (const selectedNote of page.value.selection.react.notes) {
      func(selectedNote, value);
    }
  });
}

const { createNewPageQuick, showNewPageDialog } = useNewPageFromNote(
  page,
  changeProp,
);
</script>
