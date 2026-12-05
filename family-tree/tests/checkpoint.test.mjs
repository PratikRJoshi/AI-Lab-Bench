import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const embedded = JSON.parse(html.match(/<script id="family-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const stateCode = html.match(/<script id="tree-state">([\s\S]*?)<\/script>/)[1];
const modelCode = html.match(/<script id="tree-model">([\s\S]*?)<\/script>/)[1];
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
    assert.equal(page.run('activePerspectiveId'), 'madhuri');
    assert.equal(page.run('Array.isArray(familyData.ashwini.siblings)'), true);
    assert.equal(page.saved(), null);
});

test('Saved additions, reciprocal links, selected person, and theme survive a new page session', () => {
    const page = setup();
    page.run(`familyData.test = { id: 'test', mr: 'चाचणी', en: 'Test', parents: ['pratik'], spouses: [], siblings: [], children: [] };
        familyData.pratik.children.push('test'); activePerspectiveId = 'test';
        document.documentElement.setAttribute('data-theme', 'dark'); saveFamilyTree();`);
    const reloaded = setup({ raw: page.saved() });
    assert.equal(reloaded.run('Object.keys(familyData).length'), 81);
    assert.equal(reloaded.run('familyData.test.mr'), 'चाचणी');
    assert.equal(reloaded.run('familyData.pratik.children.includes("test")'), true);
    assert.equal(reloaded.run('activePerspectiveId'), 'test');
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
    const older = structuredClone(embedded);
    older.savedAt = 1000;
    older.activePerspectiveId = 'tanvi';
    assert.equal(setup({ embeddedOverride: portable, raw: JSON.stringify(older) }).run('activePerspectiveId'), 'pratik');
    assert.equal(setup({ embeddedOverride: portable }).run('activePerspectiveId'), 'pratik');
    older.savedAt = 3000;
    assert.equal(setup({ embeddedOverride: portable, raw: JSON.stringify(older) }).run('activePerspectiveId'), 'tanvi');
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
    // Exercise the real data and event functions without launching a browser or a force renderer.
    const functions = appCode.slice(appCode.indexOf('function graphNode('), appCode.indexOf("\ndocument.getElementById('search-input').addEventListener"));
    vm.runInContext(modelCode, page.sandbox);
    page.run(`const layoutNodes = new Map(); const unitOffsets = new Map(); let activeGraph = { nodes: [], links: [] };
        const nodesGroup = selection; const linksGroup = selection; const svg = selection;`);
    vm.runInContext(functions, page.sandbox);
    page.run('update = () => saveFamilyTree();');
    return page;
}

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
        assert.ok(newPerson[inverse].includes('madhuri'));
        const reload = setup({ raw: page.saved() });
        assert.equal(reload.run('Object.keys(familyData).length'), 81);
        if (relationship === 'spouse') assert.deepEqual(newPerson.children, ['tanvi', 'pratik']);
    });
}

test('Moving between hierarchical branches preserves the current render positions', () => {
    const page = setupAppLogic();
    assert.equal(page.run(`const first = buildPerspectiveGraph('madhuri');
        const pratikNode = first.nodes.find(node => node.id === 'pratik');
        pratikNode.drawX = 123; pratikNode.drawY = 456;
        buildPerspectiveGraph('pratik').nodes.find(node => node.id === 'pratik') === pratikNode;`), true);
    assert.equal(page.run('layoutNodes.get("pratik").drawX'), 123);
    assert.equal(page.run('layoutNodes.get("pratik").drawY'), 456);
});

test('The hierarchy groups confirmed partners and places each child below the parents', () => {
    const page = setupAppLogic();
    assert.equal(page.run(`const graph = buildPerspectiveGraph('madhuri');
        graph.nodeById.get('madhuri').y === graph.nodeById.get('rajiv').y;`), true);
    assert.equal(page.run("graph.nodeById.get('pratik').y > graph.nodeById.get('madhuri').y"), true);
});

test('The delivered HTML retains bilingual names and includes the save controls', () => {
    assert.ok(html.includes('Download saved HTML'));
    assert.ok(html.includes('💾 जतन करा (Save)'));
    assert.equal(embedded.familyData.pratik.mr, 'प्रतिक');
    new vm.Script(stateCode);
    new vm.Script(modelCode);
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
        assert.equal(reopened.run('activePerspectiveId'), 'portable_test');
        assert.equal(reopened.run('Object.keys(familyData).length'), 81);
    });
}

console.log(`${passed} checks passed. Browser rendering was not exercised by these Node checks.`);
