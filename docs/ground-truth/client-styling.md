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

## Components
- `src/shared/ui/`: the shadcn-vue style parts, built on `reka-ui` where behaviour is hard to get right (focus, keyboard, position). `src/shared/components/`: the app's own controls, made of them (`DeepBtn`, `ToolbarBtn`, `TextField`, `SelectField`, `Combobox`, `Checkbox`, `ListItem`...).
- What opens under a button is `Menu` (button in the `#trigger` slot): it closes when something in it is chosen, except inside `data-keep-open`. A hint is `Tooltip`, around its element; an icon that only explains is `HelpIcon`, which also answers to a tap.
- Dialogs open from code: `openDialog(Component, props)`, `askDialog` for its answer, `confirmDialog` and `promptDialog` (`src/shared/ui/dialog`). A dialog component is a `CustomDialog` with a `DialogTitle`, and answers with `onDialogOK` or `onDialogCancel`. Messages are `showToast` (`src/shared/ui/toast`). Text given to them is plain text.
- Everything that floats has the class `floating-surface` (shadow, open and close animation) and `z-(--z-overlay)`; the last one opened is on top, because it comes last in the page.
- In a dialog or on the account pages only the submit button has the accent; other `primary` buttons are drawn quiet (`ui.css`).
- Official components come from `node scripts/add-ui.mjs <name>` (in `apps/client`): it runs the shadcn-vue CLI (`components.json` maps the aliases onto `src/shared/ui`), points the CLI's `cn` import at `src/shared/ui/utils.ts` instead of the npm package `cn` it would install, and formats the result. They assume Tailwind's reset: check a new one against the screens that use it.

## Pictures of every screen
- A pull request with the label `looks` gets pictures of every screen, in both themes and at phone size (`e2e/browser/looks.js`, artifact `looks` of the "Looks" workflow). Compare them with those of another branch before merging a change of look.

## Source
`apps/client/src/css/`, `apps/client/.eslintrc.cjs`, `apps/client/src/shared/ui/`, `apps/client/src/shared/components/`
