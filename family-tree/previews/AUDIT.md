# Colour design audit

The user requested coplan after two palettes remained difficult to distinguish, then asked to compare relationship colours (A) and individual colours (B). After seeing the side-by-side illustration, the user explicitly selected **A: relationship colours** on 2026-12-05.

## Models and review

- Native planner and final authority: Codex.
- Independent planner: user-approved `cursor-grok-4.6-xhigh` through Cursor Agent.
- Fresh cross-review: separate invocations of the same user-approved Grok model. Cursor's live catalog did not offer the skill's default GPT or Opus models or another provider family.
- The initial `--force` invocation was rejected by automatic approval review. Subsequent runs used documented read-only ask mode, sandboxing and trust for this specific checkout, with no `--force`.
- Round 1 requested stronger light-mode selection contrast, a truthful static B legend, full audit retention, explicit artifact paths, full role tooltips, and colour-distance verification. Those changes were adopted.

## Final design and scope

A uses white for selected in dark mode and silver in light mode, magenta parents, yellow spouses, blue siblings, and orange children. Filled areas carry the colour; outlines and enlarged legend markers support them. Bilingual role captions fit inside the existing circles, with complete name/role tooltips.

Production retains its original family data, saved-data version and storage key. Its state/persistence script is byte-for-byte unchanged from the comparison baseline `375a787`; existing saves still load. Circle radius, deterministic radial layout, line clipping, Ganpatrao startup/Home, movement timing and reduced-motion behavior are preserved.

The comparison generator reads the frozen pre-comparison HTML at `375a787`, so both alternatives remain reproducible after adopting A. Preview-specific storage keys and person-colour metadata remain exclusive to the generated previews.

## Evidence and limitations

- 23 production checks, including name, node-boundary and selected-fill contrast.
- 14 preview checks across all 80 perspectives and both themes, including saved/downloaded additions, legends, caption fitting, identity colours and interrupted movement.
- Actual D3 DOM simulation confirms production's geometry, fitted names/roles and full tooltips across all 80 perspectives in both themes.
- Numeric Lab-distance guards assess colour separation; they are not a guarantee of universal perceptual distinction.
- The comparison PNG is a diagram generated from exported preview colours. It is not a browser screenshot. Live-browser appearance remains unverified.

The full local audit is `coplans/family-tree-colour-distinction-41439424/` at the repository root, including numbered requirements, both plans, merge, review prompts/results, model metadata and final plan. Its complete export is `outputs/family-tree-colour-coplan/` under the Codex project, outside this repository, with a ZIP copy for convenience.

Final cross-review: Grok round 3 returned **PASS, confidence 90**, with no blocking gaps. All R1-R10 requirements were covered. The illustrated dark-role minimum Lab distance was 38.92; the illustrated Ganpatrao person-colour minimum was 35.61. These are numeric separation evidence, not a universal perception guarantee.
