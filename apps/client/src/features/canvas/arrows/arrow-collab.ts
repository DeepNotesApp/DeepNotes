import { Y } from '@syncedstore/core';
import { once } from 'lodash';
import { z } from 'src/shared/utils/zod';

import { IElemCollab } from '../elems/elem';

/** What a document keeps of an arrow. */
export const IArrowCollab = once(() =>
  IElemCollab().extend({
    source: z.string().default(''),
    target: z.string().default(''),

    sourceAnchor: z
      .object({
        x: z.number(),
        y: z.number(),
      })
      .nullable()
      .default(null),
    targetAnchor: z
      .object({
        x: z.number(),
        y: z.number(),
      })
      .nullable()
      .default(null),

    sourceHead: z.string().default('none'),
    targetHead: z.string().default('open'),

    bodyType: z.string().default('curve'),
    bodyStyle: z.string().default('solid'),

    label: z.any().default(() => {
      const fragment = new Y.XmlFragment();

      const paragraph = new Y.XmlElement('paragraph');

      paragraph.insert(0, [new Y.XmlText('')]);

      fragment.insert(0, [paragraph]);

      return fragment;
    }) as z.ZodType<Y.XmlFragment>,

    color: z.string().default('grey'),

    readOnly: z.boolean().default(false),

    createdAt: z.number().nullable().default(null),
    editedAt: z.number().nullable().default(null),
  }),
);
export type IArrowCollabInput = z.input<ReturnType<typeof IArrowCollab>>;
export type IArrowCollabOutput = z.output<ReturnType<typeof IArrowCollab>>;

export const IArrowCollabDefault = once(() => IArrowCollab().parse({}));
