import test from 'node:test';
import assert from 'node:assert/strict';
import { levels } from '../../game/data.js';
import { routes, course } from '../../game/courses.js';

test('Elke route heeft de juiste voorwerpen, tussenpunten en een bereikbare arena', () => {
  assert.equal(levels.length, routes.length);
  assert.equal(new Set(routes).size, levels.length);
  for (const level of levels) {
    const { items, flags, path, arena, finish } = course(level);
    const count = kind => items.filter(i => i.kind === kind).length;
    assert.equal(count('quote'), 2, level.number);
    assert.equal(count('gem'), 3, level.number);
    assert.equal(flags.length, level.boss ? 2 : 1);
    assert.equal(!!arena, level.boss);
    assert.ok(items.every(i => i.x < finish && i.y > 0));
    assert.ok(path.every((tile, i) => !i || path[i-1].x + path[i-1].w <= tile.x));
    assert.ok(path.every(tile => tile.y >= 140 && tile.y <= 284));
  }
});
