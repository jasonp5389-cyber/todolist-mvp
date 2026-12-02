import test from 'node:test';
import assert from 'node:assert/strict';
import { createTask, decodeTasks, encodeTasks, selectTasks, statsFor, validDate, localDateKey } from '../src/todos.js';

test('new tasks trim titles and start incomplete', () => {
  const task = createTask({ title: '  準備 MVP  ', priority: 'high', dueDate: '2026-12-03' }, 'a');
  assert.equal(task.title, '準備 MVP');
  assert.equal(task.completed, false);
  assert.equal(task.priority, 'high');
  assert.equal(task.dueDate, '2026-12-03');
});
test('reject blank, oversized, invalid priority, and impossible dates', () => {
  for (const input of [{ title: '  ' }, { title: 'x'.repeat(161) }, { title: 'x', priority: 'urgent' }, { title: 'x', dueDate: '2026-02-30' }]) assert.throws(() => createTask(input));
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2025-02-29'), false);
});
test('saved tasks survive round trip with completion and Unicode content', () => {
  const task = createTask({ title: '<script>測試</script> 📝' }, 'a');
  task.completed = true;
  assert.deepEqual(decodeTasks(encodeTasks([task])), [task]);
  assert.deepEqual(decodeTasks(null), []);
});
test('corrupt and incompatible saved data is rejected instead of silently overwritten', () => {
  const task = createTask({ title: 'test' }, 'a');
  for (const raw of ['broken', 'null', '{}', '{"version":2,"tasks":[]}', encodeTasks([task, task]), encodeTasks([{ ...task, completed: 'true' }]), encodeTasks([{ ...task, dueDate: null }])]) assert.throws(() => decodeTasks(raw));
});
test('filter and search work together without mutating the original list', () => {
  const tasks = [createTask({ title: 'Review MVP' }, 'a'), { ...createTask({ title: '完成 MVP' }, 'b'), completed: true }, createTask({ title: '讀書' }, 'c')];
  assert.deepEqual(selectTasks(tasks, 'active', ' mVp ').map(task => task.id), ['a']);
  assert.deepEqual(selectTasks(tasks, 'completed', 'MVP').map(task => task.id), ['b']);
  assert.equal(selectTasks(tasks, 'all', 'no result').length, 0);
  assert.equal(tasks.length, 3);
});
test('counts and completion percentage handle empty and partial lists', () => {
  assert.deepEqual(statsFor([]), { total: 0, active: 0, completed: 0, percent: 0 });
  assert.deepEqual(statsFor([{ completed: true }, { completed: false }, { completed: false }]), { total: 3, active: 2, completed: 1, percent: 33 });
});
test('due-date comparisons use calendar dates in the local timezone', () => {
  assert.equal(localDateKey(new Date(2026, 11, 2, 0, 5)), '2026-12-02');
});
