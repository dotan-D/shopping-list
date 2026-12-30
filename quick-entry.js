'use strict';
(function (root) {
  const normalize = value => value.normalize('NFKD').replace(/[\u0591-\u05C7]/g, '').replace(/[׳״'"’`]/g, '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('he');
  const words = value => normalize(value).match(/[\p{L}\p{N}]+/gu) || [];
  const aliases = {
    'עגבניה': 'עגבניות', 'עגבנייה': 'עגבניות', 'מלפפון': 'מלפפונים', 'בננה': 'בננות',
    'תפוח': 'תפוחים', 'ביצה': 'ביצים', 'תפוז': 'תפוזים', 'תות': 'תותים',
    'פיתה': 'פיתות', 'לחמניה': 'לחמניות', 'לחמנייה': 'לחמניות', 'גמבה': 'גמבות',
    'תפוח אדמה': 'תפוחי אדמה', 'גבינת קוטג': 'קוטג', 'עגבניות שרי': 'שרי',
    'שקיות זבל': 'שקיות אשפה', 'שקית זבל': 'שקיות אשפה', 'שקיות ראש': 'שקיות אשפה',
    'פטרוזילה': 'פטרוזיליה', 'פטרוזילייה': 'פטרוזיליה', 'קווי': 'קיווי',
    'גבנה צהובה': 'גבינה צהובה', 'ניר סופג': 'נייר סופג', 'ניר מטבח': 'נייר מטבח',
    'ניר טואלט': 'נייר טואלט', 'ניר אפיה': 'נייר אפייה', 'נייר אפיה': 'נייר אפייה',
    'שנציל קפוא': 'שניצל קפוא', 'שניצלים קפואים': 'שניצל קפוא',
    'מעדן קש': 'מעדני קש', 'מעדן': 'מעדנים', 'קורנפלס': 'קורנפלקס',
    'אוקונומיקה': 'אקונומיקה', 'משחת שניים': 'משחת שיניים',
    'ספרי שמן': 'תרסיס שמן', 'ספריי שמן': 'תרסיס שמן',
    'טבליות מדיח': 'טבליות למדיח', 'קפה גיקופס': 'קפה ג׳ייקובס',
    'שיפודי אינטריקוט': 'שיפודי אנטריקוט', 'אסדו': 'אסאדו', 'וופלה': 'וופלים', 'ופלים': 'וופלים'
  };
  const connectors = new Set(['ו', 'וגם', 'גם', 'ואת', 'את', 'בנוסף']);
  const requestStart = /^(?:אני רוצה|אני צריך|אני צריכה|אנחנו צריכים|אפשר להוסיף|לרשימת הקניות|שתוסיף|תקנה|תוסיף|תוסיפי|תוסיפו|להוסיף|צריך|צריכה|צריכים|חסר|חסרה|חסרים|חסרות|רוצה|לקנות|לרשימה|לקניות|בבקשה|לי|לנו|את|וגם|גם)(?:\s+|$)/u;
  // These cues describe one product phrase, never the rest of the request.
  const categoryRules = [
    ['frozen', /(?:^| )(?:קפוא|קפואה|קפואים|קפואות|גלידה|ארטיקים|שלוקים)(?: |$)/u],
    ['drinks', /^(?:מיץ|תרכיז|משקה|קפה|תה|נס קפה|בקבוקי מים|מים|שתייה|שתיה)(?: |$)/u],
    ['cleaning', /^(?:שקיות (?:אשפה|זבל|ראש)|נייר (?:סופג|מטבח)|ניר (?:סופג|מטבח)|סקוץ|טבליות (?:למדיח|מדיח)|מרכך|אקונומיקה|אוקונומיקה|סמרטוט|נוזל (?:לניקוי|ניקוי|לרצפה|חלונות|פרקט)|חומר ניקוי|אבקת כביסה)(?: |$)/u],
    ['care', /^(?:משחת (?:שיניים|שניים)|שמפו|סבון (?:גוף|ידיים)|דאודורנט|מגבונים|נייר טואלט|ניר טואלט)(?: |$)/u],
    ['home', /^(?:שקיות (?:אוכל|הקפאה)|נייר (?:אפייה|אפיה|כסף)|ניר (?:אפייה|אפיה|כסף)|כוסות|צלחות|תבניות|מפיות)(?: |$)/u],
    ['dairy', /^(?:חלב|גבינה|גבינת|קוטג|מעדן|מעדני|מעדנים|יוגורט|שמנת|חמאה|ביצים)(?: |$)/u],
    ['meat', /^(?:שניצל|שניצלים|בשר|עוף|פרגיות|פרגית|שיפודי|סטייק|אסדו|אסאדו|המבורגר|המבורגרים|סלמון|דג)(?: |$)/u],
    ['bakery', /^(?:לחם|לחמניות|פיתה|פיתות|בגט|חלה|טורטיה)(?: |$)/u],
    ['baking', /^(?:קמח|סוכר|אבקת אפייה|אבקת אפיה|שמרים|שוקולד לאפייה|פתיתי שוקולד)(?: |$)/u],
    ['canned', /^(?:רסק|רוטב|טחינה|חומוס|דבש|טונה|שימורי)(?: |$)/u],
    ['pantry', /^(?:אורז|פסטה|פתיתים|גריסים|גרנולה|קורנפלקס|קורנפלס|מלח|פלפל שחור|תבלין|שמן|עדשים)(?: |$)/u],
    ['snacks', /^(?:עוגיות|חטיף|חטיפים|וופלים|וופלה|במבה|ביסלי|קרקרים|סוכריות)(?: |$)/u],
    ['produce', /^(?:אגס|אגסים|קיווי|קווי|פטרוזילה|פטרוזיליה|כוסברה|דלורית|דלוריות|תפוח אדמה|תפוחי אדמה|בננות|תפוחים|מלפפונים|עגבניות)(?: |$)/u]
  ];
  function inferCategory(name) {
    return categoryRules.find(([, rule]) => rule.test(normalize(name)))?.[0] || 'other';
  }
  // A single edit or adjacent transposition. Short Hebrew words are ambiguous.
  function oneEdit(a, b) {
    if (a === b) return 0;
    if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return 2;
    let i = 0;
    while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
    if (a.length === b.length) {
      if (a.slice(i + 1) === b.slice(i + 1)) return 1;
      if (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)) return 1;
    } else if (a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)) return 1;
    return 2;
  }
  const indexes = new WeakMap();
  function indexFor(products) {
    if (indexes.has(products)) return indexes.get(products);
    const byName = new Map(products.map(product => [normalize(product.name), product]));
    const terms = products.map(product => ({ tokens: words(product.name), product }));
    for (const [alias, name] of Object.entries(aliases)) {
      const product = byName.get(normalize(name));
      // A hidden alias target must not be silently restored.
      if (product) terms.push({ tokens: words(alias), product });
    }
    const index = { terms: terms.filter(term => term.tokens.length), byName };
    indexes.set(products, index);
    return index;
  }
  function parse(text, products) {
    const { terms, byName } = indexFor(products);
    const found = [];
    for (let segment of String(text || '').slice(0, 1200).split(/[,،;\n.!?]+/u)) {
      let previous;
      do { previous = segment; segment = segment.trim().replace(requestStart, ''); } while (segment !== previous);
      segment = segment.replace(/(?:\s+(?:בבקשה|לרשימה|לקניות|לרשימת הקניות))+$/u, '').trim();
      const raw = segment.match(/[\p{L}\p{N}׳״'"’`]+/gu) || [];
      const tokens = raw.map(normalize);
      const cache = new Map();
      function candidatesAt(index) {
        if (cache.has(index)) return cache.get(index);
        const candidates = [];
        for (const term of terms) {
          if (index + term.tokens.length > tokens.length) continue;
          let errors = 0;
          for (let offset = 0; offset < term.tokens.length; offset++) {
            const token = tokens[index + offset], target = term.tokens[offset];
            let distance = oneEdit(token, target);
            if (offset === 0 && token.startsWith('ו')) distance = Math.min(distance, oneEdit(token.slice(1), target));
            errors += distance;
            if (errors > 1) break;
          }
          if (errors <= 1) candidates.push({ length: term.tokens.length, errors, product: term.product });
        }
        const exact = candidates.filter(match => match.errors === 0);
        let result = [...exact];
        const fuzzy = candidates.filter(match => match.errors > 0);
        if (fuzzy.length) {
          const longest = Math.max(...fuzzy.map(match => match.length));
          const best = fuzzy.filter(match => match.length === longest);
          // Shopping frequency must not resolve an ambiguous spelling correction.
          if (new Set(best.map(match => normalize(match.product.name))).size === 1) result.push(...best);
        }
        result.sort((a, b) => b.length - a.length || a.errors - b.errors);
        cache.set(index, result);
        return result;
      }
      const skip = token => connectors.has(token) || /^ו?\d+$/.test(token);
      // Compounds can include words that are catalog items on their own.
      function compoundLength(index) {
        const tail = tokens.slice(index).join(' ').replace(/^ו(?=מיץ|תרכיז|חלב|שניצל|שנציל)/u, '');
        const patterns = [
          /^(?:מיץ|תרכיז) (?:פטל|פתל|תפוזים|תפוחים|ענבים|רימונים|לימון|מנגו|אננס)(?: |$)/u,
          /^חלב (?:שקדים|סויה|אורז|שיבולת שועל|ללא לקטוז)(?: |$)/u,
          /^(?:שניצל|שנציל|שניצלים) (?:תירס )?(?:קפוא|קפואים)(?: |$)/u
        ];
        const match = patterns.map(pattern => tail.match(pattern)?.[0]?.trim()).find(Boolean);
        return match ? words(match).length : 0;
      }
      // Whole-sequence matching avoids a greedy choice that strands a word.
      const memo = new Map();
      function complete(index) {
        if (index >= tokens.length) return [];
        if (memo.has(index)) return memo.get(index);
        if (skip(tokens[index])) { const rest = complete(index + 1); memo.set(index, rest); return rest; }
        for (const match of candidatesAt(index)) {
          const rest = complete(index + match.length);
          if (rest !== null) { const result = [match, ...rest]; memo.set(index, result); return result; }
        }
        memo.set(index, null); return null;
      }
      const full = complete(0);
      if (full && !tokens.some((_, index) => compoundLength(index))) {
        found.push(...full.map(match => ({ name: match.product.name, category: match.product.category, known: true, ...(match.errors ? { corrected: true } : {}) })));
        continue;
      }
      for (let index = 0; index < tokens.length;) {
        if (skip(tokens[index])) { index++; continue; }
        const start = index, compound = compoundLength(index), match = candidatesAt(index)[0];
        index += compound || match?.length || 1;
        // Keep unknown qualifiers with the product instead of silently losing
        // them: "תה מיוחד" must not be converted into plain tea.
        while (index < tokens.length && !connectors.has(tokens[index]) && !candidatesAt(index).length && !compoundLength(index)
          && (!/^ו?\d+$/.test(tokens[index]) || (!match && !candidatesAt(index + 1).length))) index++;
        if (match && !compound && index === start + match.length) {
          found.push({ name: match.product.name, category: match.product.category, known: true, ...(match.errors ? { corrected: true } : {}) });
        } else {
          let name = raw.slice(start, index).join(' ').replace(/^ו(?=מיץ|תרכיז|חלב|שניצל|שנציל)/u, '').slice(0, 160);
          name = name.replace(/^מיץ פתל$/u, 'מיץ פטל').replace(/^שנציל /u, 'שניצל ');
          const known = byName.get(normalize(name));
          found.push(known ? { name: known.name, category: known.category, known: true } : { name, category: inferCategory(name), known: false });
        }
      }
    }
    const unique = new Map();
    for (const product of found) if (!unique.has(normalize(product.name))) unique.set(normalize(product.name), product);
    return [...unique.values()];
  }
  root.QUICK_ENTRY = { parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.QUICK_ENTRY;
})(globalThis);
