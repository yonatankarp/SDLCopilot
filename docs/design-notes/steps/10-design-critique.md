# Step 10: a design critique

A written critique of the web UI, judged against stated principles, and what came of each finding.

## Principles

Apple HIG, as chosen in [06e](06e-design.md):
- the system font and grouped surfaces;
- colour reserved for status or a primary action;
- segmented controls, and a sheet for the new-ticket dialog.

The "no AI slop" list, which the UI must not have:
- decorative gradients, glows or neon accents;
- emoji used as icons or decoration;
- colour that doesn't carry status or a primary action;
- wrapping everything in a card;
- filler or marketing-style copy;
- one-off sizes and colours outside the design tokens.

## Findings

| # | Area | Problem | Why it matters | Severity | Outcome |
|---|------|---------|----------------|----------|---------|
| H1 | Board | Done mixed merged tickets, tickets awaiting a local merge and open PRs | You can't tell what is finished from what waits on you or GitHub | high | Fixed: six columns (Queued, Running, Needs you, In review, Done, Stopped); "Ready to merge" is in Needs you, "PR open" in In review |
| H2 | Board, drawer | Who acts next is not stated | You have to open a ticket to know if it waits on you | high | Fixed: a "Next: you / the lab / GitHub review" line on cards and in the drawer header |
| H3 | Drawer | The Ready-to-merge hint told you to cancel a ticket that can't be cancelled | Misleading instruction at the moment of a decision | high | Fixed: the hint says to check Changes, then merge or reply |
| M1 | Header | A full-width "＋" glyph used as an icon | Decoration outside the type scale | medium | Fixed: plain "New ticket" |
| M2 | All | No reduced-motion handling | Motion can make some users ill | medium | Fixed: a global `prefers-reduced-motion` block |
| M3 | Accessibility | Dark theme was never contrast-tested | Contrast could regress unseen | medium | Fixed: the axe scan also runs in dark; raw colours in feature CSS moved to tokens (`--shadow-hover`, `--shadow-side`, `--scrim`, `--on-tone`) |
| M4 | New-ticket dialog | The models section is dense | Slows down the common case | medium | Deferred: it works; reshaping it is a separate ticket |
| L1 | Board | The lane's "needs you" badge repeats the column highlight | Some redundancy | low | Deferred: useful when a lane is folded |
| L2 | Gate, check, review, ship cards | A coloured edge on every result | Colour should be for status | low | Deferred: the edges follow status tokens; reconsider with more usage |

## Before / after

- Before: five columns, Done holding three meanings. After: six columns, Done is merged only.
- Before: cards showed a state only. After: they also say who acts next.
- Before: raw colours and a blur in feature CSS. After: tokens defined for light and dark, and a style test that keeps it so.

## Why

The one question the board answers is "what needs me?". Grouping by who has to act answers it at a glance.
