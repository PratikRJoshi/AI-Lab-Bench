import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Keep the comparison reproducible after option A becomes the production design.
export function readPreviewSource() {
    return execFileSync('git', ['show', '375a787:family-tree/index.html'], {
        cwd: new URL('../../', import.meta.url), encoding: 'utf8'
    });
}
export const previewFiles = {
    relationship: 'family-tree-colours-by-relationship.html',
    person: 'family-tree-colours-by-person.html'
};

function replaceOnce(source, before, after) {
    const parts = source.split(before);
    if (parts.length !== 2) throw new Error('Preview source changed near: ' + before.slice(0, 90));
    return parts[0] + after + parts[1];
}

const previewState = `
// Preview display metadata is isolated from family records and production saves.
let previewPersonColours = Object.create(null);
function previewContrast(hex) {
    const luminance = value => {
        const rgb = [1, 3, 5].map(index => parseInt(value.slice(index, index + 2), 16) / 255)
            .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
        return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    };
    return (luminance(hex) + 0.05) / (luminance('#0f172a') + 0.05);
}
function restorePreviewColours(raw) {
    const result = Object.create(null);
    const used = new Set();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
    for (const [id, value] of Object.entries(raw)) {
        if (!Object.hasOwn(familyData, id) || typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) continue;
        const colour = value.toLowerCase();
        if (used.has(colour) || previewContrast(colour) < 4.5) continue;
        result[id] = colour;
        used.add(colour);
    }
    return result;
}
`;

const previewApp = `
const PREVIEW_ROLE_NAMES = {
    self: 'निवड · Selected', parent: 'पालक · Parent', spouse: 'जोडीदार · Spouse',
    sibling: 'भावंड · Sibling', child: 'मूल · Child'
};
function ensurePreviewPersonColours() {
    const ids = Object.keys(familyData).sort();
    const missing = ids.filter(id => !Object.hasOwn(previewPersonColours, id));
    if (!missing.length) return;
    const neighbours = new Map(ids.map(id => [id, new Set()]));
    for (const [id, person] of Object.entries(familyData)) {
        const visible = [...new Set([id, ...RELATION_FIELDS.flatMap(field => person[field])])];
        for (const first of visible) for (const second of visible) {
            if (first !== second && neighbours.has(first) && neighbours.has(second)) neighbours.get(first).add(second);
        }
    }
    const candidates = [];
    const candidateFills = new Set();
    const hueCount = Math.max(72, ids.length * 2);
    for (const lightness of [0.6, 0.68, 0.76, 0.84]) for (let index = 0; index < hueCount; index++) {
        const fill = d3.hsl(index * 360 / hueCount, 0.78, lightness).formatHex();
        if (previewContrast(fill) >= 4.5 && !candidateFills.has(fill)) {
            candidateFills.add(fill);
            candidates.push({ fill, lab: d3.lab(fill) });
        }
    }
    const used = new Set(Object.values(previewPersonColours));
    const assigned = new Map(Object.entries(previewPersonColours).map(([id, fill]) => [id, d3.lab(fill)]));
    const distance = (first, second) => Math.hypot(first.l - second.l, first.a - second.a, first.b - second.b);
    missing.sort((first, second) => neighbours.get(second).size - neighbours.get(first).size || (first < second ? -1 : first > second ? 1 : 0));
    for (const id of missing) {
        const close = [...neighbours.get(id)].map(other => assigned.get(other)).filter(Boolean);
        const all = [...assigned.values()];
        let best;
        let bestScore = -1;
        for (const candidate of candidates) {
            if (used.has(candidate.fill)) continue;
            const nearby = close.length ? close : all;
            const separation = nearby.length ? Math.min(...nearby.map(lab => distance(candidate.lab, lab))) : 1000;
            const globalSeparation = all.length ? Math.min(...all.map(lab => distance(candidate.lab, lab))) : 1000;
            const score = separation + globalSeparation * 0.001;
            if (score > bestScore) { best = candidate; bestScore = score; }
        }
        if (!best) throw new Error('The preview could not allocate a readable person colour.');
        previewPersonColours[id] = best.fill;
        used.add(best.fill);
        assigned.set(id, best.lab);
    }
}
function fitPreviewRole(selection) {
    selection.each(function () {
        const text = d3.select(this);
        if (this.getComputedTextLength() <= 66) return;
        const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('mr', { granularity: 'grapheme' }) : null;
        const parts = segmenter ? Array.from(segmenter.segment(text.text()), part => part.segment) : Array.from(text.text());
        while (parts.length && this.getComputedTextLength() > 66) {
            parts.pop();
            text.text(parts.join('').trimEnd() + '…');
        }
    });
}
function renderPreviewLegend(graph) {
    if (PREVIEW_MODE !== 'person') return;
    const legend = document.querySelector('.legend');
    legend.classList.add('person-legend');
    legend.replaceChildren();
    const heading = document.createElement('div');
    heading.className = 'legend-heading';
    heading.textContent = 'या दृश्यातील व्यक्तींचे रंग (People in this view) · नाते वर्तुळात (Relationship inside each circle)';
    legend.appendChild(heading);
    for (const node of graph.nodes) {
        const item = document.createElement('div');
        item.className = 'legend-item';
        const marker = document.createElement('span');
        marker.className = 'legend-color' + (node.relType === 'self' ? ' legend-color-selected' : '');
        marker.style.backgroundColor = getNodeFill(node);
        marker.style.borderColor = getNodeStroke(node);
        const name = document.createElement(node.relType === 'self' ? 'strong' : 'span');
        name.textContent = node.mr + ' / ' + node.en;
        item.append(marker, name);
        legend.appendChild(item);
    }
}
`;

const previewCss = `
        /* Deliberately bright fills in BOTH themes; name contrast remains strong. */
        :root, [data-theme="dark"] {
            --focus-color: #f8fafc;
            --parent-color: #e879f9;
            --spouse-color: #facc15;
            --sibling-color: #60a5fa;
            --child-color: #fb923c;
            --unknown-color: #cbd5e1;
            --text-on-node: #0f172a;
            --focus-stroke: #0f172a;
            --parent-stroke: #701a75;
            --spouse-stroke: #854d0e;
            --sibling-stroke: #1e3a8a;
            --child-stroke: #9a3412;
            --unknown-stroke: #334155;
            --identity-stroke: #0f172a;
            --identity-selection-stroke: #0f172a;
        }
        :root { --focus-color: #8794a6; }
        [data-theme="dark"] { --focus-color: #f8fafc; --identity-selection-stroke: #f8fafc; }
        .node-role { font-size: 7.5px; font-weight: 700; fill: var(--text-on-node); text-anchor: middle; pointer-events: none; }
        .legend-color, .legend-color-selected { box-sizing: border-box; width: 20px; height: 20px; }
        .preview-banner { box-sizing: border-box; width: 100%; max-width: 1400px; margin-bottom: 16px; padding: 12px 16px; border: 1px solid var(--graph-border); border-radius: 8px; background: var(--card-bg); line-height: 1.5; }
        .preview-banner p { margin: 4px 0; }
        .preview-banner a { color: var(--text-color); text-underline-offset: 3px; }
        .person-legend { max-height: 140px; overflow-y: auto; flex-shrink: 0; }
        .person-legend .legend-item { max-width: 100%; overflow-wrap: anywhere; align-items: flex-start; }
        .person-legend .legend-item span:last-child, .person-legend .legend-item strong { min-width: 0; }
`;

export function buildPreview(source, mode) {
    if (!Object.hasOwn(previewFiles, mode)) throw new Error('Unknown preview: ' + mode);
    const embeddedMatch = source.match(/<script id="family-data" type="application\/json">([\s\S]*?)<\/script>/);
    if (!embeddedMatch) throw new Error('Family data not found.');
    const embedded = JSON.parse(embeddedMatch[1]);
    embedded.theme = 'dark';
    embedded.previewMode = mode;
    embedded.previewPersonColours = {};
    let html = replaceOnce(source, embeddedMatch[1], '\n' + JSON.stringify(embedded, null, 2).replace(/</g, '\\u003c') + '\n');
    html = replaceOnce(html, '<html lang="mr" data-theme="light">', '<html lang="mr" data-theme="dark">');
    html = replaceOnce(html, '</title>', ' — Preview ' + (mode === 'relationship' ? 'A: Relationships' : 'B: People') + '</title>');
    html = replaceOnce(html, '    </style>', previewCss + '\n    </style>');
    const other = mode === 'relationship' ? 'person' : 'relationship';
    const label = mode === 'relationship' ? 'A · Colours by relationship' : 'B · Colours by individual';
    const description = mode === 'relationship'
        ? 'People with the same relationship share a colour. The selected person is white in dark mode and silver in light mode.'
        : 'Each person has a unique colour assignment that stays with them as you navigate. Relationship captions stay inside the circles.';
    const banner = `<aside class="preview-banner"><strong>${label}</strong><p>${description}</p><a href="${previewFiles[other]}">Compare ${other === 'person' ? 'B · Colours by individual' : 'A · Colours by relationship'}</a><p>Preview only · Saved changes stay separate from your current tree. Pick a design before replacing it.</p></aside>\n`;
    html = replaceOnce(html, '    <h1>', '    ' + banner + '    <h1>');
    html = replaceOnce(html, "const STORAGE_KEY = 'family-tree-ganpatrao-narayan-v1';", `const STORAGE_KEY = 'family-tree-colour-preview-${mode}-v1';`);
    html = replaceOnce(html, 'let unreadableSavedData = false;', 'let unreadableSavedData = false;\n' + previewState);
    html = replaceOnce(html, '    familyData = chosen.familyData;', '    familyData = chosen.familyData;\n    previewPersonColours = restorePreviewColours(chosen.previewPersonColours);');
    html = replaceOnce(html, '        familyData\n    };', `        familyData,\n        previewMode: '${mode}',\n        previewPersonColours: { ...previewPersonColours }\n    };`);
    html = replaceOnce(html, "link.download = 'family-tree-saved.html';", `link.download = '${previewFiles[mode]}';`);
    html = replaceOnce(html, 'function getNodeColor(node, suffix) {', `const PREVIEW_MODE = '${mode}';\n` + previewApp + '\nfunction getNodeColor(node, suffix) {');
    if (mode === 'person') {
        const legend = html.match(/            <div class="legend">[\s\S]*?\n            <\/div>/);
        if (!legend) throw new Error('The source legend was not found.');
        html = replaceOnce(html, legend[0], '            <div class="legend person-legend"><div class="legend-heading">या दृश्यातील व्यक्तींचे रंग (People in this view)</div><span>Colours identify people; relationships are labelled inside the circles.</span></div>');
        html = replaceOnce(html, "function getNodeFill(node) { return getNodeColor(node, 'color'); }", 'function getNodeFill(node) { ensurePreviewPersonColours(); return previewPersonColours[node.id]; }');
        html = replaceOnce(html, "function getNodeStroke(node) { return getNodeColor(node, 'stroke'); }", "function getNodeStroke(node) { return getComputedStyle(document.documentElement).getPropertyValue(node.relType === 'self' ? '--identity-selection-stroke' : '--identity-stroke').trim(); }");
    }
    html = replaceOnce(html, "    entered.append('text').attr('class', 'node-sublabel');", "    entered.append('text').attr('class', 'node-sublabel');\n    entered.append('text').attr('class', 'node-role').attr('y', 43);");
    html = replaceOnce(html, "    allNodes.select('title').text(d => `${d.mr}\\n${d.en}`);", "    allNodes.select('title').text(d => `${d.mr}\\n${d.en}\\n${PREVIEW_ROLE_NAMES[d.relType] || 'नाते · Relative'}`);");
    html = replaceOnce(html, "    allNodes.select('.node-sublabel').text(d => d.en).call(wrapText, 84, 14, 18);", "    allNodes.select('.node-sublabel').text(d => d.en).call(wrapText, 84, 14, 18);\n    allNodes.select('.node-role').text(d => PREVIEW_ROLE_NAMES[d.relType] || 'नाते · Relative').call(fitPreviewRole);");
    html = replaceOnce(html, '    hasRendered = true;', '    renderPreviewLegend(graph);\n    hasRendered = true;');
    html = replaceOnce(html, '    saveFamilyTree();\n}\n\nfunction dragstarted', '    renderPreviewLegend(activeGraph);\n    saveFamilyTree();\n}\n\nfunction dragstarted');
    return html;
}

export function buildPreviews(destination) {
    const source = readPreviewSource();
    fs.mkdirSync(destination, { recursive: true });
    for (const mode of Object.keys(previewFiles)) {
        const output = path.join(destination, previewFiles[mode]);
        fs.writeFileSync(output, buildPreview(source, mode));
        console.log(output);
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const destination = process.argv[2];
    if (!destination) throw new Error('Usage: node family-tree/previews/build-colour-previews.mjs <output-directory>');
    buildPreviews(path.resolve(destination));
}
