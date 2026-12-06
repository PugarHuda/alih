import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import NARRATION from './narration.json' with { type: 'json' };

test('agents/narration.json matches the narration in docs/VIDEO.md', () => {
  const md = readFileSync(new URL('../docs/VIDEO.md', import.meta.url), 'utf8');
  assert.deepEqual(NARRATION, [...md.split('## Narration')[1].matchAll(/^\d+\. (.+)$/gm)].map((m) => m[1]));
});
