# Family tree

Marathi and English family tree, based on the `family-tree-v1` checkpoint. This readability pass keeps v1's circles and immediate-relative layout.

## Open

Open `index.html` in a browser. There is no build step. From the repository root on macOS:

```sh
open family-tree/index.html
```

An internet connection is needed to load D3 v7 from `d3js.org`.

## Included behavior

- 80 embedded family members, with names in Marathi and English.
- Larger bilingual labels, wrapping to two lines per language. Long names use an ellipsis; hover over a circle to see the full name.
- Pale relationship fills, matching coloured outlines, and a thicker green outline for the selected person. Dark mode uses muted dark fills and light text.
- Thinner connecting lines, relationship labels with a background halo, and a lighter legend explaining relationships to the selected person.
- Click a person to see their immediate relatives; search, zoom, and drag nodes.
- Gradual transitions of about one second, with reused positions and fading relatives.
- Automatic browser saving, a manual Save button, and restored selection and theme.
- Download saved HTML to keep a portable copy containing added relatives.
- Reduced-motion support and messages when browser storage is unavailable or a save is damaged.

Browser saves depend on the browser and file location, and can be removed when browser data is cleared. Use **Download saved HTML** for a portable backup. Opening the app does not rewrite this repository's HTML file; add a downloaded copy to Git when you want to preserve subsequent data changes in the repository.

## Validate

Run with Node.js 24 or newer; no packages need installing:

```sh
node family-tree/tests/checkpoint.test.mjs
```

The 19 checks cover saving and restoring relatives, damaged and unavailable storage, portable downloads, relationship updates, position reuse, drag behavior, bounded bilingual wrapping, and name contrast in both themes. They use DOM stubs and do not exercise browser rendering or visually assess the transitions. Wrapping checks exercise the fitting algorithm with deterministic text measurements; actual glyph rendering depends on the browser's fonts.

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
