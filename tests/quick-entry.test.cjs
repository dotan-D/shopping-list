'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { parse } = require('../quick-entry.js');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(require.resolve('../catalog.js'), 'utf8'), sandbox);
const products = sandbox.window.SHOPPING_CATALOG.products;
const names = value => parse(value, products).map(product => product.name);
test('Hebrew quick entry recognizes framed requests, conjunctions and longest product names', () => {
  assert.deepEqual(names('תוסיף חלב, לחם וביצים'), ['חלב', 'לחם', 'ביצים']);
  assert.deepEqual(names('אני רוצה לקנות חלב וגבינה צהובה בבקשה'), ['חלב', 'גבינה צהובה']);
  assert.deepEqual(names('תוסיף לי לרשימה חלב ולחם בבקשה'), ['חלב', 'לחם']);
  assert.deepEqual(names('חלב לחם ביצים'), ['חלב', 'לחם', 'ביצים']);
  assert.deepEqual(names('קוטג׳ וגבינת שמנת'), ['קוטג', 'גבינת שמנת']);
  assert.deepEqual(names('עגבניה, מלפפון ובננה'), ['עגבניות', 'מלפפונים', 'בננות']);
});
test('quick entry keeps unknown descriptions intact rather than guessing partial products', () => {
  const result = parse('תה מיוחד, מוצר מהבית וחלב', products);
  assert.deepEqual(result.map(product => product.name), ['תה מיוחד', 'מוצר מהבית', 'חלב']);
  assert.equal(result[0].category, 'drinks'); assert.equal(result[0].known, false);
  assert.equal(result[2].category, 'dairy'); assert.equal(result[2].known, true);
});
test('quick entry deduplicates and handles empty requests, quantities and non-word catalog names', () => {
  assert.deepEqual(names('חלב, חלב, וביצים'), ['חלב', 'ביצים']);
  assert.deepEqual(names('תוסיף לרשימה'), []);
  assert.deepEqual(names('  , ; \n '), []);
  assert.deepEqual(names('2 חלב ו3 ביצים'), ['חלב', 'ביצים']);
  assert.doesNotThrow(() => parse('חלב', [...products, { name: '🍎', category: 'other' }]));
});
test('quick entry respects hidden products and recognizes new shared custom products', () => {
  const visible = products.filter(product => product.name !== 'חלב');
  const result = parse('חלב', visible);
  assert.equal(result[0].name, 'חלב'); assert.equal(result[0].known, false); assert.equal(result[0].category, 'dairy');
  assert.equal(parse('המוצר שלנו', [...visible, { name: 'המוצר שלנו', category: 'dairy' }])[0].known, true);
  assert.equal(parse(Array.from({ length: 21 }, (_, index) => `חדש ${index}`).join(','), products).length, 21);
});

test('splits real shopping phrases without punctuation and preserves multiword products', () => {
  assert.deepEqual(names('חסה תפוח אדמה קישוא כרוב בננות ענבים שרי'), ['חסה', 'תפוחי אדמה', 'קישוא', 'כרוב', 'בננות', 'ענבים', 'שרי']);
  assert.deepEqual(names('דבש נייר סופג ספרי שמן'), ['דבש', 'נייר סופג', 'תרסיס שמן']);
  assert.deepEqual(names('חסר לי חלב לחם ביצים וגם שקיות זבל בבקשה'), ['חלב', 'לחם', 'ביצים', 'שקיות אשפה']);
});

test('corrects missing, extra, substituted and transposed letters conservatively', () => {
  assert.deepEqual(names('מלפפונם ביצם עגבניותת פטרוזילה גבנה צהובה'), ['מלפפונים', 'ביצים', 'עגבניות', 'פטרוזיליה', 'גבינה צהובה']);
  assert.deepEqual(names('מלפופנים'), ['מלפפונים']);
  assert.deepEqual(names('גבינה צהובב'), ['גבינה צהובה']);
  assert.equal(parse('ביצם', products)[0].corrected, true);
  const ambiguous = [{ name: 'תמרים', category: 'produce', frequency: 100 }, { name: 'שמרים', category: 'baking', frequency: 1 }];
  assert.deepEqual(parse('גמרים', ambiguous), [{ name: 'גמרים', category: 'other', known: false }]);
  assert.deepEqual(names('שאי ירוק'), ['שאי ירוק']);
});

test('keeps compound product meanings and assigns new phrases to their categories', () => {
  const result = parse('מיץ פטל חלב שקדים שניצל תירס קפוא', products);
  assert.deepEqual(result.map(({ name, category }) => ({ name, category })), [
    { name: 'מיץ פטל', category: 'drinks' }, { name: 'חלב שקדים', category: 'dairy' }, { name: 'שניצל תירס קפוא', category: 'frozen' }
  ]);
  assert.deepEqual(names('חלב ביצם גבנה צהובה פטרוזילה שנציל קפוא מיץ פתל'), ['חלב', 'ביצים', 'גבינה צהובה', 'פטרוזיליה', 'שניצל קפוא', 'מיץ פטל']);
  assert.deepEqual(parse('כוסות סגולות, שמפו טיפולי, אגסים, יוגורט טבעי', products).map(p => p.category), ['home', 'care', 'produce', 'dairy']);
  assert.deepEqual(parse('חלב גזר אורז שניצל קפוא', products).map(p => p.category), ['dairy', 'produce', 'pantry', 'frozen']);
});

test('retains unknown qualifiers, recognizes nearby products and deduplicates corrections', () => {
  assert.deepEqual(names('תה מיוחד חלב'), ['תה מיוחד', 'חלב']);
  assert.deepEqual(names('מוצר מהבית וחלב'), ['מוצר מהבית', 'חלב']);
  assert.deepEqual(names('פטרוזילה פטרוזיליה, ביצם וביצים'), ['פטרוזיליה', 'ביצים']);
  const custom = [...products, { name: 'מיץ פטל', category: 'drinks' }, { name: 'מעדן קש', category: 'dairy' }];
  assert.deepEqual(parse('מעדן קש מיץ פטל', custom).map(p => [p.name, p.category, p.known]), [['מעדן קש', 'dairy', true], ['מיץ פטל', 'drinks', true]]);
});

test('an exact single catalog product stays intact', () => {
  for (const product of products) {
    assert.deepEqual(names(product.name), [product.name], product.name);
  }
});
