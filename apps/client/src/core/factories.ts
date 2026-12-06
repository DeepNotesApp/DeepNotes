import type { ClassType } from '@stdlib/misc';
import { once } from 'lodash';

import { PageArrow } from '../features/canvas/arrows/arrow';
import { PageArrowCreation } from '../features/canvas/arrows/arrow-creation';
import { PageArrows } from '../features/canvas/arrows/arrows';
import { PageCamera } from '../features/canvas/camera/camera';
import { PagePanning } from '../features/canvas/camera/panning';
import { PagePinching } from '../features/canvas/camera/pinching';
import { PageZooming } from '../features/canvas/camera/zooming';
import { PageCollab } from '../features/canvas/collab/collab';
import { PagePresence } from '../features/canvas/collab/presence';
import { PageWebsocket } from '../features/canvas/collab/websocket';
import { PageClipboard } from '../features/canvas/elems/clipboard';
import { PageDeleting } from '../features/canvas/elems/deleting';
import { PageEditing } from '../features/canvas/elems/editing';
import { PageElems } from '../features/canvas/elems/elems';
import { PageFindAndReplace } from '../features/canvas/elems/find-and-replace';
import { NoteAligning } from '../features/canvas/notes/aligning';
import { NoteCloning } from '../features/canvas/notes/cloning';
import { NoteDragging } from '../features/canvas/notes/dragging';
import { NoteDropping } from '../features/canvas/notes/dropping';
import { PageNote } from '../features/canvas/notes/note';
import { PageNotes } from '../features/canvas/notes/notes';
import { NoteResizing } from '../features/canvas/notes/resizing';
import { Page } from '../features/canvas/page';
import { PageRegions } from '../features/canvas/regions/regions';
import { PageActiveElem } from '../features/canvas/selection/active-elem';
import { PageActiveRegion } from '../features/canvas/selection/active-region';
import { PageBoxSelection } from '../features/canvas/selection/box-selection';
import { PageClickSelection } from '../features/canvas/selection/click-selection';
import { PageSelection } from '../features/canvas/selection/selection';
import { Serialization } from '../features/canvas/serialization';
import { PagePos } from '../features/canvas/space/pos';
import { PageRects } from '../features/canvas/space/rects';
import { PageSizes } from '../features/canvas/space/sizes';
import { PageUndoRedo } from '../features/canvas/undo-redo';
import { PageCache } from '../features/pages/page-cache';
import { Pages } from '../features/pages/pages';

export type FactoryFunc<T extends abstract new (...args: any) => any> = (
  ...params: [Omit<ConstructorParameters<T>[0], 'factories'>]
) => InstanceType<T>;

const makeFactory = <T extends ClassType>(
  classType: T,
): FactoryFunc<typeof classType> =>
  ((args: any) => new classType({ factories: factories(), ...args })) as any;

export const factories = once(() => ({
  Pages: makeFactory(Pages),

  Serialization: makeFactory(Serialization),
  PageCache: makeFactory(PageCache),

  Page: makeFactory(Page),

  PageCollab: makeFactory(PageCollab),
  PagePresence: makeFactory(PagePresence),
  PageWebsocket: makeFactory(PageWebsocket()),

  PageUndoRedo: makeFactory(PageUndoRedo),

  PagePos: makeFactory(PagePos),
  PageRects: makeFactory(PageRects),
  PageSizes: makeFactory(PageSizes),

  PageCamera: makeFactory(PageCamera),
  PagePanning: makeFactory(PagePanning),
  PageZooming: makeFactory(PageZooming),
  PagePinching: makeFactory(PagePinching),

  PageSelection: makeFactory(PageSelection),
  PageActiveElem: makeFactory(PageActiveElem),
  PageActiveRegion: makeFactory(PageActiveRegion),
  PageClickSelection: makeFactory(PageClickSelection),
  PageBoxSelection: makeFactory(PageBoxSelection),

  PageRegions: makeFactory(PageRegions),

  PageElems: makeFactory(PageElems),
  PageDeleting: makeFactory(PageDeleting),
  PageClipboard: makeFactory(PageClipboard),
  PageEditing: makeFactory(PageEditing),
  PageFindAndReplace: makeFactory(PageFindAndReplace),

  PageNotes: makeFactory(PageNotes),
  PageNoteDragging: makeFactory(NoteDragging),
  PageNoteDropping: makeFactory(NoteDropping),
  PageNoteCloning: makeFactory(NoteCloning),
  PageNoteResizing: makeFactory(NoteResizing),
  PageNoteAligning: makeFactory(NoteAligning),
  PageNote: makeFactory(PageNote),

  PageArrows: makeFactory(PageArrows),
  PageArrowCreation: makeFactory(PageArrowCreation),
  PageArrow: makeFactory(PageArrow()),
}));

export type Factories = ReturnType<typeof factories>;
