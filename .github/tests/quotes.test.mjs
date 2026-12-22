import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { levels, worlds } from '../../game/data.js';

test('Elke spelquote komt exact één keer in het spel en letterlijk in de bron voor', () => {
  const source = readFileSync(new URL('../../quotes/quotes.md', import.meta.url), 'utf8');
  const quotes = new Set(source.split(/^---\s*$/m).map(s => s.trim()));
  assert.equal(levels.length, worlds.length * 4);
  assert.equal(new Set(levels.map(l => l.quote)).size, levels.length);
  for (const l of levels) {
    assert.ok(quotes.has(l.quote), l.quote);
    assert.ok(l.a && l.b && l.answer);
    assert.equal(new Set([...l.decoys, l.answer]).size, 3);
  }
});
