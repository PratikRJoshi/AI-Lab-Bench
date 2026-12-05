# Colour comparison previews

The user chose **A — colours by relationship** after comparing both options. It is now the design in `family-tree/index.html`. Both alternatives remain reproducible for reference; the original `family-tree-v1` tag is preserved.

- **A — Colours by relationship:** selected white in dark mode and silver in light mode, parents magenta, spouses yellow, siblings blue, children orange. Both themes use bright fills and dark name text; the legend shows the same role colours.
- **B — Colours by person:** each person receives a unique colour assignment. Colours are chosen to separate people who appear together and remain stable across navigation, saved sessions and portable downloads. The legend identifies the people currently visible. This is a practical colour-distance heuristic, not a promise that 80 colours are equally distinguishable.

Both previews show compact bilingual relationship captions inside the original circles. They keep the existing names, circle radius, radial layout, Ganpatrao startup/Home, gradual movement and reduced-motion support. Both begin in dark mode to match the review screenshot; the normal theme toggle still works.

## Generate

Run with Node.js 24 or newer from a Git checkout containing commit `375a787`. The generator uses standard Node modules and checked substitutions against that frozen pre-comparison HTML, so adopting A does not change the retained comparison. It stops if an expected source section has changed.

```sh
node family-tree/previews/build-colour-previews.mjs /absolute/path/to/outputs
```

Open the resulting `family-tree-colours-by-relationship.html` and `family-tree-colours-by-person.html` in a browser. Each links to the other when kept in the same directory. D3 still loads from the same CDN as production.

Preview A, preview B and production have separate browser-save keys. Previews start with the repository's 80 embedded people; edits previously saved only inside production's browser storage are not automatically imported. Preview edits stay within that preview, and **Download saved HTML** preserves its data, identity colours, banner and identifiable filename. Save both HTML files together if you want the comparison links to work in downloaded copies.

## Verification and illustration

Production checks require no packages. Preview integration checks use the existing local D3 7.9 and jsdom 26.1 test packages under `family-tree/node_modules`:

If those optional test packages are absent, install them without changing the production app's dependencies:

```sh
npm install --no-save --package-lock=false --prefix family-tree d3@7.9.0 jsdom@26.1.0
```

```sh
node family-tree/tests/checkpoint.test.mjs
node family-tree/previews/colour-previews.test.mjs /absolute/path/to/comparison-data.json
```

The preview suite runs the actual D3 app in a DOM simulation. It covers all 80 perspectives and both themes, foreground contrast, legend agreement, captions, preserved geometry, isolated storage, all four additions, unsafe/duplicate colour metadata, navigation, reloads, portable downloads and interrupted movement. Font measurements are deterministic test measurements; this is not live-browser visual verification.

On macOS, render a palette illustration from the values exported by the actual previews:

```sh
swift -module-cache-path /private/tmp/family-tree-swift-cache family-tree/previews/draw-colour-comparison.swift /absolute/path/to/comparison-data.json /absolute/path/to/comparison.png
```

The illustration uses English names for compact comparison. The interactive HTML contains Marathi and English names. The illustration is explicitly labelled as a drawing, not a browser screenshot.

The [audit summary](AUDIT.md) and [implementation plan](COLOUR-PLAN.md) are retained with the source. The full coplan audit is retained locally under `coplans/family-tree-colour-distinction-41439424/` and exported into the project outputs folder: numbered requirements, independent Codex and Grok plans, reconciliation, fresh reviews and final plan. The second model is the user-approved `cursor-grok-4.6-xhigh`, invoked in read-only ask mode with sandboxing. No different-provider review model was available in the Cursor catalog.
