import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const d3Code = fs.readFileSync(new URL('../node_modules/d3/dist/d3.min.js', import.meta.url), 'utf8');
const scripts = ['tree-state', 'tree-model', 'tree-app'].map(id => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`))[1]);
const KEY = 'family-tree-ganpatrao-narayan-v1';

function launch({ saved, reducedMotion = true, markup = html } = {}) {
    // Run actual D3 against a DOM model, without a browser, external resources, or network requests.
    const dom = new JSDOM(markup, { url: 'https://family-tree.test/', runScripts: 'outside-only', pretendToBeVisual: true });
    const { window } = dom;
    window.matchMedia = () => ({ matches: reducedMotion });
    const container = window.document.getElementById('graph-container');
    Object.defineProperties(container, { clientWidth: { value: 1400 }, clientHeight: { value: 740 } });
    window.SVGElement.prototype.getComputedTextLength = function () {
        const size = this.classList.contains('node-label') ? 17 : 13;
        return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(this.textContent)].length * size * .65;
    };
    window.confirm = () => true;
    window.alert = text => { throw new Error('Unexpected alert: ' + text); };
    if (saved) window.localStorage.setItem(KEY, saved);
    window.eval(d3Code);
    const source = markup === html ? scripts : ['tree-state', 'tree-model', 'tree-app'].map(id => markup.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`))[1]);
    window.eval(source.join('\n') + `
        window.testTree = {
            update, setTreeView, resetToInitial, searchPerson, selectSearchResult, addPerson, toggleTheme,
            saveFamilyTree, downloadSavedHtml, dragstarted, dragged, dragended, centerSelected,
            createFamilyModel, familyTreeGraph,
            get data() { return familyData; }, get graph() { return activeGraph; },
            get selected() { return activePerspectiveId; }, get mode() { return treeViewMode; },
            graphFor(id, mode) { return familyTreeGraph(createFamilyModel(familyData), id, mode); }
        };`);
    window.d3.timerFlush();
    return { dom, window, document: window.document, api: window.testTree,
        flush: () => window.d3.timerFlush(), close: () => window.close() };
}

function assertSoundGraph(graph) {
    assert.equal(new Set(graph.nodes.map(person => person.id)).size, graph.nodes.length);
    const people = new Map(graph.nodes.map(person => [person.id, person]));
    for (const person of graph.nodes) {
        assert.ok(Number.isFinite(person.x) && Number.isFinite(person.y));
        for (const parentId of graph.model.parentsByChild.get(person.id)) {
            if (people.has(parentId)) assert.ok(people.get(parentId).y < person.y, `${parentId} should be above ${person.id}`);
        }
    }
    for (const link of graph.links) {
        if (link.type !== 'partner') continue;
        const ids = link.people.map(person => typeof person === 'string' ? person : person.id);
        assert.equal(people.get(ids[0]).y, people.get(ids[1]).y);
    }
    for (let i = 0; i < graph.nodes.length; i++) for (let j = i + 1; j < graph.nodes.length; j++) {
        const a = graph.nodes[i], b = graph.nodes[j];
        assert.ok(Math.abs(a.x - b.x) >= 192 || Math.abs(a.y - b.y) >= 94, `Overlapping people: ${a.id} and ${b.id}`);
    }
}

test('Initial branch is a four-generation tree with couples and shared child connectors', () => {
    const page = launch();
    try {
        assert.equal(page.api.mode, 'branch');
        assert.equal(page.document.querySelectorAll('.person').length, 8);
        assert.equal(page.document.querySelectorAll('.generation-label').length, 4);
        assert.equal(page.document.querySelectorAll('.tree-link.partner').length, 3);
        assert.equal(page.document.querySelectorAll('.tree-link.family').length, 3);
        assert.equal(page.document.querySelector('[data-person-id="madhuri"]').getAttribute('aria-pressed'), 'true');
        assertSoundGraph(page.api.graph);
        const children = page.api.graph.links.find(link => link.type === 'family' && link.children.some(child => child.id === 'pratik'));
        assert.deepEqual(Array.from(children.children, child => child.id).sort(), ['pratik', 'tanvi']);
        const path = page.document.querySelectorAll('.tree-link.family')[2].getAttribute('d');
        assert.ok(path.includes('H') && path.includes('V'), 'Child lines should use family-tree elbows');
    } finally { page.close(); }
});

test('Whole-family view displays all 80 people once without fabricating missing ancestors', () => {
    const page = launch();
    try {
        page.api.setTreeView('whole'); page.flush();
        assert.equal(page.document.querySelectorAll('.person').length, 80);
        assert.equal(page.api.graph.layout.roots.length, 3);
        assert.equal(page.api.graph.model.parentsByChild.get('ganpatrao').size, 0);
        const tie = page.api.graph.links.find(link => link.type === 'sibling');
        assert.deepEqual(Array.from(tie.people, person => person.id).sort(), ['ganpatrao', 'narayan']);
        assert.equal(page.api.graph.nodeById.get('nitin_t').generation, 0);
        assert.match(page.document.getElementById('tree-summary').textContent, /80 of 80/);
        assertSoundGraph(page.api.graph);
    } finally { page.close(); }
});

test('Every selectable person has a valid, non-overlapping hierarchical branch', () => {
    const page = launch();
    try {
        for (const id of Object.keys(page.api.data)) {
            const graph = page.api.graphFor(id, 'branch');
            assert.ok(graph.nodes.some(person => person.id === id));
            assertSoundGraph(graph);
        }
    } finally { page.close(); }
});

test('Inconsistent spouse records remain in the data and are explicitly flagged', () => {
    const page = launch();
    try {
        assert.equal(page.api.data.ashwini.spouses.length, 3);
        assert.equal(page.api.graph.model.notes.length, 3);
        assert.equal(page.document.getElementById('data-notes').hidden, false);
        assert.match(page.document.getElementById('data-notes-list').textContent, /Ashwini/);
        assert.equal(page.api.graph.model.partnerPairs.some(pair => pair.includes('ashwini')), false);
    } finally { page.close(); }
});

test('Keyboard selection changes the branch, while selecting in whole-family view preserves all people', () => {
    const page = launch();
    try {
        page.document.querySelector('[data-person-id="pratik"]').dispatchEvent(new page.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        page.flush();
        assert.equal(page.api.selected, 'pratik');
        assert.equal(page.api.graph.nodes.length, 7);
        page.api.setTreeView('whole'); page.flush();
        page.api.update('madhuri'); page.flush();
        assert.equal(page.api.graph.nodes.length, 80);
        assert.equal(page.api.selected, 'madhuri');
        assertSoundGraph(page.api.graph);
    } finally { page.close(); }
});

test('Marathi search and duplicate-name selection find the intended person', () => {
    const page = launch();
    try {
        const input = page.document.getElementById('search-input');
        input.value = 'Saraswati'; page.api.searchPerson();
        const select = page.document.getElementById('search-matches');
        assert.equal(select.hidden, false);
        assert.equal(select.options.length, 3);
        assert.match(select.textContent, /Parents:|Spouse:/);
        select.value = 'saraswati_j';
        select.dispatchEvent(new page.window.Event('change', { bubbles: true })); page.flush();
        assert.equal(page.api.selected, 'saraswati_j');
        input.value = 'प्रतिक';
        input.dispatchEvent(new page.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); page.flush();
        assert.equal(page.api.selected, 'pratik');
        input.value = 'NoSuchPerson'; page.api.searchPerson();
        assert.match(page.document.getElementById('search-status').textContent, /No matching/);
    } finally { page.close(); }
});

test('Adding a child saves the new generation and restores data, theme, and view mode', () => {
    const page = launch(); let reopened;
    try {
        page.api.update('pratik'); page.flush();
        page.document.getElementById('add-mr-name').value = 'चाचणी';
        page.document.getElementById('add-en-name').value = 'New Child';
        page.document.getElementById('add-relationship').value = 'child';
        page.api.addPerson(); page.flush();
        const child = Object.values(page.api.data).find(person => person.en === 'New Child');
        assert.ok(child);
        assert.equal(page.api.graph.nodeById.get(child.id).generation, 4);
        page.api.setTreeView('whole'); page.api.toggleTheme(); page.flush();
        reopened = launch({ saved: page.window.localStorage.getItem(KEY) });
        assert.equal(Object.keys(reopened.api.data).length, 81);
        assert.equal(reopened.api.mode, 'whole');
        assert.equal(reopened.document.documentElement.getAttribute('data-theme'), 'dark');
        assert.equal(reopened.api.selected, 'pratik');
        assertSoundGraph(reopened.api.graph);
    } finally { reopened?.close(); page.close(); }
});

test('Dragging moves partners together horizontally without changing generations', () => {
    const page = launch();
    try {
        const selected = page.api.graph.nodeById.get('madhuri');
        const partner = page.api.graph.nodeById.get('rajiv');
        const x = selected.x, px = partner.x, y = selected.y;
        page.api.dragstarted({}, selected);
        page.api.dragged({ x: x + 70, y: 9000 }, selected);
        page.api.dragended({ x: x + 70, y: 9000 }, selected); page.flush();
        assert.equal(selected.x, x + 70);
        assert.equal(partner.x, px + 70);
        assert.equal(selected.y, y);
        assert.equal(partner.y, y);
        page.document.querySelector('[data-person-id="madhuri"]').dispatchEvent(new page.window.MouseEvent('dblclick', { bubbles: true })); page.flush();
        assert.equal(selected.x, x);
        assertSoundGraph(page.api.graph);
    } finally { page.close(); }
});

test('Downloaded HTML reopens as a hierarchy without duplicated graph or stale search options', async () => {
    const page = launch(); let reopened;
    try {
        page.document.getElementById('search-input').value = 'Saraswati'; page.api.searchPerson();
        let blob;
        page.window.Blob = Blob;
        page.window.URL.createObjectURL = value => { blob = value; return 'blob:test'; };
        page.window.URL.revokeObjectURL = () => {};
        page.window.HTMLAnchorElement.prototype.click = function () {};
        page.api.downloadSavedHtml();
        const downloaded = await blob.text();
        const parsed = new JSDOM(downloaded);
        assert.equal(parsed.window.document.querySelectorAll('.tree-viewport').length, 0);
        assert.equal(parsed.window.document.getElementById('search-matches').children.length, 0);
        parsed.window.close();
        reopened = launch({ markup: downloaded });
        assert.equal(reopened.document.querySelectorAll('.tree-viewport').length, 1);
        assert.equal(reopened.api.graph.nodes.length, 8);
        assertSoundGraph(reopened.api.graph);
    } finally { reopened?.close(); page.close(); }
});

test('Rapid changes keep gradual animation, and reduced motion skips it', async () => {
    const page = launch({ reducedMotion: false });
    try {
        page.api.update('balkrishna'); page.flush();
        await new Promise(resolve => setTimeout(resolve, 100));
        assert.ok(page.api.graph.nodes.some(person => Math.abs(person.drawX - person.x) > .1));
        page.api.setTreeView('whole');
        page.api.setTreeView('branch');
        page.api.update('tanvi');
        await new Promise(resolve => setTimeout(resolve, 1100)); page.flush();
        assert.equal(page.api.selected, 'tanvi');
        assert.equal(page.document.querySelectorAll('.person').length, page.api.graph.nodes.length);
        for (const person of page.api.graph.nodes) { assert.equal(person.drawX, person.x); assert.equal(person.drawY, person.y); }
        for (const path of page.document.querySelectorAll('.tree-link')) assert.doesNotMatch(path.getAttribute('d'), /NaN|undefined|Infinity/);
    } finally { page.close(); }
    const still = launch();
    try {
        still.api.setTreeView('whole'); still.flush();
        for (const person of still.api.graph.nodes) { assert.equal(person.drawX, person.x); assert.equal(person.drawY, person.y); }
    } finally { still.close(); }
});

test('Cyclic records cannot hang the hierarchy or fabricate parent generations', () => {
    const page = launch();
    try {
        const fixture = {
            a: { id: 'a', mr: 'अ', en: 'A', spouses: [], siblings: [], parents: ['b'], children: ['b'] },
            b: { id: 'b', mr: 'ब', en: 'B', spouses: [], siblings: [], parents: ['a'], children: ['a'] }
        };
        const model = page.api.createFamilyModel(fixture);
        assert.match(model.notes.join(' '), /cycle/);
        const graph = page.api.familyTreeGraph(model, 'a', 'whole');
        assert.equal(graph.nodes.length, 2);
        graph.nodes.forEach(person => assert.ok(Number.isFinite(person.x) && Number.isFinite(person.y)));
    } finally { page.close(); }
});

test('Single-parent and independent co-parent records keep every known parent without inventing a spouse', () => {
    const page = launch();
    try {
        const fixture = {
            a: { id: 'a', mr: 'अ', en: 'A', spouses: [], siblings: [], parents: [], children: ['c', 'd'] },
            b: { id: 'b', mr: 'ब', en: 'B', spouses: [], siblings: [], parents: [], children: ['d'] },
            c: { id: 'c', mr: 'क', en: 'C', spouses: [], siblings: [], parents: ['a'], children: [] },
            d: { id: 'd', mr: 'ड', en: 'D', spouses: [], siblings: [], parents: ['a', 'b'], children: [] }
        };
        const model = page.api.createFamilyModel(fixture);
        const graph = page.api.familyTreeGraph(model, 'd', 'whole');
        assert.equal(graph.nodes.length, 4);
        assert.equal(graph.links.some(link => link.type === 'partner'), false);
        const dLink = graph.links.find(link => link.type === 'family' && link.children.includes('d'));
        assert.deepEqual(Array.from(dLink.parents).sort(), ['a', 'b']);
        assertSoundGraph(graph);
    } finally { page.close(); }
});
