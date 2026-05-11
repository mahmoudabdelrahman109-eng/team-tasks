// ============================================================
//  CREDENTIALS
// ============================================================
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'admin123';

// ============================================================
//  APP STATE
// ============================================================
const S = {
  user:             null,
  members:          [],
  tasks:            [],
  currentView:      'dashboard',
  previousView:     'dashboard',
  currentEntityId:  null,
  waTask:           null,
  waMember:         null,
  confirmCb:        null,
};

// ============================================================
//  INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  const session = localStorage.getItem('auth_session');
  if (session) {
    S.user = JSON.parse(session);
    bootApp();
  } else {
    showLogin();
  }

  document.getElementById('form-login').addEventListener('submit',  handleLogin);
  document.getElementById('form-task').addEventListener('submit',   handleTaskSubmit);
  document.getElementById('form-member').addEventListener('submit', handleMemberSubmit);
  document.getElementById('btn-open-wa').addEventListener('click',  openWhatsApp);
  document.getElementById('btn-confirm').addEventListener('click',  () => {
    if (S.confirmCb) { S.confirmCb(); closeModal('modal-confirm'); }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});

function bootApp() {
  document.getElementById('screen-login').classList.add('hidden');
  document.getElementById('screen-app').classList.remove('hidden');
  loadAll();
  showView('dashboard');
}

function showLogin() {
  document.getElementById('screen-app').classList.add('hidden');
  document.getElementById('screen-login').classList.remove('hidden');
  const btn = document.getElementById('btn-login');
  btn.disabled    = false;
  btn.textContent = 'Sign In';
}

// ============================================================
//  AUTH
// ============================================================
function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl    = document.getElementById('login-error');
  const btn      = document.getElementById('btn-login');

  errEl.classList.add('hidden');
  btn.disabled    = true;
  btn.textContent = 'Signing in…';

  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    const user = { username };
    localStorage.setItem('auth_session', JSON.stringify(user));
    S.user = user;
    bootApp();
  } else {
    errEl.textContent = 'Invalid username or password';
    errEl.classList.remove('hidden');
    btn.disabled    = false;
    btn.textContent = 'Sign In';
  }
}

function logout() {
  localStorage.removeItem('auth_session');
  S.user = null;
  showLogin();
}

// ============================================================
//  DATA  (localStorage)
// ============================================================
function loadAll() {
  loadMembers();
  loadTasks();
}

function loadMembers() {
  const data = localStorage.getItem('members_data');
  S.members = data ? JSON.parse(data) : [];
  syncMemberDropdowns();
}

function loadTasks() {
  const data = localStorage.getItem('tasks_data');
  S.tasks = data ? JSON.parse(data) : [];
}

function saveMembers() {
  localStorage.setItem('members_data', JSON.stringify(S.members));
}

function saveTasks() {
  localStorage.setItem('tasks_data', JSON.stringify(S.tasks));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// ============================================================
//  NAVIGATION
// ============================================================
function showView(viewName, entityId = null) {
  if (viewName !== S.currentView) {
    S.previousView     = S.currentView;
    S.previousEntityId = S.currentEntityId;
  }
  S.currentView     = viewName;
  S.currentEntityId = entityId;

  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById('fab-team')?.remove();
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  const backBtn  = document.getElementById('btn-back');
  const tabViews = ['dashboard', 'tasks', 'team'];
  if (tabViews.includes(viewName)) {
    backBtn.classList.add('hidden');
  } else {
    backBtn.classList.remove('hidden');
  }

  const headerTitle = document.getElementById('header-title');

  switch (viewName) {

    case 'dashboard':
      document.getElementById('view-dashboard').classList.remove('hidden');
      document.getElementById('nav-dashboard').classList.add('active');
      headerTitle.textContent = 'Dashboard';
      renderDashboard();
      break;

    case 'tasks':
      document.getElementById('view-tasks').classList.remove('hidden');
      document.getElementById('nav-tasks').classList.add('active');
      headerTitle.textContent = 'All Tasks';
      renderTaskList();
      break;

    case 'task-detail':
      document.getElementById('view-task-detail').classList.remove('hidden');
      headerTitle.textContent = 'Task Detail';
      renderTaskDetail(entityId);
      break;

    case 'create-task':
      document.getElementById('view-create-task').classList.remove('hidden');
      headerTitle.textContent = entityId ? 'Edit Task' : 'New Task';
      renderCreateTask(entityId);
      break;

    case 'team':
      document.getElementById('view-team').classList.remove('hidden');
      document.getElementById('nav-team').classList.add('active');
      headerTitle.textContent = 'Team';
      renderTeam();
      addFab(() => showView('add-member'));
      break;

    case 'add-member':
      document.getElementById('view-add-member').classList.remove('hidden');
      headerTitle.textContent = entityId ? 'Edit Member' : 'Add Member';
      renderAddMember(entityId);
      break;
  }
}

function goBack() {
  if (S.currentView === 'task-detail') {
    showView(S.previousView === 'tasks' ? 'tasks' : 'dashboard');
  } else if (S.currentView === 'create-task') {
    if (S.currentEntityId) {
      showView('task-detail', S.currentEntityId);
    } else {
      showView('tasks');
    }
  } else if (S.currentView === 'add-member') {
    showView('team');
  } else {
    showView('dashboard');
  }
}

function addFab(onClick) {
  const fab = document.createElement('button');
  fab.id = 'fab-team';
  fab.className = 'fab';
  fab.onclick = onClick;
  fab.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>`;
  document.body.appendChild(fab);
}

// ============================================================
//  DASHBOARD
// ============================================================
function renderDashboard() {
  const tasks   = S.tasks;
  const today   = todayStr();
  const total   = tasks.filter(t => t.status !== 'cancelled').length;
  const pending = tasks.filter(t => t.status === 'pending').length;
  const inProg  = tasks.filter(t => t.status === 'in_progress').length;
  const overdue = tasks.filter(t =>
    t.deadline && t.deadline < today && !['completed','cancelled'].includes(t.status)
  ).length;

  document.getElementById('dashboard-stats').innerHTML = `
    <div class="stat-card primary">
      <div class="stat-num">${total}</div>
      <div class="stat-label">Active Tasks</div>
    </div>
    <div class="stat-card">
      <div class="stat-num" style="color:#d97706">${pending}</div>
      <div class="stat-label">Pending</div>
    </div>
    <div class="stat-card">
      <div class="stat-num" style="color:#2563eb">${inProg}</div>
      <div class="stat-label">In Progress</div>
    </div>
    <div class="stat-card">
      <div class="stat-num" style="color:${overdue > 0 ? 'var(--danger)' : '#6b7280'}">${overdue}</div>
      <div class="stat-label">Overdue</div>
    </div>
  `;

  const recentEl = document.getElementById('recent-tasks');
  const recent   = tasks.slice(0, 5);
  recentEl.innerHTML = recent.length
    ? recent.map(t => taskCardHTML(t)).join('')
    : emptyHTML('No tasks yet', 'Tap + to create your first task');

  const teamEl = document.getElementById('team-overview');
  if (!S.members.length) {
    teamEl.innerHTML = emptyHTML('No team members', 'Add members in the Team tab');
    return;
  }
  teamEl.innerHTML = S.members.map(m => {
    const active = tasks.filter(t => t.assigned_to === m.id && !['completed','cancelled'].includes(t.status)).length;
    return `
      <div class="overview-card">
        <div class="overview-avatar">${initials(m.name)}</div>
        <div style="flex:1">
          <div class="overview-name">${esc(m.name)}</div>
          <div class="overview-sub">${esc(m.department || labelRole(m.role))}</div>
        </div>
        <div class="overview-count">${active} active</div>
      </div>
    `;
  }).join('');
}

// ============================================================
//  TASKS LIST
// ============================================================
function renderTaskList() {
  const fAssignee = document.getElementById('filter-assignee');
  const prev = fAssignee.value;
  fAssignee.innerHTML = `<option value="">All Members</option>` +
    S.members.map(m => `<option value="${m.id}"${prev===m.id?' selected':''}>${esc(m.name)}</option>`).join('');

  applyFilters();
}

function applyFilters() {
  const status   = document.getElementById('filter-status').value;
  const assignee = document.getElementById('filter-assignee').value;
  const priority = document.getElementById('filter-priority').value;

  let list = [...S.tasks];
  if (status)   list = list.filter(t => t.status === status);
  if (assignee) list = list.filter(t => t.assigned_to === assignee);
  if (priority) list = list.filter(t => t.priority === priority);

  const el = document.getElementById('task-list');
  el.innerHTML = list.length
    ? list.map(t => taskCardHTML(t)).join('')
    : emptyHTML('No tasks found', 'Try different filters or create a new task');
}

function clearFilters() {
  document.getElementById('filter-status').value   = '';
  document.getElementById('filter-assignee').value = '';
  document.getElementById('filter-priority').value = '';
  applyFilters();
}

function taskCardHTML(task) {
  const member    = S.members.find(m => m.id === task.assigned_to);
  const name      = member ? member.name : 'Unassigned';
  const today     = todayStr();
  const isOverdue = task.deadline && task.deadline < today && !['completed','cancelled'].includes(task.status);

  return `
    <button class="task-card ${task.priority}" onclick="showView('task-detail','${task.id}')">
      <div class="task-title">${esc(task.title)}</div>
      <div class="task-meta">
        <span class="task-assignee">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
          </svg>
          ${esc(name)}
        </span>
        ${task.deadline ? `<span class="task-deadline${isOverdue?' overdue':''}">${isOverdue?'⚠️ ':''}${fmtDate(task.deadline)}</span>` : ''}
      </div>
      <div class="badges">
        <span class="badge badge-${task.status}">${labelStatus(task.status)}</span>
        <span class="badge badge-${task.priority}">${cap(task.priority)}</span>
      </div>
    </button>
  `;
}

// ============================================================
//  TASK DETAIL
// ============================================================
function renderTaskDetail(taskId) {
  const task = S.tasks.find(t => t.id === taskId);
  if (!task) { goBack(); return; }

  const member    = S.members.find(m => m.id === task.assigned_to);
  const today     = todayStr();
  const isOverdue = task.deadline && task.deadline < today && !['completed','cancelled'].includes(task.status);

  let statusBtns = '';
  if (task.status === 'pending') {
    statusBtns += `<button class="btn btn-outline btn-sm" onclick="updateStatus('${taskId}','in_progress')">▶ Start Task</button>`;
  }
  if (task.status === 'in_progress') {
    statusBtns += `<button class="btn btn-primary btn-sm" onclick="updateStatus('${taskId}','completed')">✓ Mark Complete</button>`;
  }
  if (!['completed','cancelled'].includes(task.status)) {
    statusBtns += `<button class="btn btn-sm" style="color:var(--danger);border:1.5px solid var(--danger);padding:8px 12px;border-radius:8px" onclick="updateStatus('${taskId}','cancelled')">✕ Cancel</button>`;
  }

  document.getElementById('task-detail-content').innerHTML = `
    <div class="detail-header">
      <div class="detail-title">${esc(task.title)}</div>
      <div class="detail-badges">
        <span class="badge badge-${task.status}">${labelStatus(task.status)}</span>
        <span class="badge badge-${task.priority}">${cap(task.priority)} Priority</span>
        ${isOverdue ? `<span class="badge" style="background:#fee2e2;color:#dc2626">⚠️ Overdue</span>` : ''}
      </div>

      <div class="detail-row">
        <div class="detail-label">Assigned</div>
        <div class="detail-value">${member ? esc(member.name) : '—'}</div>
      </div>
      ${task.deadline ? `
      <div class="detail-row">
        <div class="detail-label">Deadline</div>
        <div class="detail-value" style="${isOverdue?'color:var(--danger);font-weight:600':''}">
          ${fmtDate(task.deadline)}
        </div>
      </div>` : ''}
      ${task.description ? `
      <div class="detail-row">
        <div class="detail-label">Details</div>
        <div class="detail-value">${esc(task.description)}</div>
      </div>` : ''}
      ${task.notes ? `
      <div class="detail-row">
        <div class="detail-label">Notes</div>
        <div class="detail-value">${esc(task.notes)}</div>
      </div>` : ''}
      <div class="detail-row">
        <div class="detail-label">Created</div>
        <div class="detail-value">${fmtDateTime(task.created_at)}</div>
      </div>

      ${statusBtns ? `
      <div class="status-section">
        <p>Update Status</p>
        <div class="status-btns">${statusBtns}</div>
      </div>` : ''}
    </div>

    <div class="action-card">
      <h4>Actions</h4>
      <div class="action-btns">
        ${member?.phone ? `
        <button class="btn btn-whatsapp btn-full" onclick="showWaModal('${taskId}')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/>
          </svg>
          Send WhatsApp Notification
        </button>` : `
        <div style="text-align:center;padding:8px;font-size:13px;color:var(--text-2)">
          No phone number — edit member to add WhatsApp
        </div>`}
        <div class="action-row">
          <button class="btn btn-outline" style="flex:1" onclick="showView('create-task','${taskId}')">✏️ Edit Task</button>
          <button class="btn btn-danger btn-sm" onclick="confirmDelete('task','${taskId}')">🗑️</button>
        </div>
      </div>
    </div>
  `;
}

function updateStatus(taskId, newStatus) {
  const t = S.tasks.find(t => t.id === taskId);
  if (!t) return;
  t.status     = newStatus;
  t.updated_at = new Date().toISOString();
  saveTasks();
  toast(`Marked as ${labelStatus(newStatus)}`, 'success');
  renderTaskDetail(taskId);
}

// ============================================================
//  CREATE / EDIT TASK
// ============================================================
function renderCreateTask(taskId = null) {
  const task = taskId ? S.tasks.find(t => t.id === taskId) : null;

  const sel = document.getElementById('task-assignee');
  sel.innerHTML = `<option value="">Select team member…</option>` +
    S.members.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('');

  document.getElementById('task-id').value = '';
  document.getElementById('form-task').reset();
  document.getElementById('task-priority').value = 'medium';
  document.getElementById('btn-save-task').textContent = 'Save & Notify via WhatsApp';

  if (task) {
    document.getElementById('task-id').value          = task.id;
    document.getElementById('task-title').value       = task.title || '';
    document.getElementById('task-assignee').value    = task.assigned_to || '';
    document.getElementById('task-priority').value    = task.priority || 'medium';
    document.getElementById('task-deadline').value    = task.deadline || '';
    document.getElementById('task-description').value = task.description || '';
    document.getElementById('task-notes').value       = task.notes || '';
    document.getElementById('btn-save-task').textContent = 'Update Task';
  }
}

function handleTaskSubmit(e) {
  e.preventDefault();
  const taskId      = document.getElementById('task-id').value;
  const title       = document.getElementById('task-title').value.trim();
  const assignedTo  = document.getElementById('task-assignee').value;
  const priority    = document.getElementById('task-priority').value;
  const deadline    = document.getElementById('task-deadline').value || null;
  const description = document.getElementById('task-description').value.trim() || null;
  const notes       = document.getElementById('task-notes').value.trim() || null;

  const btn = document.getElementById('btn-save-task');
  btn.disabled    = true;
  btn.textContent = 'Saving…';

  const now     = new Date().toISOString();
  const payload = { title, assigned_to: assignedTo, priority, deadline, description, notes, updated_at: now };

  let savedId = taskId;

  if (taskId) {
    const idx = S.tasks.findIndex(t => t.id === taskId);
    if (idx > -1) S.tasks[idx] = { ...S.tasks[idx], ...payload };
    saveTasks();
    toast('Task updated!', 'success');
  } else {
    const created = { ...payload, id: generateId(), status: 'pending', created_at: now };
    S.tasks.unshift(created);
    saveTasks();
    savedId = created.id;
    toast('Task created!', 'success');
  }

  btn.disabled = false;

  showView('task-detail', savedId);
  if (!taskId) {
    const member = S.members.find(m => m.id === assignedTo);
    if (member?.phone) {
      setTimeout(() => showWaModal(savedId), 400);
    }
  }
}

// ============================================================
//  TEAM
// ============================================================
function renderTeam() {
  const el = document.getElementById('member-list');
  if (!S.members.length) {
    el.innerHTML = emptyHTML('No team members', 'Tap + to add your first member');
    return;
  }
  el.innerHTML = S.members.map(m => {
    const active = S.tasks.filter(t => t.assigned_to === m.id && !['completed','cancelled'].includes(t.status)).length;
    const roleBadge = m.role === 'leader'
      ? `<span class="badge" style="background:#f3e8ff;color:#7c3aed">Leader</span>`
      : `<span class="badge" style="background:#f3f4f6;color:#6b7280">Member</span>`;

    return `
      <div class="member-card">
        <div class="avatar">${initials(m.name)}</div>
        <div class="member-info">
          <div class="member-name">${esc(m.name)}</div>
          <div class="member-detail">${m.phone || 'No phone'}${m.department ? ' · ' + esc(m.department) : ''}</div>
          <div class="member-meta">
            ${roleBadge}
            <span style="font-size:12px;color:var(--text-2)">${active} active task${active!==1?'s':''}</span>
          </div>
        </div>
        <div class="member-actions">
          <button class="icon-btn" onclick="showView('add-member','${m.id}')" title="Edit">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="icon-btn danger" onclick="confirmDelete('member','${m.id}')" title="Remove">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/>
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function renderAddMember(memberId = null) {
  const member = memberId ? S.members.find(m => m.id === memberId) : null;

  const mgrSel = document.getElementById('member-manager');
  mgrSel.innerHTML = `<option value="">Direct report to you</option>` +
    S.members
      .filter(m => m.id !== memberId && m.role === 'leader')
      .map(m => `<option value="${m.id}">${esc(m.name)}</option>`)
      .join('');

  document.getElementById('form-member').reset();
  document.getElementById('member-id').value = '';

  if (member) {
    document.getElementById('member-id').value         = member.id;
    document.getElementById('member-name').value       = member.name || '';
    document.getElementById('member-phone').value      = member.phone || '';
    document.getElementById('member-department').value = member.department || '';
    document.getElementById('member-role').value       = member.role || 'member';
    document.getElementById('member-manager').value    = member.manager_id || '';
  }
}

function handleMemberSubmit(e) {
  e.preventDefault();
  const memberId   = document.getElementById('member-id').value;
  const name       = document.getElementById('member-name').value.trim();
  const phone      = document.getElementById('member-phone').value.trim().replace(/[^\d+]/g, '');
  const department = document.getElementById('member-department').value.trim() || null;
  const role       = document.getElementById('member-role').value;
  const managerId  = document.getElementById('member-manager').value || null;

  const payload = { name, phone, department, role, manager_id: managerId };

  if (memberId) {
    const idx = S.members.findIndex(m => m.id === memberId);
    if (idx > -1) S.members[idx] = { ...S.members[idx], ...payload };
    toast('Member updated!', 'success');
  } else {
    S.members.push({ ...payload, id: generateId() });
    toast('Member added!', 'success');
  }

  saveMembers();
  syncMemberDropdowns();
  showView('team');
}

function syncMemberDropdowns() {
  const assigneeSel = document.getElementById('task-assignee');
  const prev        = assigneeSel.value;
  assigneeSel.innerHTML = `<option value="">Select team member…</option>` +
    S.members.map(m => `<option value="${m.id}"${prev===m.id?' selected':''}>${esc(m.name)}</option>`).join('');
}

// ============================================================
//  DELETE
// ============================================================
function confirmDelete(type, id) {
  if (type === 'task') {
    const task = S.tasks.find(t => t.id === id);
    showConfirm(`Delete "${task?.title}"?`, 'This task will be permanently removed.', () => {
      S.tasks = S.tasks.filter(t => t.id !== id);
      saveTasks();
      toast('Task deleted', 'success');
      showView('tasks');
    });
  } else {
    const member   = S.members.find(m => m.id === id);
    const hasTasks = S.tasks.some(t => t.assigned_to === id);
    if (hasTasks) { toast('Cannot remove: member has assigned tasks', 'error'); return; }
    showConfirm(`Remove ${member?.name}?`, 'This member will be removed from your team.', () => {
      S.members = S.members.filter(m => m.id !== id);
      saveMembers();
      toast('Member removed', 'success');
      renderTeam();
    });
  }
}

// ============================================================
//  WHATSAPP
// ============================================================
function showWaModal(taskId) {
  const task   = S.tasks.find(t => t.id === taskId);
  if (!task) return;
  const member = S.members.find(m => m.id === task.assigned_to);
  if (!member?.phone) { toast('No WhatsApp number for this member', 'error'); return; }

  S.waTask   = task;
  S.waMember = member;

  document.getElementById('wa-preview').textContent = buildWaMessage(member, task);
  document.getElementById('modal-whatsapp').classList.remove('hidden');
}

function openWhatsApp() {
  if (!S.waTask || !S.waMember) return;
  const phone = S.waMember.phone.replace(/\D/g, '');
  const msg   = buildWaMessage(S.waMember, S.waTask);
  const url   = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  window.open(url);
  closeModal('modal-whatsapp');
}

function buildWaMessage(member, task) {
  const firstName = member.name.split(' ')[0];
  const deadline  = task.deadline ? fmtDate(task.deadline) : 'No specific deadline';
  const priority  = cap(task.priority);

  let msg = `Hi ${firstName}! 👋\n\nYou have a new task assigned:\n\n📌 *${task.title}*`;
  if (task.description) msg += `\n\n📋 *Details:*\n${task.description}`;
  msg += `\n\n⏰ *Deadline:* ${deadline}`;
  msg += `\n🔴 *Priority:* ${priority}`;
  if (task.notes) msg += `\n\n📝 *Notes:*\n${task.notes}`;
  msg += `\n\nPlease confirm receipt of this task. ✅\n\nThank you!`;
  return msg;
}

// ============================================================
//  MODALS
// ============================================================
function showConfirm(title, message, onConfirm) {
  document.getElementById('confirm-title').textContent   = title;
  document.getElementById('confirm-message').textContent = message;
  S.confirmCb = onConfirm;
  document.getElementById('modal-confirm').classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
  if (id === 'modal-whatsapp') { S.waTask = null; S.waMember = null; }
  if (id === 'modal-confirm')  { S.confirmCb = null; }
}

// ============================================================
//  TOAST
// ============================================================
let toastTimer;
function toast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className   = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

// ============================================================
//  UTILITIES
// ============================================================
function initials(name) {
  return (name || '').split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
}

function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cap(str) { return str ? str.charAt(0).toUpperCase() + str.slice(1) : ''; }

function todayStr() { return new Date().toISOString().split('T')[0]; }

function fmtDate(d) {
  if (!d) return '';
  const date = new Date(d + 'T12:00:00');
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDateTime(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function labelStatus(s) {
  return { pending: 'Pending', in_progress: 'In Progress', completed: 'Completed', cancelled: 'Cancelled' }[s] || s;
}

function labelRole(r) {
  return { admin: 'Admin', leader: 'Team Leader', member: 'Team Member' }[r] || cap(r);
}

function emptyHTML(title, sub) {
  return `
    <div class="empty">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="3" y="3" width="18" height="18" rx="2"/>
        <line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="12" y2="13"/>
      </svg>
      <p>${title}</p><br><small>${sub}</small>
    </div>
  `;
}
