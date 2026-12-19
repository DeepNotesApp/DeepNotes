# Client styling

Tailwind 4 is the way to style the client; Quasar is being replaced, so new code does not depend on it. There is no class prefix.

## Rules
- Style with Tailwind classes and the tokens in `src/css/tokens.css` (mapped to utilities in `src/css/tailwind.css`). No raw colours, and no arbitrary values (`w-[13px]`) without a reason a reader can see.
- New layout goes in classes, not in a scoped `<style>`. Canvas and note geometry that JavaScript drives stays in style objects and CSS.
- Compose classes with `cn()` (`src/shared/ui/utils.ts`); components vary them with `cva`.
- Breakpoints are Quasar's (576, 768, 992 and 1200 px), set in `@theme`, so `md:` and `$q.screen` agree.
- Class order and duplicates are enforced by ESLint (`better-tailwindcss`), and `pnpm --filter @deepnotes/client run fix` orders them. Prettier's Tailwind plugin is not used: it fails on `.vue` files with this Prettier.

## shadcn-vue
- Official components come from `node scripts/add-ui.mjs <name>` (in `apps/client`): it runs the shadcn-vue CLI (`components.json` maps the aliases onto `src/shared/ui`), points the CLI's `cn` import at `src/shared/ui/utils.ts` instead of the npm package `cn` it would install, and formats the result. They are built on `reka-ui`.
- The generated files assume Tailwind's reset (preflight), which is off while Quasar exists: check a new component against the screens that use it. The first seven (`button`, `card`, `input`, `checkbox`, `alert`, `badge`, `field`) are hand-written in that shape, with the app's own tuning (field height, 16px text against the iOS zoom).

## Collisions with Quasar
Quasar's CSS is global and unlayered, and Tailwind's utilities sit in `@layer utilities`, so on the same element a Quasar rule beats a Tailwind one.
- `flex` also wraps (Quasar's `.flex`, `.row` and `.column` set `flex-wrap: wrap`). Where an element must not wrap, such as a scroll container, write `flex-nowrap!`. Quasar's own components use the bare `flex`, `hidden` and `fixed`, so its CSS is never patched.
- `hidden` is `!important` in Quasar and `invisible` also hides every descendant. Neither is allowed (lint): use `max-md:hidden`, `md:hidden`, `opacity-0` or `v-show`.
- `bg-` and `text-` with primary, secondary, accent, positive, negative, info, warning and dark are `!important` in Quasar. A variant on the same property (`hover:`, `dark:`, `disabled:`) loses to it unless it ends in `!`, as the `hover:` of `Button` does.
- `row`, `column`, `col-*`, `no-wrap`, `full-width`, `q-pa-*` and `text-h*` are Quasar's only and lint rejects them (write `flex`, `flex-col`, `w-1/4`, `max-lg:hidden`, `text-xl/8`...); `page-container` is the page width (Quasar's container sizes). `items-center`, `justify-center`, `text-center`, `block`, `fixed` and `absolute` mean the same in both.

## Source
`apps/client/src/css/tailwind.css`, `apps/client/src/css/tokens.css`, `apps/client/.eslintrc.cjs`, `apps/client/src/shared/ui/`
