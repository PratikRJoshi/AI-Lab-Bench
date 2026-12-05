# Family tree

Marathi and English family tree, based on the `family-tree-v1` checkpoint. It keeps the circle view of each person's immediate relatives, with a deterministic radial layout.

## Open

Open `index.html` in a browser. There is no build step. From the repository root on macOS:

```sh
open family-tree/index.html
```

An internet connection is needed to load D3 v7 from `d3js.org`.

## Included behavior

- 80 embedded family members, with names in Marathi and English.
- Each opening and the Home button start on गणपतराव (Ganpatrao), even when a saved copy last selected someone else. Saved relatives and theme still restore.
- Larger bilingual labels, wrapping to two lines per language. Long names use an ellipsis; hover over a circle to see the full name.
- Bright relationship fills in both themes: parents magenta, spouses yellow, siblings blue and children orange. The selected person is white in dark mode and silver in light mode, with a thicker outline. Dark name text stays readable on the filled circles.
- Larger legend markers match the node colours. Compact bilingual relationship labels appear inside circles; hover over a circle for its full name and relationship.
- Evenly spaced relatives around the selected person. The ring expands for larger families; the graph automatically fits the available space when the selection changes.
- Lines stop outside circles. Settled layouts have no overlapping nodes, crossing edges, or edges passing through unrelated nodes. Duplicate relationships share one line; self references do not create loops. Family records are preserved.
- Relationship text appears in line tooltips and the legend below the graph, clear of names and connecting lines.
- Click a person to see their immediate relatives; search and zoom. Drag a relative to reorder the ring; releasing it animates everyone into safe positions. Double-click restores the default order for that perspective. Home clears custom orders.
- Gradual transitions of about one second, with reused positions and fading relatives.
- Automatic browser saving, a manual Save button, and restored family data and theme.
- Download saved HTML to keep a portable copy containing added relatives.
- Reduced-motion support and messages when browser storage is unavailable or a save is damaged.

Browser saves depend on the browser and file location, and can be removed when browser data is cleared. Use **Download saved HTML** for a portable backup. Opening the app does not rewrite this repository's HTML file; add a downloaded copy to Git when you want to preserve subsequent data changes in the repository.

The intersection guarantee applies after movement settles. Nodes and lines can temporarily pass across one another during a perspective transition or while dragging. Manual ring orders last for the current page session.

## Validate

Run with Node.js 24 or newer; no packages need installing:

```sh
node family-tree/tests/checkpoint.test.mjs
```

The 23 checks cover Ganpatrao startup and Home behavior, saving and restoring relatives, damaged and unavailable storage, portable downloads, relationship updates, gradual position reuse, drag ordering, bounded bilingual wrapping, and name/boundary contrast in both themes. Geometry checks cover all 80 perspectives, single-person and dense families of up to 200 relatives, duplicate relationships, node separation, line clipping, edge crossings, and edges passing through nodes. They use DOM stubs and do not exercise browser rendering or visually assess the transitions. Wrapping checks exercise the fitting algorithm with deterministic text measurements; actual glyph rendering depends on the browser's fonts.

The retained [colour previews](previews/README.md) compare relationship and individual colours. The user selected the relationship design (A). Preview tooling and its additional DOM checks are separate from the production save format and storage key.

## Original checkpoint

The unchanged original is tagged `family-tree-v1`. To inspect it without changing this checkout:

```sh
git show family-tree-v1:family-tree/index.html > /tmp/family-tree-v1.html
open /tmp/family-tree-v1.html
```

That original HTML's SHA-256 is:

```text
8416f8ca452cf1519dc0e55edb42fa34098ee5842ed8e7945182e2c3a2acfe08
```
