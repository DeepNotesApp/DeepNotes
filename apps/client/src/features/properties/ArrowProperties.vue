<template>
  <div>
    <PanelSection
      title="Anchors"
      columns
    >
      <SelectField
        label="Source anchor"
        :disabled="page.readOnly"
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
      />
      <SelectField
        label="Target anchor"
        :disabled="page.readOnly"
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
      />
    </PanelSection>

    <PanelSection
      title="Heads"
      columns
    >
      <SelectField
        label="Source head"
        :disabled="page.readOnly"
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
      />
      <SelectField
        label="Target head"
        :disabled="page.readOnly"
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
      />
      <div class="col-span-2 grid">
        <PanelButton
          icon="mdi-cached"
          @click="swapArrowheads"
        >
          Swap arrowheads
        </PanelButton>
      </div>
    </PanelSection>

    <PanelSection
      title="Body"
      columns
    >
      <SelectField
        label="Body type"
        :disabled="page.readOnly"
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
      />
      <SelectField
        label="Body style"
        :disabled="page.readOnly"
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
      />
    </PanelSection>

    <PanelSection title="Color">
      <ColorPicker
        type="arrows"
        :model-value="toColorName(arrow.react.collab.color)"
        :disabled="page.readOnly"
        @select="
          changeProp($event, (arrow, value) => {
            arrow.react.collab.color = value;
          })
        "
      />
    </PanelSection>

    <PanelSection title="Arrow">
      <PanelButton
        icon="mdi-content-copy"
        @click="
          async () => {
            await setClipboardText(
              `https://deepnotes.app/pages/${page.id}?elem=${arrow.id}`,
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
        :disabled="page.readOnly"
        @click="setAsDefault()"
      >
        Set as default arrow style
      </PanelButton>
    </PanelSection>

    <PanelDates
      :dates="[
        {
          label: 'Created',
          value: page.collab.store.arrows[arrow.id]?.createdAt,
        },
        {
          label: 'Edited',
          value: page.collab.store.arrows[arrow.id]?.editedAt,
        },
      ]"
    />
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
import SelectField from 'src/shared/ui/form/SelectField.vue';
import { showToast } from 'src/shared/ui/toast';
import { toColorName } from 'src/shared/utils/colors';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed } from 'vue';
import { yXmlFragmentToProsemirrorJSON } from 'y-prosemirror';

import PanelButton from './PanelButton.vue';
import PanelDates from './PanelDates.vue';
import PanelSection from './PanelSection.vue';

const pages = usePages();

const page = injectStrict<Ref<Page>>('page');

const arrow = computed(() => page.value.activeElem.value as PageArrow);

function changeProp<T>(value: T, func: (arrow: PageArrow, value: T) => void) {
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

    showToast({
      message: 'Default arrow updated.',
      type: 'positive',
    });
  } catch (error) {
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
