import { STORAGE_KEY, createTask, decodeTasks, encodeTasks, selectTasks, statsFor, localDateKey } from './todos.js';

const $ = selector => document.querySelector(selector);
const priorityLabels = { normal: '一般', high: '優先處理', low: '不急' };
const icons = {
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l5-1L20 8a2 2 0 0 0-5-5L4 14z"/></svg>',
  delete: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>'
};
let tasks = [];
let filter = 'all';
let editingId = null;
let undo = null;
let toastTimer;
let mayPersist = true;

function warning(message) {
  $('#storage-warning').textContent = message;
  $('#storage-warning').hidden = false;
}

try {
  tasks = decodeTasks(localStorage.getItem(STORAGE_KEY));
} catch {
  mayPersist = false;
  warning('無法讀取原有資料，本次變更將只暫存在記憶體。原有儲存內容會保留，請先備份或檢查瀏覽器的儲存設定。');
}

function persist() {
  if (!mayPersist) return;
  try {
    localStorage.setItem(STORAGE_KEY, encodeTasks(tasks));
  } catch {
    warning('瀏覽器目前無法儲存資料。本次變更只會暫存在記憶體，重新整理後可能遺失。');
  }
}

function notify(message, undoAction = null) {
  clearTimeout(toastTimer);
  undo = undoAction;
  $('#toast-message').textContent = message;
  $('#undo-button').hidden = !undoAction;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; undo = null; }, undoAction ? 10000 : 3500);
}

function actionButton(action, label, task) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `icon-button ${action}`;
  button.dataset.action = action;
  button.dataset.id = task.id;
  button.setAttribute('aria-label', `${label}「${task.title}」`);
  button.title = label;
  button.innerHTML = icons[action];
  return button;
}

function renderTask(task) {
  const row = document.createElement('li');
  row.className = `task-row${task.completed ? ' is-completed' : ''}`;
  row.dataset.id = task.id;
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'task-checkbox';
  checkbox.checked = task.completed;
  checkbox.setAttribute('aria-label', `${task.completed ? '標記為待完成' : '完成'}「${task.title}」`);
  checkbox.addEventListener('change', () => {
    task.completed = checkbox.checked;
    persist();
    render();
    const next = [...document.querySelectorAll('.task-row')].find(item => item.dataset.id === task.id);
    (next?.querySelector('input') ?? $(`[data-filter="${filter}"]`)).focus();
    notify(task.completed ? '又完成一件事，做得好！' : '已移回待完成');
  });
  const body = document.createElement('div');
  body.className = 'task-body';
  const title = document.createElement('span');
  title.className = 'task-title';
  title.textContent = task.title;
  const meta = document.createElement('div');
  meta.className = 'task-meta';
  const priority = document.createElement('span');
  priority.className = `priority-badge priority-${task.priority}`;
  priority.textContent = priorityLabels[task.priority];
  meta.append(priority);
  if (task.dueDate) {
    const date = document.createElement('span');
    const overdue = !task.completed && task.dueDate < localDateKey();
    date.className = `task-due${overdue ? ' overdue' : ''}`;
    const label = new Intl.DateTimeFormat('zh-TW', { month: 'numeric', day: 'numeric' }).format(new Date(`${task.dueDate}T00:00:00`));
    date.textContent = `${overdue ? '已逾期 · ' : ''}${label} 到期`;
    meta.append(date);
  }
  body.append(title, meta);
  const actions = document.createElement('div');
  actions.className = 'task-actions';
  actions.append(actionButton('edit', '編輯', task), actionButton('delete', '刪除', task));
  row.append(checkbox, body, actions);
  return row;
}

function render() {
  const stats = statsFor(tasks);
  const visible = selectTasks(tasks, filter, $('#search').value);
  $('#total-count').textContent = stats.total;
  $('#active-count').textContent = stats.active;
  $('#completed-count').textContent = stats.completed;
  $('#sidebar-count').textContent = stats.active;
  $('#progress-label').textContent = `${stats.percent}%`;
  $('#list-count').textContent = visible.length;
  $('#clear-completed').disabled = !stats.completed;
  $('#remaining-label').textContent = stats.total ? (stats.active ? `還有 ${stats.active} 件事，等你慢慢完成` : '全部完成了，給自己一點掌聲！') : '準備好開始新的一天';
  $('#task-list').replaceChildren(...visible.map(renderTask));
  $('#empty-state').hidden = visible.length > 0;
  const searching = $('#search').value.trim();
  const emptyTitle = searching ? '沒有找到符合的任務' : filter === 'completed' ? '每一次完成，都會出現在這裡' : filter === 'active' && tasks.length ? '全部完成，享受一下空檔吧！' : '為今天，寫下第一個計畫';
  $('#empty-title').textContent = emptyTitle;
  $('#empty-description').textContent = searching ? '試試其他關鍵字，或切換上方的任務篩選。' : '無論大小，每一件完成的事都值得記錄。';
}

const todayFormat = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
const clockFormat = new Intl.DateTimeFormat('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
let clockDay = '';
function tickClock() {
  const now = new Date();
  const clock = $('#clock-time');
  clock.textContent = clockFormat.format(now);
  clock.dateTime = now.toISOString();
  // Keep the heading date correct when the page stays open past midnight.
  const day = localDateKey(now);
  if (day !== clockDay) {
    const dayChanged = clockDay !== '';
    clockDay = day;
    $('#today-label').textContent = todayFormat.format(now);
    if (dayChanged) render(); // refresh overdue labels
  }
  setTimeout(tickClock, 1000 - now.getMilliseconds());
}
tickClock();

$('#add-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const task = createTask({ title: $('#task-title').value, priority: $('#task-priority').value, dueDate: $('#task-date').value });
    tasks.unshift(task);
    persist();
    $('#add-form').reset();
    $('#form-error').hidden = true;
    filter = 'all';
    $('#search').value = '';
    updateFilters();
    render();
    $('#task-title').focus();
    notify('任務已加入清單');
  } catch (error) {
    $('#form-error').textContent = error.message;
    $('#form-error').hidden = false;
  }
});

function updateFilters() {
  document.querySelectorAll('[data-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
}
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
  filter = button.dataset.filter;
  updateFilters();
  render();
}));
$('#search').addEventListener('input', render);

$('#task-list').addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const task = tasks.find(item => item.id === button.dataset.id);
  if (!task) return;
  if (button.dataset.action === 'edit') {
    editingId = task.id;
    $('#edit-title').value = task.title;
    $('#edit-priority').value = task.priority;
    $('#edit-date').value = task.dueDate;
    $('#edit-error').hidden = true;
    $('#edit-dialog').showModal();
    $('#edit-title').focus();
  } else {
    const index = tasks.indexOf(task);
    tasks.splice(index, 1);
    persist();
    render();
    $('#task-title').focus();
    notify('已刪除任務', () => {
      tasks.splice(Math.min(index, tasks.length), 0, task);
      persist();
      render();
    });
  }
});

$('#edit-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const task = tasks.find(item => item.id === editingId);
    if (!task) { $('#edit-dialog').close(); return; }
    const updated = createTask({ title: $('#edit-title').value, priority: $('#edit-priority').value, dueDate: $('#edit-date').value }, task.id);
    Object.assign(task, { title: updated.title, priority: updated.priority, dueDate: updated.dueDate });
    persist();
    $('#edit-dialog').close();
    render();
    const row = [...document.querySelectorAll('.task-row')].find(item => item.dataset.id === task.id);
    (row?.querySelector('[data-action="edit"]') ?? $('#task-title')).focus();
    notify('任務已更新');
  } catch (error) {
    $('#edit-error').textContent = error.message;
    $('#edit-error').hidden = false;
  }
});
for (const id of ['close-edit', 'cancel-edit']) $(`#${id}`).addEventListener('click', () => $('#edit-dialog').close());

$('#clear-completed').addEventListener('click', () => {
  const removed = tasks.map((task, index) => ({ task, index })).filter(item => item.task.completed);
  if (!removed.length) return;
  tasks = tasks.filter(task => !task.completed);
  persist();
  render();
  $(`[data-filter="${filter}"]`).focus();
  notify(`已清除 ${removed.length} 件已完成任務`, () => {
    for (const { task, index } of removed) tasks.splice(Math.min(index, tasks.length), 0, task);
    persist();
    render();
  });
});
$('#undo-button').addEventListener('click', () => {
  if (!undo) return;
  undo();
  notify('已復原');
  $('#task-title').focus();
});

window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  try {
    tasks = decodeTasks(event.key === null ? null : event.newValue);
    undo = null;
    $('#toast').hidden = true;
    $('#edit-dialog').close();
    render();
    notify('已同步其他分頁的清單變更');
  } catch { warning('另一個分頁寫入的清單無法讀取，已保留目前畫面。'); }
});
render();
