# Family-tree relationship colours: agreed plan and decision

## Requirements and user decision
The source of truth is requirements.md (R1-R10). R1-R9 required two working alternatives before choosing. Those previews and the illustration were delivered. The user then explicitly chose **A: relationship colours** (R10). Production changes are now authorized; the earlier no-change condition was conditional on that choice.

Models: native Codex and user-approved `cursor-grok-4.6-xhigh` for independent planning and fresh cross-review. No other provider family was available in Cursor's live model list. All successful Cursor invocations use read-only ask mode, sandbox enabled, no --force. The rejected initial --force invocation is recorded.

## Artifact and source locations
Repo root: `/Users/pratik.joshi/Documents/Codex/2026-11-20/look-through-my-chats-library-files/work/family-tree-checkpoint-repo`.
OUT: `/Users/pratik.joshi/Documents/Codex/2026-11-20/look-through-my-chats-library-files/outputs`, outside the repo.
The comparison generator **must read `git show 375a787:family-tree/index.html`**, never today's index.html. Today's index already contains approved A. Checked substitutions fail on unexpected baseline structure. `readPreviewSource()` implements the pin. Original v1 and hierarchy comparison outputs remain historical. The three current-output aliases may update now that A has been selected.

## Phase 1: Two isolated comparison artifacts — completed
Files: `family-tree/previews/build-colour-previews.mjs`, `family-tree/previews/colour-previews.test.mjs`, `family-tree/previews/draw-colour-comparison.swift`, `family-tree/previews/README.md`; OUT/family-tree-colours-by-relationship.html, OUT/family-tree-colours-by-person.html and OUT/family-tree-colour-comparison.png.

1. A uses selected **#8794a6 silver in light / #f8fafc white in dark**, parents #e879f9 magenta, spouse #facc15 yellow, sibling #60a5fa blue, child #fb923c orange. All name ink is #0f172a. Legend samples share the node colour variables and are 20px border-box.
2. B uses unique persistent person assignments selected from bright candidates, maximizing Lab separation among co-visible people. Store a validated hex-colour map in preview-only snapshot metadata. Assign newly added people without recolouring the existing assignments. Do not claim 80 equally perceptually distinct colours.
3. At BUILD time B has only a truthful empty person-key heading. It never ships role-colour legend chips. At runtime build a current-person key using textContent and actual node paints.
4. Both retain radius 58, radial placement, edge clipping, Ganpatrao start/Home, bilingual names, gradual/reduced-motion behavior. Role captions at y43 ellipsize at grapheme boundaries beyond 66 units; do not squeeze glyphs. Circle titles contain full name and full bilingual relationship.
5. Separate preview storage keys and download filenames protect production. Extra display metadata remains version-1-compatible and is filtered for known IDs, readable valid hex colours and uniqueness. Saved/downloaded previews keep their banner and colours. A single downloaded file remains usable, but the Compare link requires the other preview beside it; document that limitation.

Verify: 14 targeted checks pass across all 80 perspectives and both themes, including all added-relationship types, unsafe metadata, downloads, legends, names/captions, geometry and interrupted movement. Source records and geometry remain unchanged. Illustrate exported actual paints; mark the PNG as an illustration, not a screenshot.

## Phase 2: Apply selected A — authorized by R10
Files: `family-tree/index.html`, `family-tree/README.md`, `family-tree/tests/checkpoint.test.mjs`, `.gitignore` (optional local test modules), `family-tree/previews/AUDIT.md`, `family-tree/previews/COLOUR-PLAN.md`.

1. Apply only A's palette, larger legend samples, role captions/full tooltips and title to production. Keep B's metadata/storage and all preview banners out of production. Keep the original production storage key, version and state/persistence script byte-for-byte unchanged from 375a787.
2. Preserve family-data JSON and all layout/clipping functions. Verify production CSS paints match A in BOTH themes and run the 23 dependency-free production checks plus the actual D3 DOM diagnostic across all 80 perspectives in both themes.
3. Acceptance: name/fill contrast >=4.5:1; selected neutral fill/canvas >=3:1 in both themes; every node has >=3:1 fill OR visible boundary contrast against canvas. Category Lab distance >=30 in each theme; B's existing co-visible-person distance >=20. A and B currently pass these numeric guards. Do not call them universal colour-vision proof. Very large new families may need further palette tuning; test/flag numeric failures rather than pretending they passed.

Architectural decision: reject the review suggestion to require EVERY saturated fill to contrast >=3:1 against a white canvas. That was not a user requirement and would desaturate/darken the approved yellow and other bright fills. The current design uses substantial filled areas, distinct hues, readable names and strong boundaries; the human has explicitly chosen A. Keep the actual approved colours. The selected neutral needed a special light-mode fill because it has no hue distinction from white; that fix is adopted.

## Phase 3: Deliver and retain the audit
1. Copy verified production into OUT/family-tree-relationship-colours.html and the current aliases family-tree-clear-layout.html, family-tree-ui-refresh.html and family-tree-saved-smooth.html. Preserve family-tree-v1.html and family-tree-hierarchy.html. Retain both alternative preview files and the diagram.
2. Copy the ENTIRE coplan run (requirements and initial requirements, both independent plans, merge, every review/prompt, skipped suggestions, model metadata, final PLAN.md) to OUT/family-tree-colour-coplan/ and ZIP it. Keep the canonical final plan and audit summary with source. No credentials are part of this audit.
3. Review the diff; sign a focused commit, push normally to AI-Lab-Bench main, verify remote HEAD/blob and local output identity. Briefly report A, validation, deliverable and live-browser limitation. No further design confirmation is needed.

## Requirements coverage and self-verification
R1 -> Phase 1 A/B delivery; R2 -> Phase 1.1 and Phase 2.3; R3 -> Phase 1.3-4; R4 -> Phase 1.4 and Phase 2.2; R5 -> Phase 1.5 and Phase 2.1; R6 -> unchanged until explicit R10 choice, then Phase 2; R7 -> Phase 1 verification and Phase 2.2-3; R8 -> model/audit paragraphs and Phase 3.2; R9 -> Phase 1 comparison then recorded choice; R10 -> Phase 2 and Phase 3.3. Reread requirements.md: coverage 10/10.

## Risks, rollback and dependencies
The browser could still render fonts differently: only DOM simulation and a palette diagram were available; do not bypass the earlier local-file browser security block. Existing test packages are optional; production adds no runtime dependency. A normal revert of the focused commit restores the old palette without changing saved family data. Independent planning/review can run concurrently with read-only inspection; production edits, tests, export and publishing are sequential.

## Final review and implementation status
Grok cross-review round 3: PASS, confidence 90. Requirements R1-R10 verified against requirements.md. The user chose A; production implementation and 37 checks plus the production D3 diagnostic passed. Live-browser appearance remains unverified.
