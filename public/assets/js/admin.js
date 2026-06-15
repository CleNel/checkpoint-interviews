let adminPassword = '';

// ── Auth ──────────────────────────────────────────────────────────────────────

document.getElementById('login-btn').addEventListener('click', async () => {
  const pw = document.getElementById('password-input').value.trim();
  if (!pw) return showAuthMsg('Enter your password.', 'error');

  const res = await fetch('/api/interviews', {
    headers: { 'X-Admin-Password': pw }
  });

  if (res.status === 401) return showAuthMsg('Incorrect password.', 'error');

  adminPassword = pw;
  document.getElementById('auth-gate').classList.add('hidden');
  document.getElementById('admin-panel').classList.remove('hidden');
  setTodayDate();
  addExchangePair();
  loadAdminInterviews();
});

document.getElementById('password-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('login-btn').click();
});

function showAuthMsg(text, type) {
  const el = document.getElementById('auth-msg');
  el.textContent = text;
  el.className = `form-msg ${type}`;
  el.classList.remove('hidden');
}

// ── Exchange pairs ─────────────────────────────────────────────────────────────

document.getElementById('add-exchange-btn').addEventListener('click', () => addExchangePair());

function addExchangePair(hostVal = '', guestVal = '') {
  const list = document.getElementById('exchanges-list');
  const pair = document.createElement('div');
  pair.className = 'exchange-pair';
  pair.innerHTML = `
    <button class="remove-pair" type="button" title="Remove">&times;</button>
    <div class="pair-label host">Host</div>
    <textarea placeholder="Your question or comment..." rows="3">${escHtml(hostVal)}</textarea>
    <div class="pair-label">Guest</div>
    <textarea placeholder="Their response..." rows="4">${escHtml(guestVal)}</textarea>
  `;
  pair.querySelector('.remove-pair').addEventListener('click', () => pair.remove());
  list.appendChild(pair);
}

// ── Submit ────────────────────────────────────────────────────────────────────

document.getElementById('submit-btn').addEventListener('click', async () => {
  const title = document.getElementById('field-title').value.trim();
  const bannerUrl = document.getElementById('field-banner').value.trim();
  const date = document.getElementById('field-date').value;
  const editingId = document.getElementById('editing-id').value;

  if (!title || !bannerUrl || !date) {
    return showFormMsg('Please fill in title, banner URL, and date.', 'error');
  }

  const segments = collectSegments();
  if (!segments.length) {
    return showFormMsg('Add at least one exchange before publishing.', 'error');
  }

  const body = { title, banner_url: bannerUrl, published_date: date, segments };

  const method = editingId ? 'PUT' : 'POST';
  const url = editingId ? `/api/interviews/${encodeURIComponent(editingId)}` : '/api/interviews';

  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Password': adminPassword
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return showFormMsg(err.error || 'Something went wrong.', 'error');
  }

  showFormMsg(editingId ? 'Interview updated.' : 'Interview published.', 'success');
  resetForm();
  loadAdminInterviews();
});

document.getElementById('cancel-edit-btn').addEventListener('click', resetForm);

function collectSegments() {
  const pairs = document.querySelectorAll('.exchange-pair');
  const segments = [];
  pairs.forEach(pair => {
    const [hostTA, guestTA] = pair.querySelectorAll('textarea');
    const hostText = hostTA.value.trim();
    const guestText = guestTA.value.trim();
    if (hostText) segments.push({ speaker: 'host', text: hostText });
    if (guestText) segments.push({ speaker: 'guest', text: guestText });
  });
  return segments;
}

function resetForm() {
  document.getElementById('field-title').value = '';
  document.getElementById('field-banner').value = '';
  setTodayDate();
  document.getElementById('exchanges-list').innerHTML = '';
  addExchangePair();
  document.getElementById('editing-id').value = '';
  document.getElementById('submit-btn').textContent = 'Publish Interview';
  document.getElementById('cancel-edit-btn').style.display = 'none';
}

function showFormMsg(text, type) {
  const el = document.getElementById('form-msg');
  el.textContent = text;
  el.className = `form-msg ${type}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4000);
}

function setTodayDate() {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('field-date').value = today;
}

// ── Admin interview list ───────────────────────────────────────────────────────

async function loadAdminInterviews() {
  const container = document.getElementById('admin-interviews');
  container.innerHTML = '<p style="color:var(--text-secondary);font-size:0.85rem;">Loading&hellip;</p>';

  const res = await fetch('/api/interviews', {
    headers: { 'X-Admin-Password': adminPassword }
  });
  const interviews = await res.json();

  if (!interviews.length) {
    container.innerHTML = '<p style="color:var(--text-secondary);font-size:0.85rem;">No interviews yet.</p>';
    return;
  }

  container.innerHTML = interviews.map(iv => `
    <div class="admin-interview-row" data-id="${escHtml(iv.slug)}">
      <div class="admin-row-title">${escHtml(iv.title)}</div>
      <div class="admin-row-date">${iv.published_date}</div>
      <div class="admin-row-actions">
        <button class="btn-secondary edit-btn" data-id="${escHtml(iv.slug)}">Edit</button>
        <button class="btn-danger delete-btn" data-id="${escHtml(iv.slug)}">Delete</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.edit-btn').forEach(btn => {
    btn.addEventListener('click', () => loadForEdit(btn.dataset.id));
  });
  container.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteInterview(btn.dataset.id));
  });
}

async function loadForEdit(slug) {
  const res = await fetch(`/api/interviews/${encodeURIComponent(slug)}`);
  if (!res.ok) return showFormMsg('Could not load interview.', 'error');
  const data = await res.json();

  document.getElementById('field-title').value = data.title;
  document.getElementById('field-banner').value = data.banner_url;
  document.getElementById('field-date').value = data.published_date;
  document.getElementById('editing-id').value = data.slug;
  document.getElementById('submit-btn').textContent = 'Update Interview';
  document.getElementById('cancel-edit-btn').style.display = '';

  const list = document.getElementById('exchanges-list');
  list.innerHTML = '';

  let i = 0;
  while (i < data.segments.length) {
    const hostSeg = data.segments[i]?.speaker === 'host' ? data.segments[i] : null;
    const guestSeg = data.segments[i + (hostSeg ? 1 : 0)]?.speaker === 'guest'
      ? data.segments[i + (hostSeg ? 1 : 0)]
      : null;
    addExchangePair(hostSeg?.text || '', guestSeg?.text || '');
    i += (hostSeg ? 1 : 0) + (guestSeg ? 1 : 0);
    if (!hostSeg && !guestSeg) break;
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteInterview(slug) {
  if (!confirm(`Delete this interview? This cannot be undone.`)) return;

  const res = await fetch(`/api/interviews/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    headers: { 'X-Admin-Password': adminPassword }
  });

  if (!res.ok) return showFormMsg('Delete failed.', 'error');
  showFormMsg('Interview deleted.', 'success');
  loadAdminInterviews();
}

// ── Util ──────────────────────────────────────────────────────────────────────

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
