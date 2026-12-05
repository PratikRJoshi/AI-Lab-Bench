import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { JSDOM } from '../node_modules/jsdom/lib/api.js';
import { buildPreview, readPreviewSource } from './build-colour-previews.mjs';

const productionPath = new URL('../index.html', import.meta.url);
const productionBefore = fs.readFileSync(productionPath, 'utf8');
const base = readPreviewSource();
const d3Code = fs.readFileSync(new URL('../node_modules/d3/dist/d3.min.js', import.meta.url), 'utf8');
const extract = (html, id) => html.match(new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)<\\/script>`))[1];
const originalPeople = JSON.parse(extract(base, 'family-data')).familyData;
const PRODUCTION_KEY = 'family-tree-ganpatrao-narayan-v1';
let checks = 0;
function check(label, action) { action(); checks++; console.log('PASS ' + label); }

check('Preview generation preserves current production and the frozen comparison geometry', () => {
    const frozen = execFileSync('git', ['show', '375a787:family-tree/index.html'], { encoding: 'utf8', cwd: new URL('../../', import.meta.url) });
    assert.equal(base, frozen);
    assert.equal(extract(productionBefore, 'tree-state'), extract(base, 'tree-state'), 'Production save behavior changed');
    assert.equal(extract(productionBefore, 'family-data'), extract(base, 'family-data'), 'Family snapshot changed');
    const chosen = new JSDOM(productionBefore), reference = new JSDOM(buildPreview(base, 'relationship'));
    try {
        for (const theme of ['light', 'dark']) {
            chosen.window.document.documentElement.setAttribute('data-theme', theme);
            reference.window.document.documentElement.setAttribute('data-theme', theme);
            for (const role of ['focus', 'parent', 'spouse', 'sibling', 'child', 'unknown']) for (const suffix of ['color', 'stroke']) {
                const property = '--' + role + '-' + suffix;
                assert.equal(chosen.window.getComputedStyle(chosen.window.document.documentElement).getPropertyValue(property).trim(),
                    reference.window.getComputedStyle(reference.window.document.documentElement).getPropertyValue(property).trim());
            }
        }
    } finally { chosen.window.close(); reference.window.close(); }
    for (const mode of ['relationship', 'person']) {
        const preview = buildPreview(base, mode);
        const staticDocument = new JSDOM(preview).window.document;
        if (mode === 'person') {
            assert.equal(staticDocument.querySelectorAll('.legend-color').length, 0);
            assert.ok(staticDocument.querySelector('.legend').textContent.includes('People in this view'));
        }
        staticDocument.defaultView.close();
        for (const [start, end] of [['layoutPerspectiveGraph', 'linkEndpoints'], ['linkEndpoints', 'fitNameLines'], ['drawLink', 'update']]) {
            const section = base.slice(base.indexOf('function ' + start + '('), base.indexOf('function ' + end + '('));
            assert.ok(preview.includes(section), start + ' was changed');
        }
    }
    assert.equal(fs.readFileSync(productionPath, 'utf8'), productionBefore);
});

function launch(mode, { markup = buildPreview(base, mode), saved, reduced = true } = {}) {
    const dom = new JSDOM(markup, { url: 'https://family-tree.test/', runScripts: 'outside-only', pretendToBeVisual: true });
    const { window } = dom;
    window.matchMedia = () => ({ matches: reduced });
    window.alert = value => { throw new Error('Unexpected alert: ' + value); };
    window.confirm = () => false;
    Object.defineProperty(window.SVGSVGElement.prototype, 'viewBox', { get() {
        const [x, y, width, height] = this.getAttribute('viewBox').split(/[ ,]+/).map(Number);
        return { baseVal: { x, y, width, height } };
    } });
    window.SVGElement.prototype.getComputedTextLength = function () {
        const element = this.tagName === 'tspan' ? this.parentNode : this;
        const size = element.classList.contains('node-label') ? 14 : element.classList.contains('node-role') ? 7.5 : 12;
        return [...new Intl.Segmenter('mr', { granularity: 'grapheme' }).segment(this.textContent)].length * size * 0.65;
    };
    window.localStorage.setItem(PRODUCTION_KEY, 'production-save-sentinel');
    if (saved) window.localStorage.setItem('family-tree-colour-preview-' + mode + '-v1', saved);
    window.eval(d3Code);
    window.eval(extract(markup, 'tree-state') + '\n' + extract(markup, 'tree-app') + `
        window.preview = { update, toggleTheme, addPerson, resetToInitial, createSnapshot, downloadSavedHtml,
            getNodeFill, getNodeStroke, previewContrast, dragstarted, dragged, dragended,
            get graph() { return activeGraph; }, get colours() { return previewPersonColours; },
            get data() { return familyData; }, get selected() { return activePerspectiveId; } };`);
    window.d3.timerFlush();
    return { window, document: window.document, api: window.preview,
        flush: () => window.d3.timerFlush(), close: () => window.close() };
}

function verifyView(page, mode) {
    const { window, document, api } = page;
    const groups = [...document.querySelectorAll('.node-group')];
    assert.equal(groups.length, api.graph.nodes.length);
    const foreground = window.getComputedStyle(document.documentElement).getPropertyValue('--text-on-node').trim();
    assert.equal(foreground, '#0f172a');
    const luminance = hex => {
        const c = window.d3.rgb(hex);
        const linear = [c.r, c.g, c.b].map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
        return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
    };
    const contrast = (first, second) => (Math.max(luminance(first), luminance(second)) + .05) / (Math.min(luminance(first), luminance(second)) + .05);
    const background = window.getComputedStyle(document.documentElement).getPropertyValue('--card-bg').trim();
    for (const group of groups) {
        const person = group.__data__;
        const circle = group.querySelector('circle');
        const fill = window.d3.color(circle.getAttribute('fill')).formatHex();
        assert.equal(fill, api.getNodeFill(person));
        assert.ok(api.previewContrast(fill) >= 4.5);
        assert.equal(circle.getAttribute('r'), '58');
        assert.ok(group.querySelector('title').textContent.startsWith(person.mr + '\n' + person.en + '\n'));
        assert.ok(contrast(fill, background) >= 3 || contrast(api.getNodeStroke(person), background) >= 3);
        if (mode === 'relationship' && person.relType === 'self') assert.ok(contrast(fill, background) >= 3);
        assert.ok(group.querySelector('.node-role').textContent.length > 0);
        assert.equal(+group.querySelector('.node-role').getAttribute('y'), 43);
        const caption = group.querySelector('.node-role');
        assert.equal(caption.hasAttribute('lengthAdjust'), false);
        assert.ok(caption.getComputedTextLength() <= 66);
        for (const label of group.querySelectorAll('.node-label, .node-sublabel')) assert.ok(label.children.length <= 2);
        for (const other of api.graph.nodes) if (other !== person) assert.ok(Math.hypot(person.x - other.x, person.y - other.y) > 120);
    }
    const segments = [...document.querySelectorAll('.link')].map(line => {
        const start = { x: +line.getAttribute('x1'), y: +line.getAttribute('y1') };
        const end = { x: +line.getAttribute('x2'), y: +line.getAttribute('y2') };
        const { source, target } = line.__data__;
        assert.ok(Math.hypot(start.x - source.x, start.y - source.y) >= 61.99);
        assert.ok(Math.hypot(end.x - target.x, end.y - target.y) >= 61.99);
        for (const person of api.graph.nodes) {
            if (person === source || person === target) continue;
            const dx = end.x - start.x, dy = end.y - start.y;
            const ratio = Math.max(0, Math.min(1, ((person.x - start.x) * dx + (person.y - start.y) * dy) / (dx * dx + dy * dy)));
            assert.ok(Math.hypot(person.x - start.x - ratio * dx, person.y - start.y - ratio * dy) > 60);
        }
        return [start, end];
    });
    const turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    for (let i = 0; i < segments.length; i++) for (let j = i + 1; j < segments.length; j++) {
        const [a, b] = segments[i], [c, d] = segments[j];
        assert.equal(turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0, false);
    }
    const markers = [...document.querySelectorAll('.legend-color')];
    if (mode === 'person') {
        assert.equal(markers.length, groups.length);
        for (let index = 0; index < markers.length; index++) {
            assert.equal(window.d3.color(markers[index].style.backgroundColor).formatHex(), api.getNodeFill(api.graph.nodes[index]));
            assert.equal(window.d3.color(markers[index].style.borderColor).formatHex(), api.getNodeStroke(api.graph.nodes[index]));
            assert.ok(markers[index].nextElementSibling.textContent.includes(api.graph.nodes[index].en));
        }
    } else {
        assert.equal(markers.length, 5);
        const roles = ['self', 'parent', 'spouse', 'sibling', 'child'];
        for (let index = 0; index < markers.length; index++) {
            const variable = roles[index] === 'self' ? 'focus' : roles[index];
            assert.ok(markers[index].getAttribute('style').includes('var(--' + variable + '-color)'));
            assert.equal(api.getNodeFill({ relType: roles[index] }), window.getComputedStyle(document.documentElement).getPropertyValue('--' + variable + '-color').trim());
        }
    }
    assert.equal(window.localStorage.getItem(PRODUCTION_KEY), 'production-save-sentinel');
}

const comparison = {};
for (const mode of ['relationship', 'person']) {
    const page = launch(mode);
    try {
        comparison[mode] = { background: '#0f172a', roleColours: mode === 'relationship' ? Object.fromEntries(['self', 'parent', 'spouse', 'sibling', 'child'].map(role => [role, page.api.getNodeFill({ relType: role })])) : {}, nodes: page.api.graph.nodes.map(person => ({
            id: person.id, en: person.en, mr: person.mr, role: person.relType,
            x: person.x, y: person.y, fill: page.api.getNodeFill(person), stroke: page.api.getNodeStroke(person)
        })) };
        check(mode + ': preserves all 80 family records and starts at Ganpatrao', () => {
            assert.deepEqual(JSON.parse(JSON.stringify(page.api.data)), Object.fromEntries(Object.entries(originalPeople).map(([id, person]) => [id, {
                ...person, parents: person.parents || [], spouses: person.spouses || [], siblings: person.siblings || [], children: person.children || []
            }])));
            assert.equal(page.api.selected, 'ganpatrao');
        });
        const initial = JSON.stringify(page.api.colours);
        check(mode + ': all 80 perspectives have readable names, fitted captions and an accurate legend in both themes', () => {
            let smallestDistance = Infinity;
            const colourDistance = (first, second) => {
                const a = page.window.d3.lab(first), b = page.window.d3.lab(second);
                return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b);
            };
            if (mode === 'relationship') {
                const fills = Object.values(comparison[mode].roleColours);
                for (let i = 0; i < fills.length; i++) for (let j = i + 1; j < fills.length; j++) smallestDistance = Math.min(smallestDistance, colourDistance(fills[i], fills[j]));
            }
            for (const theme of ['dark', 'light']) {
                if (page.document.documentElement.getAttribute('data-theme') !== theme) { page.api.toggleTheme(); page.flush(); }
                if (mode === 'relationship') {
                    const fills = ['self', 'parent', 'spouse', 'sibling', 'child'].map(role => page.api.getNodeFill({ relType: role }));
                    for (let i = 0; i < fills.length; i++) for (let j = i + 1; j < fills.length; j++) smallestDistance = Math.min(smallestDistance, colourDistance(fills[i], fills[j]));
                }
                for (const id of Object.keys(page.api.data)) {
                    page.api.update(id, { animate: false }); page.flush(); verifyView(page, mode);
                    if (mode === 'person') {
                        const fills = page.api.graph.nodes.map(node => page.api.getNodeFill(node));
                        for (let i = 0; i < fills.length; i++) for (let j = i + 1; j < fills.length; j++) smallestDistance = Math.min(smallestDistance, colourDistance(fills[i], fills[j]));
                    }
                }
            }
            assert.ok(smallestDistance >= (mode === 'person' ? 20 : 30), 'Colours are numerically too close: Lab distance ' + smallestDistance);
            if (mode === 'person') assert.equal(JSON.stringify(page.api.colours), initial);
        });
        check(mode + ': adding a long bilingual name saves separately and survives reload', () => {
            page.api.resetToInitial(); page.flush();
            page.document.getElementById('add-mr-name').value = 'नवीन व्यक्ती विस्तृत नाव असलेली चाचणी';
            page.document.getElementById('add-en-name').value = 'New Person With A Very Long <b>Name</b>';
            page.document.getElementById('add-relationship').value = 'child';
            page.api.addPerson(); page.flush(); verifyView(page, mode);
            const key = 'family-tree-colour-preview-' + mode + '-v1';
            const snapshot = page.window.localStorage.getItem(key);
            const reopened = launch(mode, { saved: snapshot });
            try {
                assert.equal(Object.keys(reopened.api.data).length, 81);
                assert.equal(reopened.api.selected, 'ganpatrao');
                assert.equal(reopened.window.localStorage.getItem(PRODUCTION_KEY), 'production-save-sentinel');
                if (mode === 'person') assert.deepEqual(JSON.parse(JSON.stringify(reopened.api.colours)), JSON.parse(JSON.stringify(page.api.colours)));
                assert.equal(reopened.document.querySelectorAll('.person-legend b').length, 0, 'Names must be text, not HTML');
            } finally { reopened.close(); }
            if (mode === 'person') for (const [id, colour] of Object.entries(JSON.parse(initial))) assert.equal(page.api.colours[id], colour);
        });
        let blob, filename;
        page.window.Blob = Blob;
        page.window.URL.createObjectURL = value => { blob = value; return 'blob:preview-download'; };
        page.window.URL.revokeObjectURL = () => {};
        page.window.HTMLAnchorElement.prototype.click = function () { filename = this.download; };
        page.api.downloadSavedHtml();
        const portable = await blob.text();
        check(mode + ': downloaded preview reopens with data, colours and its own filename', () => {
            assert.equal(filename, 'family-tree-colours-by-' + mode + '.html');
            const reopened = launch(mode, { markup: portable });
            try {
                assert.equal(Object.keys(reopened.api.data).length, 81);
                verifyView(reopened, mode);
                if (mode === 'person') assert.deepEqual(JSON.parse(JSON.stringify(reopened.api.colours)), JSON.parse(JSON.stringify(page.api.colours)));
            } finally { reopened.close(); }
        });
    } finally { page.close(); }
    check(mode + ': parent, spouse and sibling additions preserve reciprocal relationships and isolated saves', () => {
        for (const role of ['parent', 'spouse', 'sibling']) {
            const added = launch(mode);
            try {
                added.document.getElementById('add-mr-name').value = 'चाचणी';
                added.document.getElementById('add-en-name').value = 'Added ' + role;
                added.document.getElementById('add-relationship').value = role;
                added.api.addPerson(); added.flush(); verifyView(added, mode);
                const person = Object.values(added.api.data).find(person => person.en === 'Added ' + role);
                assert.ok(person[{ parent: 'children', spouse: 'spouses', sibling: 'siblings' }[role]].includes('ganpatrao'));
            } finally { added.close(); }
        }
    });
}

check('Individual assignments are unique; invalid or duplicate saved colours regenerate safely', () => {
    const page = launch('person');
    try {
        assert.equal(new Set(Object.values(page.api.colours)).size, 80);
        const state = JSON.parse(JSON.stringify(page.api.createSnapshot()));
        state.previewPersonColours.ganpatrao = 'url(javascript:alert(1))';
        state.previewPersonColours.saraswati = state.previewPersonColours.narayan;
        state.previewPersonColours.pratik = '#000000';
        const reopened = launch('person', { saved: JSON.stringify(state) });
        try {
            assert.equal(new Set(Object.values(reopened.api.colours)).size, 80);
            verifyView(reopened, 'person');
            assert.ok(Object.values(reopened.api.colours).every(value => /^#[0-9a-f]{6}$/.test(value)));
        } finally { reopened.close(); }
    } finally { page.close(); }
});

for (const mode of ['relationship', 'person']) {
    const page = launch(mode, { reduced: false });
    try {
        page.api.update('balkrishna');
        await new Promise(resolve => setTimeout(resolve, 120));
        page.api.toggleTheme();
        page.api.update('pratik');
        await new Promise(resolve => setTimeout(resolve, 1100));
        page.flush(); verifyView(page, mode);
        const person = page.api.graph.nodes[1];
        page.api.dragstarted({}, person);
        page.api.dragged({ x: 0, y: 0 }, person);
        page.api.dragended({ x: 0, y: 0 }, person);
        await new Promise(resolve => setTimeout(resolve, 1100));
        page.flush();
        check(mode + ': interrupted movement, theme changes and dropped nodes settle safely', () => verifyView(page, mode));
    } finally { page.close(); }
}

if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(comparison, null, 2));
console.log(checks + ' preview checks passed. DOM simulation and deterministic font metrics; not live-browser visual verification.');
