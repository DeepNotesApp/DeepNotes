# Client styling

Tailwind 4 is the way to style the client. There is no class prefix.

## Rules
- Style with Tailwind classes and the tokens in `src/css/tokens.css` (mapped to utilities in `src/css/tailwind.css`). No raw colours, and no arbitrary values (`w-[13px]`) without a reason a reader can see.
- New layout goes in classes, not in a scoped `<style>`. Canvas and note geometry that JavaScript drives stays in style objects and CSS.
- Compose classes with `cn()` (`src/shared/ui/utils.ts`); components vary them with `cva`.
- Breakpoints are 576, 768, 992 and 1200 px, set in `@theme`; `BREAKPOINT_*` in `@stdlib/misc` are the same numbers for code. `page-container` is the page width.
- Class order and duplicates are enforced by ESLint (`better-tailwindcss`), and `pnpm --filter @deepnotes/client run fix` orders them. Prettier's Tailwind plugin is not used: it fails on `.vue` files with this Prettier.

## What wins over what
- `src/css/base.css` (layer `base`) says what plain elements look like: box sizing, fonts, headings, paragraphs, links, form controls, the focus outline. Tailwind's own reset (preflight) is off: it strips lists, headings and tables bare, which the notes' text and the long-form pages rely on. So a `<button>` needs `border-0 bg-transparent p-0` when it is not one of our components.
- Utility classes (layer `utilities`) win over `base.css`.
- `src/css/ui.css` and the components' `<style>` are in no layer, so they win over utility classes on the same element.

## The scale
- Text: `text-xs` (12) for what is secondary, `text-sm` (14) for the interface, `text-base` (16) for reading, `text-lg` to `text-4xl` for headings. In a `<style>`, `var(--text-sm)`. The titles of the public pages may use `clamp()`.
- Corners: `rounded-sm` (4) inside a control, `rounded-md` (6) for controls and rows, `rounded-lg` (10) for surfaces (cards, menus, dialogs, bars), `rounded-full`.
- Height: every control is `--control` tall, so those on one line match. It is 40px on pages and 32px under `data-density="compact"` (the editor, the public header, menus, dialogs), or 40px again under a finger. A screen sets the density, never a control; `compact:` is its variant.
- `test/ui-scale.spec.ts` fails on a text size or a corner written by hand. What is on the canvas (`features/canvas`, `features/text-editor`) has its own units.
- Depth: only what floats has a shadow. Colour: blue is what is primary or selected, red what cannot be undone, the rest is grey.

## Components
- `src/shared/ui/` is the kit: every control of the app, in the shadcn-vue style (source we own, on `reka-ui` where behaviour is hard to get right: focus, keyboard, position). `src/shared/components/` holds parts that know something of DeepNotes (theme, note colours, logo).
- `/ui-kit.html` on the dev server shows all of them in both themes and densities (`src/ui-kit/`; add new ones there). It is not part of the site: a build has it only with `UI_KIT` set, as the pictures' does.
- `button/`: `Button`, `IconButton`, `SplitButton`, `CopyButton`. One `default` button per view, dialog or form: its main action. `outline` for the others, `ghost` for what must not draw attention, `destructive-outline` for what leads to something that cannot be undone and `destructive` for its last step.
- `form/`: `TextField`, `PasswordField`, `TextArea`, `SelectField`, `Combobox` (any text, with suggestions), `FileField`, `Checkbox`, `Switch`, `Radio`, `SegmentedControl` (two to four short options), `FormSection`. Label, `hint`, `help` and `error` are props of the field. ESLint refuses a plain `<input>`, `<select>` or `<textarea>` in a feature.
- `Switch` is for one setting that takes effect at once; `Checkbox` is for one of several, or before a form is sent. Both are native inputs drawn by `base.css`, so a checklist inside a note looks the same.
- `list/`: `ListItem` and its sections, `TabList`, `SelectionList` (things to select and what to do with them), `LoadMore`.
- What opens under a button is `Menu` (button in the `#trigger` slot): it closes when something in it is chosen, except inside `data-keep-open`. A hint is `Tooltip`, around its element; an icon that only explains is `HelpIcon`, which also answers to a tap.
- Everything that floats has the class `floating-surface` (shadow, open and close animation) and `z-(--z-overlay)`; the last one opened is on top, because it comes last in the page.
- `node scripts/add-ui.mjs <name>` (in `apps/client`) brings in another shadcn-vue component: it runs their CLI (`components.json` maps the aliases onto `src/shared/ui`), points its `cn` import at `src/shared/ui/utils.ts` and formats the result. It refuses to replace one we have. They assume Tailwind's reset and their own sizes: put a new one on the scale before using it.

## Dialogs
- They open from code: `openDialog(Component, props)`, `askDialog` for its answer, `confirmDialog` and `promptDialog` (`src/shared/ui/dialog`). Text given to them is plain text.
- A dialog component is a `Dialog` with a `title`. `submit` is what its main button does, in a word or two ("Create page", not "Ok"); its handler answers with `ok(value)`, and while the promise it returns is pending the button waits. Without `submit` it only has a button that closes it.
- `confirm` of `confirmDialog` is that same word; `danger` makes it red and gives the focus to the other button.
- Messages are `showToast` (`src/shared/ui/toast`), plain text too.

## Pictures of every screen
- A pull request with the label `looks` gets pictures of every screen and of the kit, in both themes and at phone size (`e2e/browser/looks.js`, artifact `looks` of the "Looks" workflow). Compare them with those of another branch before merging a change of look.

## Source
`apps/client/src/css/`, `apps/client/.eslintrc.cjs`, `apps/client/src/shared/ui/`, `apps/client/src/shared/components/`, `apps/client/src/ui-kit/`
