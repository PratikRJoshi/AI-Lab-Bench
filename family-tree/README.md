# Hierarchical family tree

A traditional, top-to-bottom family tree in Marathi and English. Ancestors appear above their descendants, confirmed partners share a row, and siblings connect beneath their parents through a shared family connector.

## Open

Open `index.html` in a browser. There is no build step. From the repository root on macOS:

```sh
open family-tree/index.html
```

An internet connection is needed to load D3 v7 from `d3js.org`.

## Explore

- **Selected branch** shows the selected person's ancestors, partner group, and descendants. It starts with Madhuri's four-generation branch so individual names remain readable.
- **Whole family** shows all 80 embedded people, including separate recorded branches. Zoom or switch back to a selected branch to read individual names.
- Click a person, use Tab and Enter, or search in Marathi or English to explore another branch. Repeated names offer a choice with parent or spouse context.
- Drag the background to pan. Use the mouse wheel, + / −, Fit tree, or Find selected to navigate.
- Drag a person horizontally to move their entire partner group while keeping its generation row. Double-click restores its automatic position. These manual position adjustments last for the current session.
- Transitions take about one second. Reduced-motion settings skip the animation.

## Family records

All embedded person records are retained from the original checkpoint. The layout does not invent missing ancestors. Dashed sibling ties connect recorded siblings whose parents are unknown.

Only mutually recorded spouse relationships are drawn as confirmed partner links. Three one-sided spouse entries involving Ashwini remain in the data and are listed under **relationship records to review**. They are not silently corrected. Parent-record cycles are flagged rather than forcing a false generation order.

## Save

Additions save automatically in the browser. The Save button saves manually; selection, theme, and branch/whole-family view are restored. Existing saves from the original version remain compatible. Download saved HTML to keep a portable copy containing added relatives.

Browser saves depend on the browser and file location, and can be removed when browser data is cleared. Use **Download saved HTML** for a portable backup. Opening the app does not rewrite this repository's HTML file; add a downloaded copy to Git when you want to preserve subsequent data changes in the repository.

## Validate

The application needs no build or package installation. Development checks require Node.js 24 or newer and the test-only D3 and jsdom packages:

```sh
npm ci --prefix family-tree
npm test --prefix family-tree
```

Checks cover persistence, damaged and blocked storage, portable downloads, all 80 selected branches, generations, partner alignment, non-overlapping automatic positions, disconnected branches, duplicate-name search, keyboard selection, horizontal partner-group dragging, cyclic records, and interrupted animation. Interaction checks execute actual D3 against a simulated document; they do not visually test a browser rendering engine.

## Return to the earlier version

The original app with saving and gradual transitions is tagged [`family-tree-v1`](https://github.com/PratikRJoshi/AI-Lab-Bench/tree/family-tree-v1/family-tree), pointing to commit `e694bd7`. To inspect that checkpoint without moving a branch:

```sh
git switch --detach family-tree-v1
```

The rejected redesign commit `e775b6d` was removed from `main` before this hierarchical version was created. This version is based directly on the tagged checkpoint.
