<template>
  <!-- One for each place it is opened at: it does not follow the pointer -->
  <DropdownMenuRoot
    :key="`${ui.tableContextMenuPos.x},${ui.tableContextMenuPos.y}`"
    v-model:open="ui.tableContextMenu"
    :modal="false"
  >
    <DropdownMenuTrigger as-child>
      <span
        class="pointer-events-none fixed size-0"
        :style="{
          left: `${ui.tableContextMenuPos.x}px`,
          top: `${ui.tableContextMenuPos.y}px`,
        }"
      ></span>
    </DropdownMenuTrigger>

    <DropdownMenuPortal>
      <!-- Beside the pointer, not under it: letting go of the button that
           opened it would choose the row there -->
      <DropdownMenuContent
        side="right"
        align="start"
        :side-offset="2"
        :collision-padding="8"
        :class="floatingClasses"
        @close-auto-focus="onCloseAutoFocus"
      >
        <DropdownMenuSub
          v-for="group in GROUPS"
          :key="group.label"
        >
          <DropdownMenuSubTrigger :class="itemClasses">
            <AppIcon
              :name="group.icon"
              class="text-muted-foreground"
            />
            <span class="flex-1">{{ group.label }}</span>
            <AppIcon
              name="mdi-chevron-right"
              class="text-muted-foreground"
            />
          </DropdownMenuSubTrigger>

          <DropdownMenuPortal>
            <DropdownMenuSubContent
              :side-offset="4"
              :collision-padding="8"
              :class="floatingClasses"
            >
              <DropdownMenuItem
                v-for="action in group.actions"
                :key="action.label"
                :class="itemClasses"
                @select="format(action.run)"
              >
                <AppIcon
                  :name="action.icon"
                  class="text-muted-foreground"
                />
                {{ action.label }}
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>

        <DropdownMenuItem
          :class="itemClasses"
          @select="format((chain) => chain.deleteTable())"
        >
          <AppIcon
            name="mdi-table-large-remove"
            class="text-muted-foreground"
          />
          Remove table
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>

<script setup lang="ts">
import type { ChainedCommands } from '@tiptap/vue-3';
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from 'reka-ui';
import { uiStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';
import AppIcon from 'src/shared/components/AppIcon.vue';
import { floatingClasses } from 'src/shared/ui/menu/surface';

type Command = (chain: ChainedCommands) => ChainedCommands;

interface Action {
  label: string;
  icon: string;
  run: Command;
}

const GROUPS: { label: string; icon: string; actions: Action[] }[] = [
  {
    label: 'Column',
    icon: 'mdi-table-column',
    actions: [
      {
        label: 'Insert column before',
        icon: 'mdi-table-column-plus-before',
        run: (chain) => chain.addColumnBefore(),
      },
      {
        label: 'Insert column after',
        icon: 'mdi-table-column-plus-after',
        run: (chain) => chain.addColumnAfter(),
      },
      {
        label: 'Remove column',
        icon: 'mdi-table-column-remove',
        run: (chain) => chain.deleteColumn(),
      },
    ],
  },
  {
    label: 'Row',
    icon: 'mdi-table-row',
    actions: [
      {
        label: 'Insert row before',
        icon: 'mdi-table-row-plus-before',
        run: (chain) => chain.addRowBefore(),
      },
      {
        label: 'Insert row after',
        icon: 'mdi-table-row-plus-after',
        run: (chain) => chain.addRowAfter(),
      },
      {
        label: 'Remove row',
        icon: 'mdi-table-row-remove',
        run: (chain) => chain.deleteRow(),
      },
    ],
  },
  {
    label: 'Cells',
    icon: 'mdi-table-merge-cells',
    actions: [
      {
        label: 'Merge cells',
        icon: 'mdi-table-merge-cells',
        run: (chain) => chain.mergeCells(),
      },
      {
        label: 'Split cell',
        icon: 'mdi-table-split-cell',
        run: (chain) => chain.splitCell(),
      },
    ],
  },
];

const itemClasses =
  'flex min-h-8 cursor-pointer items-center gap-3 rounded-md px-2 py-1 text-sm/normal outline-none select-none data-highlighted:bg-hover data-[state=open]:bg-hover';

const pages = usePages();
const ui = uiStore();

function format(run: Command) {
  const editor = pages.page?.editing.editor;

  if (editor != null) {
    run(editor.chain().focus()).run();
  }
}

// Back to the text, not to the invisible trigger
function onCloseAutoFocus(event: Event) {
  event.preventDefault();

  pages.page?.editing.editor?.commands.focus();
}
</script>
