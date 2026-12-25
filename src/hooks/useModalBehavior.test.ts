import test from 'node:test';
import assert from 'node:assert/strict';
import { createModalStack } from './useModalBehavior.ts';

test('createModalStack closes only the topmost modal on Escape (LIFO)', () => {
  const closed: string[] = [];
  const stack = createModalStack();

  const first = stack.push(() => closed.push('first'), true);
  const second = stack.push(() => closed.push('second'), true);

  assert.equal(stack.handleEscape(), true);
  assert.deepEqual(closed, ['second']);

  stack.remove(second);
  assert.equal(stack.handleEscape(), true);
  assert.deepEqual(closed, ['second', 'first']);

  stack.remove(first);
  assert.equal(stack.handleEscape(), false);
});

test('createModalStack ref-counts scroll lock safely', () => {
  const lockEvents: boolean[] = [];
  const stack = createModalStack((locked) => lockEvents.push(locked));

  const a = stack.push(() => {}, true);
  const b = stack.push(() => {}, false);
  const c = stack.push(() => {}, true);

  stack.remove(a);
  assert.equal(stack.getLockedCount(), 1);
  stack.remove(b);
  assert.equal(stack.getLockedCount(), 1);
  stack.remove(c);
  assert.equal(stack.getLockedCount(), 0);
  assert.deepEqual(lockEvents, [true, false]);
});
