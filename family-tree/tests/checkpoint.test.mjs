import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const embedded = JSON.parse(html.match(/<script id="family-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const stateCode = html.match(/<script id="tree-state">([\s\S]*?)<\/script>/)[1];
const appCode = html.match(/<script id="tree-app">([\s\S]*?)<\/script>/)[1];
const KEY = 'family-tree-ganpatrao-narayan-v1';

function setup({ raw = null, embeddedOverride, readError, writeError, confirm = true } = {}) {
    let saved = raw;
    const elements = new Map();
    const seed = embeddedOverride || structuredClone(embedded);
    const document = {
        documentElement: {
            theme: 'light',
            setAttribute(name, value) { this.theme = value; },
            getAttribute() { return this.theme; }
        },
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, { textContent: id === 'family-data' ? JSON.stringify(seed) : '', value: '', dataset: {} });
            return elements.get(id);
        }
    };
    const sandbox = vm.createContext({ document, console, confirm: () => confirm,
        localStorage: {
            getItem(key) { assert.equal(key, KEY); if (readError) throw readError; return saved; },
            setItem(key, value) { assert.equal(key, KEY); if (writeError) throw writeError; saved = value; }
        }
    });
    vm.runInContext(stateCode, sandbox);
    return { sandbox, document, run: expression => vm.runInContext(expression, sandbox), saved: () => saved,
        status: () => document.getElementById('save-status') };
}

let passed = 0;
function test(name, fn) {
    fn();
    passed++;
    console.log('PASS ' + name);
}

test('Initial load retains all 80 people and safely fills absent relationship lists', () => {
    const page = setup();
    assert.equal(page.run('Object.keys(familyData).length'), 80);
    assert.equal(page.run('activePerspectiveId'), 'ganpatrao');
    assert.equal(page.run('Array.isArray(familyData.ashwini.siblings)'), true);
    assert.equal(page.saved(), null);
});

test('Saved additions and theme survive, while a new session always opens on Ganpatrao', () => {
    const page = setup();
    page.run(`familyData.test = { id: 'test', mr: 'चाचणी', en: 'Test', parents: ['pratik'], spouses: [], siblings: [], children: [] };
        familyData.pratik.children.push('test'); activePerspectiveId = 'test';
        document.documentElement.setAttribute('data-theme', 'dark'); saveFamilyTree();`);
    const reloaded = setup({ raw: page.saved() });
    assert.equal(reloaded.run('Object.keys(familyData).length'), 81);
    assert.equal(reloaded.run('familyData.test.mr'), 'चाचणी');
    assert.equal(reloaded.run('familyData.pratik.children.includes("test")'), true);
    assert.equal(reloaded.run('activePerspectiveId'), 'ganpatrao');
    assert.equal(reloaded.document.documentElement.theme, 'dark');
    assert.match(reloaded.status().textContent, /restored/);
});

test('Corrupt saved data is preserved until the user explicitly replaces it', () => {
    const page = setup({ raw: '{broken json' });
    assert.equal(page.run('Object.keys(familyData).length'), 80);
    assert.equal(page.run('saveFamilyTree()'), false);
    assert.equal(page.saved(), '{broken json');
    assert.equal(page.status().dataset.state, 'error');
    page.run('saveTreeManually()');
    assert.equal(JSON.parse(page.saved()).version, 1);
});

test('Cancelling recovery does not overwrite the damaged save', () => {
    const page = setup({ raw: '{broken json', confirm: false });
    page.run('saveTreeManually()');
    assert.equal(page.saved(), '{broken json');
});

test('Missing-person references in a saved tree are rejected without deleting the saved data', () => {
    const invalid = structuredClone(embedded);
    invalid.familyData.pratik.children.push('missing-person');
    const raw = JSON.stringify(invalid);
    const page = setup({ raw });
    assert.equal(page.saved(), raw);
    assert.equal(page.run('unreadableSavedData'), true);
    assert.equal(page.run('familyData.pratik.children.includes("missing-person")'), false);
});

test('Blocked storage and full storage show honest fallback messages', () => {
    const unavailable = new Error('Not available');
    unavailable.name = 'SecurityError';
    assert.match(setup({ readError: unavailable }).status().textContent, /unavailable/);
    const page = setup({ writeError: new Error('Quota exceeded') });
    assert.equal(page.run('saveFamilyTree()'), false);
    assert.equal(page.status().dataset.state, 'error');
    assert.match(page.status().textContent, /Download saved HTML/);
});

test('A downloaded snapshot wins over an older browser save, including on a different browser', () => {
    const portable = structuredClone(embedded);
    portable.savedAt = 2000;
    portable.activePerspectiveId = 'pratik';
    portable.familyData.pratik.en = 'Portable name';
    const older = structuredClone(embedded);
    older.savedAt = 1000;
    older.activePerspectiveId = 'tanvi';
    older.familyData.pratik.en = 'Browser name';
    const fromPortable = setup({ embeddedOverride: portable, raw: JSON.stringify(older) });
    assert.equal(fromPortable.run('activePerspectiveId'), 'ganpatrao');
    assert.equal(fromPortable.run('familyData.pratik.en'), 'Portable name');
    assert.equal(setup({ embeddedOverride: portable }).run('activePerspectiveId'), 'ganpatrao');
    older.savedAt = 3000;
    const fromBrowser = setup({ embeddedOverride: portable, raw: JSON.stringify(older) });
    assert.equal(fromBrowser.run('activePerspectiveId'), 'ganpatrao');
    assert.equal(fromBrowser.run('familyData.pratik.en'), 'Browser name');
});

test('Portable data cannot accidentally close its script tag when a name contains HTML', () => {
    const page = setup();
    const encoded = page.run(`familyData.pratik.en = '</script><b>Pratik</b>'; serializeSnapshot(createSnapshot());`);
    assert.equal(encoded.includes('</script>'), false);
    assert.equal(JSON.parse(encoded).familyData.pratik.en, '</script><b>Pratik</b>');
});

function setupAppLogic() {
    const page = setup();
    const selection = new Proxy({}, { get: () => () => selection });
    page.sandbox.selection = selection;
    page.sandbox.d3 = { select: () => selection };
    // Exercise the real data, geometry and event functions without launching a browser.
    const functions = appCode.slice(appCode.indexOf('function graphNode('), appCode.lastIndexOf('\nupdate(activePerspectiveId,'));
    page.run(`const layoutNodes = new Map(); const perspectiveOrder = new Map();
        let activeGraph = { nodes: [], links: [] };
        const nodesGroup = selection; const linksGroup = selection; const svg = selection;`);
    vm.runInContext(functions, page.sandbox);
    page.run('update = () => saveFamilyTree();');
    return page;
}

function pointSegmentDistance(point, start, end) {
    const dx = end.x - start.x, dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    const ratio = lengthSquared ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared)) : 0;
    return Math.hypot(point.x - start.x - ratio * dx, point.y - start.y - ratio * dy);
}

function segmentsIntersect(a, b, c, d) {
    const turn = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true;
    return Math.min(pointSegmentDistance(a, c, d), pointSegmentDistance(b, c, d),
        pointSegmentDistance(c, a, b), pointSegmentDistance(d, a, b)) < 1e-7;
}

function assertNoIntersections(graph, page) {
    graph.nodes.forEach(node => { node.drawX = node.x; node.drawY = node.y; });
    for (let i = 0; i < graph.nodes.length; i++) {
        const node = graph.nodes[i];
        assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y));
        for (const other of graph.nodes.slice(i + 1)) {
            assert.ok(Math.hypot(node.x - other.x, node.y - other.y) > 120, `Nodes overlap: ${node.id}, ${other.id}`);
        }
        const [x, y, width, height] = graph.viewBox;
        assert.ok(node.x - 60 >= x && node.x + 60 <= x + width && node.y - 60 >= y && node.y + 60 <= y + height);
    }
    const segments = graph.links.map(link => {
        page.sandbox.checkedLink = link;
        const endpoints = page.run('linkEndpoints(checkedLink)');
        const start = { x: endpoints.x1, y: endpoints.y1 }, end = { x: endpoints.x2, y: endpoints.y2 };
        assert.ok(Math.hypot(start.x - end.x, start.y - end.y) > 0);
        assert.ok(Math.hypot(start.x - link.source.x, start.y - link.source.y) >= 61.99);
        assert.ok(Math.hypot(end.x - link.target.x, end.y - link.target.y) >= 61.99);
        for (const node of graph.nodes) {
            if (node.id === link.source.id || node.id === link.target.id) continue;
            assert.ok(pointSegmentDistance(node, start, end) > 60, `Edge passes through ${node.id}`);
        }
        return [start, end];
    });
    for (let i = 0; i < segments.length; i++) for (let j = i + 1; j < segments.length; j++) {
        assert.equal(segmentsIntersect(...segments[i], ...segments[j]), false, 'Edges intersect');
    }
}

test('Every person has a settled layout with no node overlaps, edge crossings or edges through nodes', () => {
    const page = setupAppLogic();
    for (const id of Object.keys(embedded.familyData)) {
        page.sandbox.focusId = id;
        const graph = page.run('layoutPerspectiveGraph(buildPerspectiveGraph(focusId))');
        assert.equal(graph.nodes[0].id, id);
        assert.equal(graph.links.length, graph.nodes.length - 1);
        assertNoIntersections(graph, page);
    }
});

test('Singletons, pairs and dense families expand without intersections', () => {
    const page = setupAppLogic();
    for (const count of [0, 1, 2, 20, 80, 200]) {
        page.sandbox.denseGraph = { nodes: Array.from({ length: count + 1 }, (_, index) => ({ id: 'person-' + index })),
            links: Array.from({ length: count }, (_, index) => ({ source: 'person-0', target: 'person-' + (index + 1) })) };
        assertNoIntersections(page.run('layoutPerspectiveGraph(denseGraph)'), page);
    }
});

test('Duplicate relationships share one edge and self references do not create loops', () => {
    const page = setupAppLogic();
    const before = page.run('buildPerspectiveGraph("ganpatrao").links.length');
    const graph = page.run(`familyData.ganpatrao.siblings.push('saraswati');
        familyData.ganpatrao.spouses.push('ganpatrao');
        layoutPerspectiveGraph(buildPerspectiveGraph('ganpatrao'));`);
    assert.equal(graph.links.length, before);
    assert.ok(graph.links.some(link => link.relation.includes(' · ')));
    assertNoIntersections(graph, page);
});

test('Home returns to Ganpatrao and a standalone tree missing him opens safely', () => {
    const page = setupAppLogic();
    page.run(`let homePerson; update = id => { homePerson = id; };
        activePerspectiveId = 'pratik'; perspectiveOrder.set('pratik', ['tanvi']); resetToInitial();`);
    assert.equal(page.run('homePerson'), 'ganpatrao');
    assert.equal(page.run('perspectiveOrder.size'), 0);
    const standalone = structuredClone(embedded);
    standalone.familyData = { only: { id: 'only', mr: 'एक', en: 'Only', parents: [], spouses: [], siblings: [], children: [] } };
    assert.equal(setup({ embeddedOverride: standalone }).run('activePerspectiveId'), 'only');
});

test('Short names remain complete and long bilingual names fit at most two lines', () => {
    const page = setupAppLogic();
    page.sandbox.measure = value => [...new Intl.Segmenter('mr', { granularity: 'grapheme' }).segment(value)].length * 10;
    assert.equal(page.run('fitNameLines("प्रतिक", measure, 84).join(" ")'), 'प्रतिक');
    assert.equal(page.run('fitNameLines("Pratik", measure, 84).join(" ")'), 'Pratik');
    for (const name of ['बालकृष्ण (अप्पा) गणपतराव जोशी विस्तृत नाव', 'Balkrishna (Appa) Ganpatrao Joshi Extended Name']) {
        page.sandbox.name = name;
        const lines = Array.from(page.run('fitNameLines(name, measure, 84)'));
        assert.equal(lines.length, 2);
        assert.ok(lines.every(line => page.sandbox.measure(line) <= 84));
        assert.ok(lines.at(-1).endsWith('…'));
    }
});

test('Unbroken names are bounded without splitting Marathi graphemes', () => {
    const page = setupAppLogic();
    const segmenter = new Intl.Segmenter('mr', { granularity: 'grapheme' });
    page.sandbox.measure = value => [...segmenter.segment(value)].length * 10;
    for (const name of ['Pratik'.repeat(20), 'क्षी'.repeat(30)]) {
        page.sandbox.name = name;
        const lines = Array.from(page.run('fitNameLines(name, measure, 84)'));
        assert.equal(lines.length, 2);
        assert.ok(lines.every(line => page.sandbox.measure(line) <= 84));
        const shown = lines.join('').replace(/…$/, '');
        const boundaries = new Set([...segmenter.segment(name)].map(part => part.index + part.segment.length));
        assert.ok(name.startsWith(shown));
        assert.ok(boundaries.has(lines[0].length));
        assert.ok(boundaries.has(shown.length));
    }
});

test('Names and node boundaries retain readable contrast in both themes', () => {
    const luminance = hex => {
        const channels = hex.match(/[a-f0-9]{2}/gi).map(channel => parseInt(channel, 16) / 255)
            .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    for (const selector of [':root', '[data-theme="dark"]']) {
        const css = html.slice(html.indexOf(selector)).split('}')[0];
        const variables = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[a-f0-9]{6})/gi)].map(match => [match[1], match[2]]));
        const text = luminance(variables['text-on-node']);
        const canvas = luminance(variables['card-bg']);
        const ratio = (first, second) => (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
        for (const role of ['focus', 'parent', 'spouse', 'sibling', 'child', 'unknown']) {
            const fill = luminance(variables[role + '-color']);
            const contrast = (Math.max(text, fill) + 0.05) / (Math.min(text, fill) + 0.05);
            assert.ok(contrast >= 4.5, `${selector} ${role}: ${contrast}`);
            const stroke = luminance(variables[role + '-stroke']);
            assert.ok(ratio(fill, canvas) >= 3 || ratio(stroke, canvas) >= 3, `${selector} ${role}: invisible boundary`);
            if (role === 'focus') assert.ok(ratio(fill, canvas) >= 3, `${selector}: selected fill blends into the canvas`);
        }
    }
});

for (const relationship of ['parent', 'spouse', 'sibling', 'child']) {
    test('Adding a ' + relationship + ' saves its family relationships and reopens correctly', () => {
        const page = setupAppLogic();
        page.document.getElementById('add-mr-name').value = 'नवीन व्यक्ती';
        page.document.getElementById('add-en-name').value = 'New Person';
        page.document.getElementById('add-relationship').value = relationship;
        page.run('addPerson()');
        const snapshot = JSON.parse(page.saved());
        const newPerson = Object.values(snapshot.familyData).find(person => person.en === 'New Person');
        const inverse = { parent: 'children', spouse: 'spouses', sibling: 'siblings', child: 'parents' }[relationship];
        assert.ok(newPerson[inverse].includes('ganpatrao'));
        const reload = setup({ raw: page.saved() });
        assert.equal(reload.run('Object.keys(familyData).length'), 81);
        if (relationship === 'spouse') assert.deepEqual(newPerson.children, embedded.familyData.ganpatrao.children);
    });
}

test('Moving between family views reuses drawn positions for gradual transitions', () => {
    const page = setupAppLogic();
    assert.equal(page.run(`const first = buildPerspectiveGraph('madhuri');
        const pratikNode = first.nodes.find(node => node.id === 'pratik');
        pratikNode.drawX = 123; pratikNode.drawY = 456;
        buildPerspectiveGraph('pratik').nodes.find(node => node.id === 'pratik') === pratikNode;`), true);
    assert.equal(page.run('layoutNodes.get("pratik").drawX'), 123);
});

test('Clicks preserve positions, while dropping a node records a safe ring order', () => {
    const page = setupAppLogic();
    page.run(`activeGraph = layoutPerspectiveGraph(buildPerspectiveGraph(activePerspectiveId));
        activeGraph.nodes.forEach(node => { node.drawX = node.x; node.drawY = node.y; });
        const dragNode = activeGraph.nodes[1];
        const clickPosition = [dragNode.drawX, dragNode.drawY];
        dragstarted({}, dragNode); dragended({x:100,y:200}, dragNode);`);
    assert.equal(page.run('perspectiveOrder.size'), 0);
    assert.equal(page.run('dragNode.drawX === clickPosition[0] && dragNode.drawY === clickPosition[1]'), true);
    page.run('dragstarted({}, dragNode); dragged({x:140,y:240}, dragNode); dragended({x:140,y:240}, dragNode);');
    assert.ok(page.run('perspectiveOrder.get(activePerspectiveId).includes(dragNode.id)'));
    assertNoIntersections(page.run('layoutPerspectiveGraph(buildPerspectiveGraph(activePerspectiveId))'), page);
});

test('The delivered HTML retains bilingual names and includes the save controls', () => {
    assert.ok(html.includes('Download saved HTML'));
    assert.ok(html.includes('💾 जतन करा (Save)'));
    assert.equal(embedded.familyData.pratik.mr, 'प्रतिक');
    new vm.Script(stateCode);
    new vm.Script(appCode);
});

// Capture the generated download without launching a browser or writing personal data elsewhere.
{
    const page = setup();
    page.run(`familyData.portable_test = { id: 'portable_test', mr: 'नवीन', en: 'Portable Test', parents: ['pratik'], spouses: [], siblings: [], children: [] };
        familyData.pratik.children.push('portable_test'); activePerspectiveId = 'portable_test';`);
    let downloadBlob;
    let clicked = false;
    let revoked = false;
    const copyElements = new Map();
    const copy = {
        querySelector(selector) {
            if (!copyElements.has(selector)) copyElements.set(selector, {
                textContent: '',
                replaceChildren() { this.cleared = true; },
                setAttribute() {}
            });
            return copyElements.get(selector);
        },
        get outerHTML() {
            return html.replace(/(<script id="family-data" type="application\/json">)[\s\S]*?(<\/script>)/,
                (_, start, end) => start + this.querySelector('#family-data').textContent + end);
        }
    };
    page.document.documentElement.cloneNode = deep => { assert.equal(deep, true); return copy; };
    page.document.createElement = () => ({ click() { clicked = true; }, remove() {} });
    page.document.body = { appendChild() {} };
    page.sandbox.Blob = Blob;
    page.sandbox.URL = {
        createObjectURL(blob) { downloadBlob = blob; return 'blob:test-download'; },
        revokeObjectURL() { revoked = true; }
    };
    page.sandbox.setTimeout = callback => callback();
    page.run('downloadSavedHtml()');
    const downloaded = await downloadBlob.text();
    test('Downloaded HTML embeds added people and restores without any browser save', () => {
        assert.ok(clicked && revoked);
        assert.equal(copyElements.get('#canvas').cleared, true);
        const snapshot = JSON.parse(downloaded.match(/<script id="family-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
        const reopened = setup({ embeddedOverride: snapshot });
        assert.equal(reopened.run('familyData.portable_test.en'), 'Portable Test');
        assert.equal(reopened.run('activePerspectiveId'), 'ganpatrao');
        assert.equal(reopened.run('Object.keys(familyData).length'), 81);
    });
}

console.log(`${passed} checks passed. Browser rendering was not exercised by these Node checks.`);
