# Canvas

A page is an infinite canvas holding **notes** and **arrows**. Pan and zoom freely. Only the canvas (and the image lightbox) zooms: the browser never zooms the page itself, on any route, public pages included (the maintainer's choice; `test/viewport.spec.ts`). Everything on it is edited live by every connected editor ([groups.md](groups.md)).

## Notes

- A note has a **head** and a **body** (rich text each; the body is off by default). Either can be turned off or swapped.
- Rich text: bold, italic, underline, strike, sub/superscript, highlight, inline code and code blocks, headings 1–3, ordered/bullet/task lists, tables, links, text alignment, images, YouTube embeds, inline and block math.
- Position is free; a note has an anchor (which point of the note sits at its position), width and head/body/container heights (Auto or fixed). Notes can be locked: not movable, not resizable, read-only.
- Twelve colors (grey, red, brown, orange, yellow, green, teal, sky, blue, violet, purple, pink), light and dark themes. A note can inherit its parent's color.
- A note can **link to a page**; that is how pages connect ([pages.md](pages.md)).
- A note's size, style and colors can be saved as the default for new notes; arrows likewise.

## Containers (nesting)

Any note can be a **container** holding other notes and arrows, to any depth. Layout options: vertical or horizontal stacking, or free (spatial) placement; wrap; stretch children; force color inheritance. Notes are dragged in and out of containers.

A note can be **collapsible**: collapsed hides the body or container contents (the flashcard and outline pattern). Collapsing can be shared, or local to each viewer.

## Arrows

Connect two notes, or hang loose from one. Curve or line; solid or dashed; open head or none on each end; each end anchored automatically or to the left/top/right/bottom; twelve colors; an optional text label. An arrow can go from a note back to itself: it is drawn as a loop around a corner of the note (always a curve), out of the right side and into the top unless an end is anchored.

## Editing aids

Fit to screen frames the selection, or else the whole page, in the part of the canvas that the floating controls leave free: below the toolbar and, on a narrow screen (where they reach across the middle), above the controls at the bottom; a screenshot frames the same elements with an equal margin on every side, wherever the camera is (html2canvas, which draws it, reads only `rgb`/`hsl` colors, so the other forms are converted in the copy of the page it draws). Box and click selection, multi-select, copy/cut/paste, duplicate, align, undo/redo, find and replace **within the current page**, keyboard shortcuts for every formatting action, screenshot of the canvas, export of a note (optionally with its descendants) as Markdown (copy or download).

## Images

Inserted from a local file or an external URL, or pasted; what is stored in the page is at most 5 MB an image. Local and "embedded" images are stored inside the encrypted page. A non-embedded external URL is stored as a link: the image host sees whoever views the page, and is outside DeepNotes' encryption.

Copy/paste (`serialization.ts`) keeps an arrow in the region it lived in: inside a copied container when it was there, otherwise in the region the notes are pasted into; an arrow whose other end is not copied is dropped.

An empty page that the user may edit says how to make a note (double-click, or double-tap where the main pointer is a finger), an arrow, a container and a linked page. It is the only tutorial.

## Words
The unit is the note on a page: say "notes" and "pages", not "documents".

## Source
`apps/client/src/features/canvas/**` (`notes/note-collab.ts`, `arrows/arrow.ts`), `features/canvas/serialization.ts`, `features/text-editor/`, `features/toolbar/toolbar-groups.ts`, `features/properties/`, `features/toolbar/InsertImageDialog.vue`, `shared/utils/colors.ts`
