# Family tree

Checkpoint of the current Marathi and English family-tree application, saved before further changes.

## Open

Open `index.html` in a browser. There is no build step. From the repository root on macOS:

```sh
open family-tree/index.html
```

An internet connection is needed to load D3 v7 from `d3js.org`.

## Included behavior

- 80 embedded family members, with names in Marathi and English.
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

The 16 checks cover saving and restoring relatives, damaged and unavailable storage, portable downloads, relationship updates, position reuse, and drag behavior. They use DOM stubs and do not exercise browser rendering or visually assess the transitions.

## Checkpoint integrity

`index.html` is an exact copy of the standalone HTML delivered for this checkpoint, including its embedded family data. Its SHA-256 is:

```text
8416f8ca452cf1519dc0e55edb42fa34098ee5842ed8e7945182e2c3a2acfe08
```
