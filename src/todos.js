export const STORAGE_KEY = 'daily.todos.v1';
export const PRIORITIES = ['normal', 'high', 'low'];

export function validateTitle(value) {
  const title = typeof value === 'string' ? value.trim() : '';
  if (!title) throw new Error('請先輸入任務內容。');
  if (title.length > 160) throw new Error('任務內容請限制在 160 個字元內。');
  return title;
}

export function validDate(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function createTask({ title, priority = 'normal', dueDate = '' }, id = crypto.randomUUID()) {
  if (!PRIORITIES.includes(priority)) throw new Error('請選擇有效的優先順序。');
  if (!validDate(dueDate)) throw new Error('請輸入有效的到期日。');
  return { id, title: validateTitle(title), priority, dueDate, completed: false, createdAt: new Date().toISOString() };
}

export function decodeTasks(raw) {
  if (raw === null) return [];
  const data = JSON.parse(raw);
  if (data.version !== 1 || !Array.isArray(data.tasks)) throw new Error('無法讀取儲存的清單。');
  const ids = new Set();
  return data.tasks.map(task => {
    if (!task || typeof task.id !== 'string' || !task.id || ids.has(task.id) || typeof task.completed !== 'boolean' || !PRIORITIES.includes(task.priority) || !validDate(task.dueDate) || typeof task.createdAt !== 'string' || Number.isNaN(Date.parse(task.createdAt))) throw new Error('清單資料格式不正確。');
    ids.add(task.id);
    return { id: task.id, title: validateTitle(task.title), priority: task.priority, dueDate: task.dueDate, completed: task.completed, createdAt: task.createdAt };
  });
}

export function encodeTasks(tasks) {
  return JSON.stringify({ version: 1, tasks });
}

export function selectTasks(tasks, filter = 'all', query = '') {
  const normalized = query.trim().toLocaleLowerCase();
  return tasks.filter(task => (filter === 'all' || (filter === 'completed' ? task.completed : !task.completed)) && task.title.toLocaleLowerCase().includes(normalized));
}

export function statsFor(tasks) {
  const completed = tasks.filter(task => task.completed).length;
  return { total: tasks.length, completed, active: tasks.length - completed, percent: tasks.length ? Math.round(completed / tasks.length * 100) : 0 };
}

export function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
