import { appRuntime } from 'src/core/app-runtime-state';
import { $quasar } from 'src/core/helpers';
import type { Page } from 'src/features/canvas/page';
import { unsetNode } from 'src/features/text-editor/utils';
import { getAltKeyName, getCtrlKeyName } from 'src/shared/utils/misc';

import InsertImageDialog from './InsertImageDialog.vue';
import InsertLinkDialog from './InsertLinkDialog.vue';

// What the main toolbar offers, as data. Which of it fits is decided by
// toolbar-layout.ts, how it looks by ToolbarContent.vue.

export type ToolbarButton = {
  tooltip: string;
  icon: string;
  style?: Record<string, string>;
  disable?: (page: Page) => boolean;
  click: (page: Page) => void;
};
export type ToolbarButtonSubgroup = ToolbarButton[];

export type ToolbarButtonGroup = {
  tooltip: string;
  icon: string;
  subgroups: ToolbarButtonSubgroup[];
};

export const toolbarGroups: ToolbarButtonGroup[] = [
  {
    tooltip: 'Basic',
    icon: 'mdi-hammer-wrench',
    subgroups: [
      [
        {
          tooltip: `Cut\n(${getCtrlKeyName()} + X)`,
          icon: 'mdi-content-cut',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.selection.cut(),
        },
        {
          tooltip: `Copy\n(${getCtrlKeyName()} + C)`,
          icon: 'mdi-content-copy',
          disable: (page: Page) => !page.activeElem.react.exists,
          click: (page: Page) => page.selection.copy(),
        },
        {
          tooltip: `Paste\n(${getCtrlKeyName()} + V)`,
          icon: 'mdi-content-paste',
          disable: (page: Page) => page.react.readOnly,
          click: (page: Page) => page.selection.paste(),
        },
        {
          tooltip: `Duplicate\n(${getCtrlKeyName()} + D)`,
          icon: 'mdi-content-duplicate',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.cloning.perform(),
        },
      ],
      [
        {
          tooltip: `Select all\n(${getCtrlKeyName()} + A)`,
          icon: 'mdi-select-all',
          click: (page: Page) => page.selection.selectAll(),
        },
        {
          tooltip: 'Delete\n(Del)',
          icon: 'mdi-delete-outline',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.deleting.perform(),
        },
      ],
    ],
  },
  {
    tooltip: 'Formatting',
    icon: 'mdi-format-color-text',
    subgroups: [
      [
        {
          tooltip: `Bold\n(${getCtrlKeyName()} + B)`,
          icon: 'mdi-format-bold',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.selection.toggleMark('bold'),
        },
        {
          tooltip: `Italic\n(${getCtrlKeyName()} + I)`,
          icon: 'mdi-format-italic',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.selection.toggleMark('italic'),
        },
        {
          tooltip: `Strikethrough\n(${getCtrlKeyName()} + Shift + X)`,
          icon: 'mdi-format-strikethrough',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.selection.toggleMark('strike'),
        },
        {
          tooltip: `Underline\n(${getCtrlKeyName()} + U)`,
          icon: 'mdi-format-underline',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.selection.toggleMark('underline'),
        },
        {
          tooltip: `Clear formatting\n(${getCtrlKeyName()} + Space)`,
          icon: 'mdi-format-clear',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) =>
              chain.clearNodes().unsetAllMarks(),
            ),
        },
      ],
      [
        {
          tooltip: `Align left\n(${getCtrlKeyName()} + Shift + L)`,
          icon: 'mdi-format-align-left',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.setTextAlign('left')),
        },
        {
          tooltip: `Align center\n(${getCtrlKeyName()} + Shift + E)`,
          icon: 'mdi-format-align-center',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.setTextAlign('center')),
        },
        {
          tooltip: `Align right\n(${getCtrlKeyName()} + Shift + R)`,
          icon: 'mdi-format-align-right',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.setTextAlign('right')),
        },
        {
          tooltip: `Justify\n(${getCtrlKeyName()} + Shift + J)`,
          icon: 'mdi-format-align-justify',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.setTextAlign('justify')),
        },
        {
          tooltip: `Highlight\n(${getCtrlKeyName()} + Shift + H)`,
          icon: 'mdi-marker',
          style: { 'padding-top': '1px' },
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.toggleHighlight()),
        },
      ],
      [
        {
          tooltip: `Subscript\n(${getCtrlKeyName()} + ,)`,
          icon: 'mdi-format-subscript',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.selection.toggleMark('subscript'),
        },
        {
          tooltip: `Superscript\n(${getCtrlKeyName()} + .)`,
          icon: 'mdi-format-superscript',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.selection.toggleMark('superscript'),
        },
        {
          tooltip: `Insert link\n(${getCtrlKeyName()} + K)`,
          icon: 'mdi-link',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (_page: Page) =>
            $quasar().dialog({ component: InsertLinkDialog }),
        },
        {
          tooltip: `Remove link\n(${getCtrlKeyName()} + Shift + K)`,
          icon: 'mdi-link-off',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.unsetMark('link')),
        },
        {
          tooltip: `Code\n(${getCtrlKeyName()} + E)`,
          icon: 'mdi-code-tags',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.selection.toggleMark('code'),
        },
      ],
      [
        {
          tooltip: `Heading 1\n(${getAltKeyName()} + 1)`,
          icon: 'mdi-format-header-1',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.toggleNode('heading', { level: 1 }),
        },
        {
          tooltip: `Heading 2\n(${getAltKeyName()} + 2)`,
          icon: 'mdi-format-header-2',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.toggleNode('heading', { level: 2 }),
        },
        {
          tooltip: `Heading 3\n(${getAltKeyName()} + 3)`,
          icon: 'mdi-format-header-3',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.toggleNode('heading', { level: 3 }),
        },
        {
          tooltip: `Remove heading\n(${getAltKeyName()} + 0)`,
          icon: 'mdi-format-header-pound',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain, editor) =>
              unsetNode(appRuntime.tiptap(), editor, chain, 'heading'),
            ),
        },
      ],
    ],
  },
  {
    tooltip: 'Objects',
    icon: 'mdi-format-list-numbered',
    subgroups: [
      [
        {
          tooltip: `Ordered list\n(${getCtrlKeyName()} + Shift + 7)`,
          icon: 'mdi-format-list-numbered',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.toggleOrderedList()),
        },
        {
          tooltip: `Bullet list\n(${getCtrlKeyName()} + Shift + 8)`,
          icon: 'mdi-format-list-bulleted',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.toggleBulletList()),
        },
        {
          tooltip: `Checklist\n(${getCtrlKeyName()} + Shift + 9)`,
          icon: 'mdi-checkbox-marked-outline',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.toggleTaskList()),
        },
        {
          tooltip: `Inline math\n(${getCtrlKeyName()} + M)`,
          icon: 'mdi-sigma-lower',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.addInlineMath()),
        },
        {
          tooltip: `Math block\n(${getCtrlKeyName()} + Shift + M)`,
          icon: 'mdi-sigma',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.addMathBlock()),
        },
      ],
      [
        {
          tooltip: `Blockquote\n(${getAltKeyName()} + Shift + Q)`,
          icon: 'mdi-format-quote-close',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.toggleBlockquote()),
        },
        {
          tooltip: `Codeblock\n(${getAltKeyName()} + Shift + C)`,
          icon: 'mdi-code-braces',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) =>
            page.selection.format((chain) => chain.toggleCodeBlock()),
        },
        {
          tooltip: `Rule\n(${getAltKeyName()} + Shift + R)`,
          icon: 'mdi-minus',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.setHorizontalRule()),
        },
        {
          tooltip: `Image\n(${getAltKeyName()} + Shift + I)`,
          icon: 'mdi-image',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (_page: Page) =>
            $quasar().dialog({ component: InsertImageDialog }),
        },
        {
          tooltip: `YouTube video\n(${getAltKeyName()} + Shift + Y)`,
          icon: 'mdi-youtube',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            $quasar()
              .dialog({
                title: 'Insert YouTube video',
                message: 'Enter the video URL:',

                prompt: {
                  type: 'url',
                  model: '',
                  filled: true,
                },
                color: 'primary',

                cancel: { flat: true, color: 'negative' },

                focus: 'cancel',
              })
              .onOk((url: string) =>
                page.selection.format((chain) =>
                  chain.setYoutubeVideo({
                    src: url,
                  }),
                ),
              ),
        },
      ],
      [
        {
          tooltip: `Insert table\n(${getAltKeyName()} + Shift + T)`,
          icon: 'mdi-table-large-plus',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) =>
              chain.insertTable({
                rows: 3,
                cols: 3,
                withHeaderRow: false,
              }),
            ),
        },
        {
          tooltip: 'Remove table',
          icon: 'mdi-table-large-remove',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.deleteTable()),
        },
        {
          tooltip: 'Insert column before',
          icon: 'mdi-table-column-plus-before',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.addColumnBefore()),
        },
        {
          tooltip: 'Insert column after',
          icon: 'mdi-table-column-plus-after',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.addColumnAfter()),
        },
        {
          tooltip: 'Remove column',
          icon: 'mdi-table-column-remove',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.deleteColumn()),
        },
      ],
      [
        {
          tooltip: 'Merge cells',
          icon: 'mdi-table-merge-cells',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.mergeCells()),
        },
        {
          tooltip: 'Split cell',
          icon: 'mdi-table-split-cell',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.splitCell()),
        },
        {
          tooltip: 'Insert row before',
          icon: 'mdi-table-row-plus-before',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.addRowBefore()),
        },
        {
          tooltip: 'Insert row after',
          icon: 'mdi-table-row-plus-after',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.addRowAfter()),
        },
        {
          tooltip: 'Remove row',
          icon: 'mdi-table-row-remove',
          disable: (page: Page) =>
            page.react.readOnly || !page.editing.react.active,
          click: (page: Page) =>
            page.selection.format((chain) => chain.deleteRow()),
        },
      ],
    ],
  },
  {
    tooltip: 'Alignment',
    icon: 'mdi-align-horizontal-left',
    subgroups: [
      [
        {
          tooltip: 'Align left',
          icon: 'mdi-align-horizontal-left',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.aligning.alignLeft(),
        },
        {
          tooltip: 'Align center',
          icon: 'mdi-align-horizontal-center',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.aligning.alignCenterHorizontal(),
        },
        {
          tooltip: 'Align right',
          icon: 'mdi-align-horizontal-right',
          disable: (page: Page) =>
            page.react.readOnly || !page.activeElem.react.exists,
          click: (page: Page) => page.aligning.alignRight(),
        },
      ],
      [
        {
          tooltip: 'Align top',
          icon: 'mdi-align-vertical-top',
          disable: (page: Page) =>
            page.react.readOnly || page.selection.react.notes.length < 2,
          click: (page: Page) => page.aligning.alignTop(),
        },
        {
          tooltip: 'Center vertically',
          icon: 'mdi-align-vertical-center',
          disable: (page: Page) =>
            page.react.readOnly || page.selection.react.notes.length < 2,
          click: (page: Page) => page.aligning.alignCenterVertical(),
        },
        {
          tooltip: 'Align bottom',
          icon: 'mdi-align-vertical-bottom',
          disable: (page: Page) =>
            page.react.readOnly || page.selection.react.notes.length < 2,
          click: (page: Page) => page.aligning.alignBottom(),
        },
      ],
    ],
  },
];
