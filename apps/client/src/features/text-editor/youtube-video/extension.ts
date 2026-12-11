import { nodePasteRule } from '@tiptap/core';
import Youtube from '@tiptap/extension-youtube';
import { VueNodeViewRenderer } from '@tiptap/vue-3';

import NodeView from './NodeView.vue';
import { frameSize, getYoutubeEmbedUrl, parseYoutubeUrl } from './utils';

/**
 * The library's node, with every way in or out going through `utils.ts`: the
 * library itself keeps any address that contains `/embed/` once its own pattern
 * matches, and loads what it stores.
 */
export const YoutubeVideoExtension = Youtube.extend({
  addAttributes() {
    return {
      ...this.parent?.(),

      width: {
        default: undefined,
        renderHTML: (attribs) => ({
          width: attribs.width,
        }),
      },
      height: {
        default: undefined,
        renderHTML: (attribs) => ({
          height: attribs.height,
        }),
      },
    };
  },

  // Pasted and imported HTML
  parseHTML() {
    return [
      {
        tag: 'div[data-youtube-video] iframe',
        getAttrs: (element) =>
          parseYoutubeUrl((element as HTMLElement).getAttribute('src')) == null
            ? false
            : null,
      },
    ];
  },

  // Copied and exported HTML
  renderHTML({ node }) {
    const src = getYoutubeEmbedUrl(node.attrs.src, node.attrs.start);

    if (src == null) {
      return ['div', { 'data-youtube-video': '' }];
    }

    return [
      'div',
      { 'data-youtube-video': '' },
      [
        'iframe',
        {
          src,
          width: frameSize(node.attrs.width),
          height: frameSize(node.attrs.height),
          allowfullscreen: 'true',
        },
      ],
    ];
  },

  addCommands() {
    return {
      setYoutubeVideo:
        (options) =>
        ({ commands }) =>
          parseYoutubeUrl(options.src) != null &&
          commands.insertContent({ type: this.name, attrs: options }),
    };
  },

  // A pasted address becomes a video, when it is the whole of the pasted text
  addPasteRules() {
    return [
      nodePasteRule({
        find: (text) =>
          !/\s/.test(text) && parseYoutubeUrl(text) != null
            ? [{ index: 0, text }]
            : [],
        type: this.type,
        getAttributes: (match) => ({ src: match[0] }),
      }),
    ];
  },

  addNodeView() {
    return VueNodeViewRenderer(NodeView);
  },
}).configure({
  inline: true,
});
