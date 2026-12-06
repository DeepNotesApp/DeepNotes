<template>
  <div>
    <PanelSection title="Anchors">
      <div style="display: flex">
        <div style="flex: 1">
          <q-select
            label="Source anchor"
            :disable="page.readOnly"
            :model-value="JSON.stringify(arrow.react.collab.sourceAnchor)"
            :options="[
              { label: 'Auto', value: 'null' },
              { label: 'Left', value: JSON.stringify({ x: -1, y: 0 }) },
              { label: 'Top', value: JSON.stringify({ x: 0, y: -1 }) },
              { label: 'Right', value: JSON.stringify({ x: 1, y: 0 }) },
              { label: 'Bottom', value: JSON.stringify({ x: 0, y: 1 }) },
            ]"
            @update:model-value="
              changeProp($event, (selectedArrow, value) => {
                selectedArrow.react.collab.sourceAnchor = JSON.parse(value);
              })
            "
            filled
            dense
            emit-value
            map-options
          />
        </div>

        <Gap style="width: 8px" />

        <div style="flex: 1">
          <q-select
            label="Target anchor"
            :disable="page.readOnly"
            :model-value="JSON.stringify(arrow.react.collab.targetAnchor)"
            :options="[
              { label: 'Auto', value: 'null' },
              { label: 'Left', value: JSON.stringify({ x: -1, y: 0 }) },
              { label: 'Top', value: JSON.stringify({ x: 0, y: -1 }) },
              { label: 'Right', value: JSON.stringify({ x: 1, y: 0 }) },
              { label: 'Bottom', value: JSON.stringify({ x: 0, y: 1 }) },
            ]"
            @update:model-value="
              changeProp($event, (selectedArrow, value) => {
                selectedArrow.react.collab.targetAnchor = JSON.parse(value);
              })
            "
            filled
            dense
            emit-value
            map-options
          />
        </div>
      </div>
    </PanelSection>

    <PanelSection title="Heads">
      <div style="display: flex">
        <div style="flex: 1">
          <q-select
            label="Source head"
            :disable="page.readOnly"
            :model-value="arrow.react.collab.sourceHead"
            :options="[
              { label: 'None', value: 'none' },
              { label: 'Open', value: 'open' },
            ]"
            @update:model-value="
              changeProp($event, (selectedArrow, value) => {
                selectedArrow.react.collab.sourceHead = value;
              })
            "
            filled
            dense
            emit-value
            map-options
          />
        </div>

        <Gap style="width: 8px" />

        <div style="flex: 1">
          <q-select
            label="Target head"
            :disable="page.readOnly"
            :model-value="arrow.react.collab.targetHead"
            :options="[
              { label: 'None', value: 'none' },
              { label: 'Open', value: 'open' },
            ]"
            @update:model-value="
              changeProp($event, (selectedArrow, value) => {
                selectedArrow.react.collab.targetHead = value;
              })
            "
            filled
            dense
            emit-value
            map-options
          />
        </div>
      </div>

      <DeepBtn
        label="Swap arrowheads"
        icon="mdi-cached"
        color="primary"
        @click="swapArrowheads"
      />
    </PanelSection>

    <PanelSection title="Body">
      <div style="display: flex">
        <div style="flex: 1">
          <q-select
            label="Body type"
            :disable="page.readOnly"
            :model-value="arrow.react.collab.bodyType"
            :options="[
              { label: 'Curve', value: 'curve' },
              { label: 'Line', value: 'line' },
            ]"
            @update:model-value="
              changeProp($event, (selectedArrow, value) => {
                selectedArrow.react.collab.bodyType = value;
              })
            "
            filled
            dense
            emit-value
            map-options
          />
        </div>

        <Gap style="width: 8px" />

        <div style="flex: 1">
          <q-select
            label="Body style"
            :disable="page.readOnly"
            :model-value="arrow.react.collab.bodyStyle"
            :options="[
              { label: 'Solid', value: 'solid' },
              { label: 'Dashed', value: 'dashed' },
            ]"
            @update:model-value="
              changeProp($event, (selectedArrow, value) => {
                selectedArrow.react.collab.bodyStyle = value;
              })
            "
            filled
            dense
            emit-value
            map-options
          />
        </div>
      </div>
    </PanelSection>

    <PanelSection title="Color">
      <ColorPicker
        type="arrows"
        :model-value="toColorName(arrow.react.collab.color)"
        :disable="page.readOnly"
        @select="
          changeProp($event, (arrow, value) => {
            arrow.react.collab.color = value;
          })
        "
      />
    </PanelSection>

    <PanelSection>
      <DeepBtn
        label="Copy link to this arrow"
        icon="mdi-content-copy"
        color="primary"
        @click="
          async () => {
            await setClipboardText(
              `https://deepnotes.app/pages/${page.id}?elem=${arrow.id}`,
            );

            $q.notify({
              message: 'Copied to clipboard.',
              type: 'positive',
            });
          }
        "
      />

      <DeepBtn
        label="Set as default arrow style"
        icon="mdi-content-save"
        color="primary"
        :disable="page.readOnly"
        @click="setAsDefault()"
      />
    </PanelSection>

    <template
      v-if="
        page.collab.store.arrows[arrow.id]?.createdAt != null ||
        page.collab.store.arrows[arrow.id]?.editedAt != null
      "
    >
      <PanelSection class="meta">
        <div v-if="page.collab.store.arrows[arrow.id]?.createdAt != null">
          <b>Created at: </b>
          <span style="font-size: 13px">
            {{
              new Intl.DateTimeFormat('en', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(page.collab.store.arrows[arrow.id].createdAt!)
            }}
          </span>
        </div>

        <div v-if="page.collab.store.arrows[arrow.id]?.editedAt != null">
          <b>Edited at: </b>
          <span style="font-size: 13px">
            {{
              new Intl.DateTimeFormat('en', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(page.collab.store.arrows[arrow.id].editedAt!)
            }}
          </span>
        </div>
      </PanelSection>
    </template>
  </div>
</template>

<script setup lang="ts">
import { cipherContext } from '@deeplib/misc';
import { setClipboardText } from '@stdlib/misc';
import { pack } from 'msgpackr';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { userSession } from 'src/core/user-session';
import type { PageArrow } from 'src/features/canvas/arrows/arrow';
import type { Page } from 'src/features/canvas/page';
import type { ISerialArrowInput } from 'src/features/canvas/serial-format';
import { ISerialArrow } from 'src/features/canvas/serial-format';
import { usePages } from 'src/features/pages/use-pages';
import ColorPicker from 'src/shared/components/ColorPicker.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { toColorName } from 'src/shared/utils/colors';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed } from 'vue';
import { yXmlFragmentToProsemirrorJSON } from 'y-prosemirror';

import PanelSection from './PanelSection.vue';

const pages = usePages();

const page = injectStrict<Ref<Page>>('page');

const arrow = computed(() => page.value.activeElem.value as PageArrow);

function changeProp(value: any, func: (arrow: PageArrow, value: any) => void) {
  page.value.collab.doc.transact(() => {
    for (const arrow of page.value.selection.arrows) {
      func(arrow, value);
    }
  });
}

async function setAsDefault() {
  try {
    const serialArrow = ISerialArrow().parse({
      ...arrow.value.react.collab,

      source: 0,
      target: 0,

      label: yXmlFragmentToProsemirrorJSON(arrow.value.react.collab.label),
    } as ISerialArrowInput);

    pages.defaultArrow = serialArrow;

    await trpcClient.users.pages.setEncryptedDefaultArrow.mutate(
      userSession.symmetricKeyring.encrypt(pack(serialArrow), {
        padding: true,
        associatedData: cipherContext('UserDefaultArrow', {
          userId: authStore().userId,
        }),
      }),
    );

    $quasar().notify({
      message: 'Default arrow updated.',
      type: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}

function swapArrowheads() {
  changeProp(null, (selectedArrow) => {
    const sourceHead = selectedArrow.react.collab.sourceHead;

    selectedArrow.react.collab.sourceHead =
      selectedArrow.react.collab.targetHead;

    selectedArrow.react.collab.targetHead = sourceHead;
  });
}
</script>
