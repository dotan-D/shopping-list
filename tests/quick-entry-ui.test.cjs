'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// A small DOM adapter runs the real app event handlers and the real parser.
// All server traffic stays in memory; these tests never touch the shared list.
async function loadApp() {
  const elements = new Map(), all = [];
  class Element {
    constructor(tag = 'div') {
      this.tag = tag; this.children = []; this.handlers = {}; this.dataset = {};
      this.value = ''; this.hidden = false; this.textContent = ''; this.attributes = {};
      this.classList = { toggle() {}, contains() { return false; } }; all.push(this);
    }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute(key, value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    toggleAttribute(key, value) { if (value) this.attributes[key] = ''; else delete this.attributes[key]; }
    addEventListener(name, handler) { this.handlers[name] = handler; }
    querySelector(selector) { return this.children.find(child => child.className === selector.slice(1)); }
    contains() { return false; }
    focus() {}
  }
  const document = {
    hidden: false,
    createElement: tag => new Element(tag),
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, new Element());
      return elements.get(selector);
    },
    querySelectorAll(selector) {
      const classes = selector.split(',').map(value => value.trim().replace(/^\./, ''));
      return all.filter(element => classes.includes(element.className));
    },
    addEventListener() {}
  };
  const state = { items: [], catalog: [], frequent: [] }, posts = [];
  const context = vm.createContext({
    console, document, navigator: { onLine: true }, location: { hash: '' }, AbortSignal,
    localStorage: { getItem: () => null, setItem() {} }, setInterval() {},
    fetch: async (_url, options) => {
      if (options.method === 'POST') {
        const input = JSON.parse(options.body); posts.push(input);
        const item = { id: String(posts.length), name: input.name, category: input.category, done: false, createdAt: posts.length };
        state.items.push(item);
        const catalogProduct = input.remember ? { name: input.name, category: input.category, hidden: false } : null;
        if (catalogProduct) state.catalog.push(catalogProduct);
        return { ok: true, json: async () => ({ item, catalogProduct, created: true }) };
      }
      return { ok: true, json: async () => JSON.parse(JSON.stringify(state)) };
    }
  });
  context.window = context;
  context.addEventListener = () => {};
  context.scrollTo = () => {};
  for (const path of ['catalog.js', 'quick-entry.js', 'app.js']) {
    vm.runInContext(fs.readFileSync(require.resolve(`../${path}`), 'utf8'), context);
  }
  await new Promise(resolve => setImmediate(resolve));
  return { document, posts, state };
}

test('inferred and user-selected categories survive the actual preview and submit flow', async () => {
  const { document, posts, state } = await loadApp();
  const input = document.querySelector('#quick-input');
  input.value = 'מיץ פטל שמפו טיפולי חלב ביצם';
  input.handlers.input();
  const chips = document.querySelector('#quick-products').children;
  assert.deepEqual(chips.map(chip => chip.children[0].textContent), ['מיץ פטל', 'שמפו טיפולי', 'חלב', 'ביצים']);
  assert.equal(chips[0].children[1].value, 'drinks');
  assert.equal(chips[1].children[1].value, 'care');
  assert.match(chips[3].children[1].textContent, /תיקון כתיב/);
  chips[1].children[1].value = 'home';
  chips[1].children[1].handlers.change();
  assert.equal(posts.length, 0, 'typing and category selection must never save automatically');
  await document.querySelector('#quick-form').handlers.submit({ preventDefault() {} });
  assert.deepEqual(posts.map(({ name, category, remember }) => [name, category, remember]), [
    ['מיץ פטל', 'drinks', true], ['שמפו טיפולי', 'home', true], ['חלב', 'dairy', false], ['ביצים', 'dairy', false]
  ]);
  assert.equal(state.catalog[0].category, 'drinks');
  assert.equal(input.value, '');
});
