<template>
  <q-menu
    :target="false"
    v-model="ui.tableContextMenu"
    style="visibility: visible"
    :style="{
      left: `${ui.tableContextMenuPos.x}px`,
      top: `${ui.tableContextMenuPos.y}px`,
    }"
  >
    <div>
      <q-menu-hover #default="{ activatorAttr, menuAttr }">
        <ListItem
          v-bind="activatorAttr"
          clickable
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-table-column" />
          </ListItemSection>
          <ListItemSection>Column</ListItemSection>
          <ListItemSection side>
            <AppIcon name="mdi-chevron-right" />
          </ListItemSection>

          <q-menu
            v-bind="menuAttr"
            anchor="top end"
            self="top start"
            auto-close
          >
            <div>
              <ListItem
                clickable
                @click="format((chain) => chain.addColumnBefore())"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-table-column-plus-before" />
                </ListItemSection>
                <ListItemSection>Insert column before</ListItemSection>
              </ListItem>

              <ListItem
                clickable
                @click="format((chain) => chain.addColumnAfter())"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-table-column-plus-after" />
                </ListItemSection>
                <ListItemSection>Insert column after</ListItemSection>
              </ListItem>

              <ListItem
                clickable
                @click="format((chain) => chain.deleteColumn())"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-table-column-remove" />
                </ListItemSection>
                <ListItemSection>Remove column</ListItemSection>
              </ListItem>
            </div>
          </q-menu>
        </ListItem>
      </q-menu-hover>

      <q-menu-hover #default="{ activatorAttr, menuAttr }">
        <ListItem
          v-bind="activatorAttr"
          clickable
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-table-row" />
          </ListItemSection>
          <ListItemSection>Row</ListItemSection>
          <ListItemSection side>
            <AppIcon name="mdi-chevron-right" />
          </ListItemSection>

          <q-menu
            v-bind="menuAttr"
            anchor="top end"
            self="top start"
            auto-close
          >
            <div>
              <ListItem
                clickable
                @click="format((chain) => chain.addRowBefore())"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-table-row-plus-before" />
                </ListItemSection>
                <ListItemSection>Insert row before</ListItemSection>
              </ListItem>

              <ListItem
                clickable
                @click="format((chain) => chain.addRowAfter())"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-table-row-plus-after" />
                </ListItemSection>
                <ListItemSection>Insert row after</ListItemSection>
              </ListItem>

              <ListItem
                clickable
                @click="format((chain) => chain.deleteRow())"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-table-row-remove" />
                </ListItemSection>
                <ListItemSection>Remove row</ListItemSection>
              </ListItem>
            </div>
          </q-menu>
        </ListItem>
      </q-menu-hover>

      <q-menu-hover #default="{ activatorAttr, menuAttr }">
        <ListItem
          v-bind="activatorAttr"
          clickable
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-table-merge-cells" />
          </ListItemSection>
          <ListItemSection>Cells</ListItemSection>
          <ListItemSection side>
            <AppIcon name="mdi-chevron-right" />
          </ListItemSection>

          <q-menu
            v-bind="menuAttr"
            anchor="top end"
            self="top start"
            auto-close
          >
            <div>
              <ListItem
                clickable
                @click="format((chain) => chain.mergeCells())"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-table-merge-cells" />
                </ListItemSection>
                <ListItemSection>Merge cells</ListItemSection>
              </ListItem>

              <ListItem
                clickable
                @click="format((chain) => chain.splitCell())"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-table-split-cell" />
                </ListItemSection>
                <ListItemSection>Split cell</ListItemSection>
              </ListItem>
            </div>
          </q-menu>
        </ListItem>
      </q-menu-hover>

      <ListItem
        clickable
        v-close-popup
        @click="format((chain) => chain.deleteTable())"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-table-large-remove" />
        </ListItemSection>
        <ListItemSection>Remove table</ListItemSection>
      </ListItem>
    </div>
  </q-menu>
</template>

<script setup lang="ts">
import type { ChainedCommands } from '@tiptap/vue-3';
import { uiStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import QMenuHover from 'src/shared/components/QMenuHover.vue';

const pages = usePages();
const ui = uiStore();

function format(func: (chain: ChainedCommands) => ChainedCommands) {
  const editor = pages.page?.editing.editor;

  if (editor == null) {
    return;
  }

  func(editor.chain().focus()).run();
}
</script>
