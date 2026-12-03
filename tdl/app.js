(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const queueKey = 'nayel.tdl.pending.v2', cacheKey = 'nayel.tdl.cache.v2';
  let base = [], tasks = [], filter = 'all', removed = null, entered = false, running = false, entering = false;
  let clicks = 0, spaces = 0, memoryQueue = [], storageFailed = false;
  const valid = value => Array.isArray(value) && value.every(t => t && typeof t.id === 'string' && typeof t.text === 'string' && typeof t.done === 'boolean');
  function readQueue() { if (storageFailed) return memoryQueue; try { const q = JSON.parse(localStorage.getItem(queueKey) || '[]'); return Array.isArray(q) ? q : []; } catch { return memoryQueue; } }
  function writeQueue(q) { memoryQueue = q; try { localStorage.setItem(queueKey, JSON.stringify(q)); storageFailed = false; } catch { storageFailed = true; } }
  function notice(text) { $('message').textContent = text; $('undo').hidden = !removed; }
  function derive() {
    tasks = base.map(t => ({...t}));
    for (const op of readQueue()) {
      const task = tasks.find(t => t.id === op.id);
      if (op.type === 'add' && !task) tasks.push({...op.task});
      if (op.type === 'done' && task) task.done = op.done;
      if (op.type === 'delete') tasks = tasks.filter(t => t.id !== op.id || (op.onlyDone && !t.done));
    }
    tasks.sort((a,b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  }
  function enqueue(ops) {
    const q = readQueue(); q.push(...ops.map(op => ({...op, opId:crypto.randomUUID()}))); writeQueue(q);
    derive(); render(); $('sync').textContent = storageFailed ? 'keep this tab open until synced' : 'saving…'; void sync();
  }
  async function request(body) {
    const response = await fetch('/api/tdl', { method:body ? 'POST':'GET', credentials:'same-origin', cache:'no-store', headers:body ? {'Content-Type':'application/json'} : {}, body:body ? JSON.stringify(body):undefined, signal:AbortSignal.timeout(12000) });
    if (response.status === 401) { entered = false; $('gate').hidden = false; $('list').hidden = true; throw new Error('entry required'); }
    if (!response.ok) throw new Error('sync unavailable');
    return response.json();
  }
  function showList() { entered = true; $('gate').hidden = true; $('list').hidden = false; }
  async function sync() {
    if (running || !entered) return;
    running = true;
    try {
      let q = readQueue();
      while (q.length) {
        const op = q[0]; await request(op);
        // Keep acknowledged changes visible even if the following refresh fails.
        base = [...base];
        const current = base.find(t => t.id === op.id);
        if (op.type === 'add' && !current) base.push({...op.task});
        if (op.type === 'done' && current) base = base.map(t => t.id === op.id ? {...t, done:op.done} : t);
        if (op.type === 'delete') base = base.filter(t => t.id !== op.id || (op.onlyDone && !t.done));
        q = readQueue().filter(item => item.opId !== op.opId); writeQueue(q);
      }
      const data = await request(); if (!valid(data.tasks)) throw new Error('invalid tasks');
      base = data.tasks; try { localStorage.setItem(cacheKey, JSON.stringify(base)); } catch {}
      derive(); render(); $('sync').textContent = readQueue().length ? 'saving…' : 'synced across your devices';
    } catch {
      $('sync').textContent = readQueue().length ? (storageFailed ? 'not synced — keep this tab open' : 'offline — changes saved here, retrying…') : 'disconnected — reconnecting…';
    } finally { running = false; }
  }
  let rendered = '';
  function render() {
    const remaining = tasks.filter(t => !t.done).length;
    $('count').textContent = `${remaining} ${remaining === 1 ? 'thing' : 'things'} left`;
    $('clear').hidden = !tasks.some(t => t.done);
    const visible = tasks.filter(t => filter === 'all' || (filter === 'done' ? t.done : !t.done));
    const signature = JSON.stringify(visible);
    if (signature !== rendered) {
      rendered = signature;
      const active = document.activeElement;
      const focusId = active?.dataset.id, focusKind = active?.dataset.kind;
      $('tasks').replaceChildren();
      for (const task of visible) {
        const row = document.createElement('li'); row.classList.toggle('done', task.done);
        const label = document.createElement('label');
        const check = document.createElement('input'); check.type = 'checkbox'; check.checked = task.done; check.dataset.id = task.id; check.dataset.kind = 'check';
        const text = document.createElement('span'); text.textContent = task.text;
        check.addEventListener('change', () => { enqueue([{type:'done',id:task.id,done:check.checked}]); });
        label.append(check, text);
        const del = document.createElement('button'); del.type = 'button'; del.className = 'delete'; del.dataset.id=task.id; del.dataset.kind='delete'; del.setAttribute('aria-label', `delete ${task.text}`);
        del.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
        del.addEventListener('click', () => { removed = [{...task}]; enqueue([{type:'delete',id:task.id}]); notice('task deleted.'); $('undo').focus(); });
        row.append(label, del); $('tasks').append(row);
      }
      if (focusId) { const next = Array.from($('tasks').querySelectorAll('[data-id]')).find(el => el.dataset.id === focusId && el.dataset.kind === focusKind); (next || $('new-task')).focus(); }
    }
    $('empty').hidden = visible.length > 0;
    $('empty').textContent = !tasks.length ? 'a little space for what’s next. add your first task above.' : filter === 'done' ? 'nothing done yet. one thing at a time.' : 'all caught up. take a breath.';
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  }
  $('new-task').addEventListener('input', () => { $('add-form').querySelector('button').disabled = !$('new-task').value.trim(); });
  $('add-form').addEventListener('submit', event => {
    event.preventDefault(); const text = $('new-task').value.trim(); if (!text) return;
    const task = {id:crypto.randomUUID(), text, done:false, createdAt:Date.now()};
    filter = filter === 'done' ? 'all' : filter; $('new-task').value = ''; $('add-form').querySelector('button').disabled = true;
    enqueue([{type:'add',id:task.id,task}]); notice(''); $('new-task').focus();
  });
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => { filter = button.dataset.filter; render(); }));
  $('clear').addEventListener('click', () => {
    removed = tasks.filter(t => t.done).map(t => ({...t}));
    enqueue(removed.map(t => ({type:'delete',id:t.id,onlyDone:true}))); notice('completed tasks cleared.'); $('undo').focus();
  });
  $('undo').addEventListener('click', () => { if (!removed) return; const restore = removed; removed = null; enqueue(restore.map(task => ({type:'add',id:task.id,task}))); notice('tasks restored.'); $('new-task').focus(); });
  async function enter() {
    if (entering) return; entering = true; $('entry-message').textContent = 'opening…';
    try { await request({action:'enter'}); showList(); await sync(); $('new-task').focus(); }
    catch { $('entry-message').textContent = 'couldn’t connect. try again.'; }
    finally { entering = false; clicks = 0; spaces = 0; }
  }
  function gesture(kind) {
    if (entered || entering) return;

    if (kind === 'click') clicks++; else spaces++;
    if (clicks >= 3 || spaces >= 3) void enter();
    else $('entry-message').textContent = 'incorrect password.';
  }
  $('entry-form').addEventListener('submit', event => { event.preventDefault(); gesture('click'); });
  document.addEventListener('keydown', event => { if (!entered && event.code === 'Space' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) { event.preventDefault(); gesture('space'); } });
  window.addEventListener('online', () => void sync());
  window.addEventListener('focus', () => void sync());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void sync(); });
  window.addEventListener('storage', event => { if (event.key === queueKey) { derive(); render(); void sync(); } });
  setInterval(() => { if (!document.hidden) void sync(); }, 2000);
  (async () => {
    try { const cached = JSON.parse(localStorage.getItem(cacheKey) || '[]'); if (valid(cached)) base = cached; } catch {}
    derive(); render();
    try { const data = await request(); if (!valid(data.tasks)) throw new Error('invalid tasks'); base = data.tasks; showList(); derive(); render(); await sync(); }
    catch { if ($('gate').hidden) $('sync').textContent = 'disconnected — reconnecting…'; }
  })();
})();