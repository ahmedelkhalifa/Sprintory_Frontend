# UI and design system

The visual rules the app follows today, and where they live in code. This page **documents the existing design**; it does not define a new one. Change the rules here and in [CLAUDE.md](../CLAUDE.md) together, and only on purpose.

**Related:** [architecture.md](architecture.md) · [PRODUCT.md](../PRODUCT.md) (product and direction notes) · [features/](README.md#features)

## 1. Foundations

- **Material UI v9 with Emotion.** Use MUI components with `sx` and the theme's tokens. There are no CSS modules and no styled-components files. [src/index.css](../src/index.css) holds only global basics.
- **The visual language is the category standard (Jira-like):** a white work surface, a light-gray sidebar (`background.default`), hairline borders, one family of rounded corners, and one blue only for primary actions, links, focus and the selected navigation item's icon. No tinted panels or icon tiles.
- **Never hard-code colors.** No hex values and no `"white"`. Everything comes from the palette, because there are light and dark themes.

## 2. Theme

[src/theme/theme.js](../src/theme/theme.js) exports `createAppTheme(mode)`. [ColorModeProvider](../src/context/ColorModeProvider.jsx) applies it to every page, the auth pages included.

### 2.1 Light and dark

- **Users choose** on Settings → Appearance ([AppearanceSettings](../src/components/settings/AppearanceSettings.jsx): Light / Dark / System), or flip with the top bar's [ColorModeToggle](../src/components/layouts/ColorModeToggle.jsx), which saves Light or Dark.
- **The choice is kept in localStorage.** `System` follows the operating system.
- **`primary.dark` is only a hover fill**; in dark mode it is lighter than `primary.main`. For strong blue text use `navActive.text`; for the bar use `topBar.background`.
- [AuthHero](../src/components/auth/AuthHero.jsx) multiplies its picture onto `hero.background`, so it turns navy in dark mode.

### 2.2 Palette keys

Besides MUI's standard keys (`primary`, `secondary`, `success`, `info`, `warning`, `error`, `background`, `text`, `divider`), the theme has custom keys:

| Key | Use |
| --- | --- |
| `navActive` | the selected item in lists and the nav (`background`, `hover`, `text`) |
| `ai` | a neutral inner panel for assistant content |
| `rin` | Rin's face ([RinMark](../src/components/assistant/rin/RinMark.jsx)) |
| `topBar` | the white top bar and its icon colour |
| `hero` | the auth pages' picture background |
| `pullRequest` | GitHub PR state colours ([PullRequestBadge](../src/components/integrations/PullRequestBadge.jsx)) |
| `chart` | chart colours; `chart.people` is eight colours for people, used in order |
| `avatar` | initials avatars |

Health labels, workload tints and status circles take their colours from the palette through their own components: [HealthPill](../src/components/health/HealthPill.jsx), [loadTint](../src/components/workload/loadTint.js) and [StatusIcon](../src/components/tasks/StatusIcon.jsx).

### 2.3 Typography

The system font, one scale, `fontSize` 14. **Don't set sizes or weights per page.**

| Variant | Size / weight | Use |
| --- | --- | --- |
| `h4` | 24 / 600 | page titles |
| `h6` | 16 / 600 | section titles |
| `subtitle1` / `subtitle2` | 14 / 600, 12 / 600 | small headings, meta |
| `body1` | 14 | body text |

For gray text use `sx={{ color: "text.secondary" }}`. MUI v9's `Typography` ignores `color="text.secondary"` (it only knows `textSecondary`), and some old code still has it.

### 2.4 Shape and depth

From [src/theme/layout.js](../src/theme/layout.js). The theme passes these to MUI's components, so don't repeat them in `sx`.

| Token | Value | For |
| --- | --- | --- |
| `CARD_RADIUS` | 12px | flat or outlined `Paper`, `Card`, `Accordion`, dialogs (drawers stay square) |
| `PANEL_RADIUS` | 8px | alerts, boxes and drop areas inside a card, menus, dropdowns, popovers, skeletons, the sidebar's and tabs' pills |
| `CONTROL_RADIUS` | 6px | buttons, fields, toggles, tooltips, list rows, small cards in a column |
| `PILL_RADIUS` | 999px | every chip, count and progress bar |
| 4px | — | marks and the inset highlight of a menu row |

In `sx` the theme's spacing unit is 4px, so `borderRadius` 1 / 1.5 / 2 / 3 means 4 / 6 / 8 / 12px.

**Shadows mean "this floats, or you can pick it up".** Cards have a hairline border and no shadow. Menus, popovers, dialogs and a dragged card always have one. A card you can open or drag (Board, workspace, team and report cards) gets the soft shadow (`theme.depth.soft`) with a darker border under the pointer, from `CARD_HOVER` / `pressableCard` in [motion.js](../src/theme/motion.js). A Board card is the one exception: it has the soft shadow at rest too. Don't set card shadows per page.

### 2.5 Buttons and chips

- Buttons are not uppercased, have no ripple, and press to 0.97. `outlined` is the neutral default; `contained` is the blue primary.
- A task's status and labels use the uppercase pill ([ToneChip](../src/components/general/ToneChip.jsx)). The state of a sprint, project, milestone or retro uses the same component's `tag` look: sentence case in the colour, a hairline border, no tint, no dot.

## 3. Layout

| Constant ([layout.js](../src/theme/layout.js)) | Value |
| --- | --- |
| `HEADER_HEIGHT` | 56px. Use it for anything that fills the screen below the bar. |
| `SIDEBAR_WIDTH` / `SIDEBAR_RAIL_WIDTH` | 240px / 64px |
| `PAGE_MAX_WIDTH` | 1600px |
| `TOP_BAR_BUTTON_SX` | 34px rounded squares, 20px icons, the gray hover pill |
| `SHELL_EASE` | the shell's easing curve |

### 3.1 The app shell

[AppShell](../src/components/layouts/AppShell.jsx) has these parts:

- **Sidebar.** Quiet rows like the project tabs:
  - order: the workspace switcher as a plain row ([WorkspaceSwitcher](../src/components/layouts/WorkspaceSwitcher.jsx)), Home, a hairline, the workspace pages (Projects, Chats, Teams, Audit log for admins), and the user's own Settings pinned to the bottom;
  - 22px icons on 36px rows, 4px apart; a gray pill on hover;
  - the selected item has a neutral fill, dark text and a blue icon (sidebar only; other lists keep the blue `navActive` selection).
- **Rail.** On desktop the sidebar collapses to an icon rail. The menu button toggles it, and the choice is kept in localStorage. Icons keep their centre at 32px, so nothing moves when it collapses.
- **Top bar.** Quiet:
  - the name at 17px semibold;
  - a white search field with `Ctrl` `K` as [Key](../src/components/general/Key.jsx) caps;
  - the colour mode switch, the bell ([NotificationBell](../src/components/layouts/NotificationBell.jsx)) and the user's 32px avatar (its menu has the name, email, How to use and Log out).
- **Ask Rin.** The floating button in the bottom-right corner (see [features/assistant-and-ai.md](features/assistant-and-ai.md#5-ask-rin-floating-panel)).

[AuthLayout](../src/components/layouts/AuthLayout.jsx) is exactly one screen tall, and only its form column scrolls. [PageLayout](../src/components/layouts/PageLayout.jsx) and [PageHeader](../src/components/general/PageHeader.jsx) frame ordinary pages.

### 3.2 Responsive behaviour

- MUI breakpoints with `useMediaQuery`. On phones the sidebar is a temporary drawer, and the top-bar search becomes a button that opens over the whole bar.
- Components that depend on their own width use container queries (report cards, backlog rows; [rowLayout.js](../src/components/backlog/rowLayout.js)) or [useElementWidth](../src/hooks/useElementWidth.js) (Rin's side panel at 1000px).
- For short viewports use the `SHORT_SCREEN` key (`@media (max-height: 760px)`) from [src/theme/media.js](../src/theme/media.js) inside `sx`.
- Full-height surfaces (Board, Timeline, Rin's page) use [useFillViewport](../src/hooks/useFillViewport.js). Below a minimum height the page scrolls instead.

## 4. Motion

All values are in [src/theme/motion.js](../src/theme/motion.js): `SPRING`, `EASE_OUT`, `EASE_IN_OUT`, `DIALOG_EXIT_MS`, `HOVER_MS`, …

- **Animate only `transform` and `opacity`.** Nothing animates on keyboard actions, and reduced motion gets plain fades.
- **Dialogs grow out of the button that was clicked** and go back into it ([ZoomFromTrigger](../src/theme/ZoomFromTrigger.jsx), the theme's `MuiDialog` transition).
  - A dialog component takes `open` (default `true`).
  - A parent that renders it only while open uses `useLatched(state)` ([useLatched.js](../src/hooks/useLatched.js)) and passes `open` from the live state, so the close animation can play.
  - A dialog opened from a menu goes back into the button that opened the menu.
- **Keep open-dialog state out of big layouts.** [ProjectDialogs](../src/components/projects/ProjectDialogs.jsx) holds `ProjectPage`'s dialogs, so opening one doesn't re-render the whole tab during its animation.
- **Drawers** slide in on the same spring. **Snackbars** rise from the bottom ([RiseIn](../src/theme/RiseIn.jsx)).
- **Anything clickable presses.** Use `pressable(scale)`, or `pressableCard(selector)` for a card around its button. Standard MUI buttons, chips and list items already do this in the theme. It follows the `data-pressed` mark that motion.js's pointer tracker sets for at least 100 ms, never CSS `:active`, which quick taps never show and which the keyboard would trigger.
- **Hover colours** change with `hoverTransition(...)`, never with their own timing.
- **Loaded content arrives in blocks.** Use `reveal(order)` / `revealChildren(start)` on whole sections (never on every row), on an element that mounts when the data arrives. A skeleton gets `LOADING_DELAY_SX`, so a quick load never flashes it.
- **Drag and drop.** The Board and Backlog drag copy lifts (`lifted`) and settles on drop (`dropAnimationFor`, `DND_MEASURING` in [tasks/dnd.js](../src/components/tasks/dnd.js)).

## 5. Feedback patterns

| Pattern | Component | Rule |
| --- | --- | --- |
| Loading / error / retry | [LoadState](../src/components/general/LoadState.jsx), skeletons such as [BoardSkeleton](../src/components/board/BoardSkeleton.jsx) | A skeleton for the first load (delayed), a message with Try again on failure. Pages under a guard never see a 404 for their workspace or project. |
| Not found | [NotFound](../src/components/general/NotFound.jsx) | title + a way back |
| Empty | text in the list's place | say what is missing and, where it helps, the next action |
| Confirmation | [ConfirmDialog](../src/components/general/ConfirmDialog.jsx) | `tone="danger"` deletes or removes (red badge and button); `tone="warning"` is allowed but worth a second look, e.g. archive (amber); no tone for an ordinary confirmation. A hand-built dialog uses [ToneDialogTitle](../src/components/general/ToneDialogTitle.jsx). |
| Snackbar | MUI `Snackbar` + `Alert` | `severity="error"` for a refusal, `"warning"` only for something the user may not do. Undo after a delete comes from [UndoDeleteProvider](../src/context/UndoDeleteProvider.jsx). |
| Inline error | under the field or the editor | keep the user's input or draft |

## 6. Forms and validation

- Reusable inputs: [FormField](../src/components/forms/FormField.jsx), [PasswordField](../src/components/forms/PasswordField.jsx), [SearchField](../src/components/general/SearchField.jsx).
- Validators return `{ field: message }` with only the invalid fields ([utils/validation.js](../src/utils/validation.js) and feature validators such as `validateTask`, `validateSprint`, `validateMilestoneForm`, `validateTimeEntry`, `validateAttachments`). The same object holds server `fieldErrors`.
- Validate a field when the user leaves it, and the whole form on submit.
- Task fields save one at a time ([useFieldSave](../src/hooks/useFieldSave.js)); other forms save on submit.
- MUI: use `slotProps` (`slotProps={{ input: … }}`, `slotProps={{ paper: … }}`), not the deprecated `InputProps`, `PaperProps`, `inputProps` or `primaryTypographyProps`.

## 7. Rich text

Descriptions, comments, chat messages, charter scope and retro cards use one TipTap setup in [src/components/editor/](../src/components/editor/):

- **`RichTextEditor`** is a field-like box:
  - the writing first, a quiet grouped toolbar under it and a focus ring;
  - with `onSubmit`, a "Ctrl ↵ to save" hint while focused;
  - a link window and `@` suggestions from `/mentionables`;
  - `value` is only the starting content; changes come through `onChange(doc)`, and `ref.clear()` empties it.
- **`RichText`** shows a document node by node. **It never renders HTML.**
- [richTextSx.js](../src/components/editor/richTextSx.js) holds the content styles.
- Helpers are in [utils/richText.js](../src/utils/richText.js): `toDoc`, `richTextValue`, `isEmptyDoc`, `safeHref`, `isRichTextError`.

Rin's answers are Markdown, drawn through [utils/markdown.js](../src/utils/markdown.js) and [MarkdownText](../src/components/assistant/MarkdownText.jsx). It allows no HTML. Links go only to app paths or http(s) addresses, and external links get `noopener noreferrer`.

## 8. Icons

- **MUI icons** (`@mui/icons-material`), the outlined set for navigation and tabs.
- **`react-icons`** only for brand marks such as Google, GitHub and Slack.
- **Rin** is always [RinMark](../src/components/assistant/rin/RinMark.jsx), never a sparkle icon.

## 9. Accessibility conventions

What the code does today:

- Icon-only buttons have an `aria-label` or a tooltip (300+ `aria-label`s in `src/`).
- Focus is visible: the theme adds a 2px primary outline on `focus-visible`.
- Keyboard shortcuts: Ctrl/⌘+K or `/` focuses search, and Ctrl/⌘+Enter submits the editor.
- Tooltips with important content (health reasons) also open on keyboard focus.
- Reduced motion is respected (§4).
- Tables keep header cells; on phones some become one sentence per row (the audit log).

CI runs no automated accessibility audit (axe, Lighthouse), and the app claims no WCAG conformance level.

## 10. Shared components

| Component | Use |
| --- | --- |
| [ConfirmDialog](../src/components/general/ConfirmDialog.jsx), [ToneDialogTitle](../src/components/general/ToneDialogTitle.jsx) | confirmations |
| [LoadState](../src/components/general/LoadState.jsx), [NotFound](../src/components/general/NotFound.jsx), [Pager](../src/components/general/Pager.jsx), [ShowAllRow](../src/components/general/ShowAllRow.jsx) | list states and paging |
| [PageHeader](../src/components/general/PageHeader.jsx), [SectionCard](../src/components/general/SectionCard.jsx), [Facts](../src/components/general/Facts.jsx), [DotLabel](../src/components/general/DotLabel.jsx) | page structure |
| [ToneChip](../src/components/general/ToneChip.jsx), [QuietChip](../src/components/general/QuietChip.jsx), [Key](../src/components/general/Key.jsx) | chips, tags and key caps |
| [MoreButton](../src/components/general/MoreButton.jsx), [ToolbarList](../src/components/general/ToolbarList.jsx), [segmentedSx](../src/components/general/segmentedSx.js) | ⋯ menus, toolbar pop-out lists, segmented switches |
| [PeoplePickerDialog](../src/components/general/PeoplePickerDialog.jsx) | adding people to a team or a project |
| [PictureField](../src/components/general/PictureField.jsx), [PictureCropDialog](../src/components/general/PictureCropDialog.jsx), [UserAvatar](../src/components/general/UserAvatar.jsx) | avatars and logos |
| [ClampedContent](../src/components/general/ClampedContent.jsx) | folding long content with "Show full …" |
| [SearchField](../src/components/general/SearchField.jsx), [Logo](../src/components/general/Logo.jsx), [LanguageSelect](../src/components/general/LanguageSelect.jsx) | misc. (`LanguageSelect` is English only) |

## 11. The landing page

[public/welcome/index.html](../public/welcome/index.html) is a static marketing page with its own CSS and scripts in `public/welcome/assets/`. The help page [how-to-use.html](../public/welcome/how-to-use.html) shares them. **The MUI rules above don't apply to these pages**, and the app never loads their files. See [configuration-and-deployment.md](configuration-and-deployment.md#6-static-assets-and-the-landing-page).
