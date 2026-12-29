import test from 'node:test';
import assert from 'node:assert/strict';
import { inlineExports, safeTemplateReplace } from '../build-utils.js';

test('template replacement preserves replacement metacharacters literally', () => {
  const replacement = "$& $$ $" + "`" + " $'";
  assert.equal(safeTemplateReplace('before __TOKEN__ after', '__TOKEN__', replacement), `before ${replacement} after`);
  assert.throws(() => safeTemplateReplace('__TOKEN__ __TOKEN__', '__TOKEN__', 'value'), /Duplicate template token/);
});

test('module source can be inlined without changing string literals', () => {
  assert.equal(inlineExports('export function run(){return "$& $$";}'), 'function run(){return "$& $$";}');
});
