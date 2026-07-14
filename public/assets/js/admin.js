const PRESET_TAGS = [
  'Opinion', 'Deep Dive', 'Retrospective', 'Industry',
  'Essay', 'Announcement', 'Game Jam', 'Development',
  'Business', 'Behind the Scenes',
];

let adminPassword = '';
let selectedTags = new Set();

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
  initForms();
  loadAdminContent();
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

// ── Tabs ──────────────────────────────────────────────────────────────────────

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('form-interview').classList.toggle('hidden', tab !== 'interview');
    document.getElementById('form-article').classList.toggle('hidden', tab !== 'article');
    resetInterviewForm();
    resetArticleForm();
  });
});

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  document.getElementById('form-interview').classList.toggle('hidden', tab !== 'interview');
  document.getElementById('form-article').classList.toggle('hidden', tab !== 'article');
}

// ── Init ──────────────────────────────────────────────────────────────────────

function initForms() {
  setTodayDate('iv-date');
  setTodayDate('ar-date');
  addExchangePair();
  buildPresetTags();
}

// ── Exchange pairs (interviews) ────────────────────────────────────────────────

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

// ── Tag selector (articles) ───────────────────────────────────────────────────

function buildPresetTags() {
  const container = document.getElementById('tag-presets');
  container.innerHTML = '';
  PRESET_TAGS.forEach(tag => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-tag-btn' + (selectedTags.has(tag) ? ' selected' : '');
    btn.textContent = tag;
    btn.addEventListener('click', () => toggleTag(tag));
    container.appendChild(btn);
  });
}

function toggleTag(tag) {
  if (selectedTags.has(tag)) {
    selectedTags.delete(tag);
  } else {
    selectedTags.add(tag);
  }
  buildPresetTags();
  renderSelectedTags();
}

function addTag(tag) {
  tag = tag.trim();
  if (!tag) return;
  selectedTags.add(tag);
  buildPresetTags();
  renderSelectedTags();
}

function renderSelectedTags() {
  const container = document.getElementById('selected-tags');
  if (!selectedTags.size) {
    container.innerHTML = '';
    return;
  }
  container.innerHTML = [...selectedTags].map(tag => `
    <span class="selected-tag-chip">
      ${escHtml(tag)}
      <button type="button" data-tag="${escHtml(tag)}">&times;</button>
    </span>
  `).join('');
  container.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => toggleTag(btn.dataset.tag));
  });
}

document.getElementById('add-custom-tag-btn').addEventListener('click', () => {
  const input = document.getElementById('custom-tag-input');
  addTag(input.value);
  input.value = '';
});

document.getElementById('custom-tag-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    addTag(e.target.value);
    e.target.value = '';
  }
});

// ── Interview submit ───────────────────────────────────────────────────────────

document.getElementById('iv-submit-btn').addEventListener('click', async () => {
  const title = document.getElementById('iv-title').value.trim();
  const bannerUrl = document.getElementById('iv-banner').value.trim();
  const date = document.getElementById('iv-date').value;
  const editingId = document.getElementById('editing-id').value;
  const editingType = document.getElementById('editing-type').value;

  if (!title || !bannerUrl || !date) {
    return showFormMsg('iv', 'Please fill in title, banner URL, and date.', 'error');
  }

  const segments = collectSegments();
  if (!segments.length) {
    return showFormMsg('iv', 'Add at least one exchange before publishing.', 'error');
  }

  const isEdit = editingId && editingType === 'interview';
  const method = isEdit ? 'PUT' : 'POST';
  const url = isEdit
    ? `/api/interviews/${encodeURIComponent(editingId)}`
    : '/api/interviews';

  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Admin-Password': adminPassword },
    body: JSON.stringify({ title, banner_url: bannerUrl, published_date: date, segments }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return showFormMsg('iv', err.error || 'Something went wrong.', 'error');
  }

  showFormMsg('iv', isEdit ? 'Interview updated.' : 'Interview published.', 'success');
  resetInterviewForm();
  loadAdminContent();
});

document.getElementById('iv-cancel-btn').addEventListener('click', resetInterviewForm);

// ── Article submit ─────────────────────────────────────────────────────────────

document.getElementById('ar-submit-btn').addEventListener('click', async () => {
  const title = document.getElementById('ar-title').value.trim();
  const bannerUrl = document.getElementById('ar-banner').value.trim();
  const date = document.getElementById('ar-date').value;
  const body = document.getElementById('ar-body').value.trim();
  const editingId = document.getElementById('editing-id').value;
  const editingType = document.getElementById('editing-type').value;

  if (!title || !date || !body) {
    return showFormMsg('ar', 'Please fill in title, date, and body.', 'error');
  }

  const isEdit = editingId && editingType === 'article';
  const method = isEdit ? 'PUT' : 'POST';
  const url = isEdit
    ? `/api/articles/${encodeURIComponent(editingId)}`
    : '/api/articles';

  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Admin-Password': adminPassword },
    body: JSON.stringify({
      title,
      banner_url: bannerUrl,
      published_date: date,
      body,
      tags: [...selectedTags],
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return showFormMsg('ar', err.error || 'Something went wrong.', 'error');
  }

  showFormMsg('ar', isEdit ? 'Article updated.' : 'Article published.', 'success');
  resetArticleForm();
  loadAdminContent();
});

document.getElementById('ar-cancel-btn').addEventListener('click', resetArticleForm);

// ── Reset forms ────────────────────────────────────────────────────────────────

function resetInterviewForm() {
  document.getElementById('iv-title').value = '';
  document.getElementById('iv-banner').value = '';
  setTodayDate('iv-date');
  document.getElementById('exchanges-list').innerHTML = '';
  addExchangePair();
  document.getElementById('editing-id').value = '';
  document.getElementById('editing-type').value = '';
  document.getElementById('iv-submit-btn').textContent = 'Publish Interview';
  document.getElementById('iv-cancel-btn').style.display = 'none';
}

function resetArticleForm() {
  document.getElementById('ar-title').value = '';
  document.getElementById('ar-banner').value = '';
  setTodayDate('ar-date');
  document.getElementById('ar-body').value = '';
  selectedTags.clear();
  buildPresetTags();
  renderSelectedTags();
  document.getElementById('editing-id').value = '';
  document.getElementById('editing-type').value = '';
  document.getElementById('ar-submit-btn').textContent = 'Publish Article';
  document.getElementById('ar-cancel-btn').style.display = 'none';
}

// ── Admin content list ─────────────────────────────────────────────────────────

async function loadAdminContent() {
  const container = document.getElementById('admin-content');
  container.innerHTML = '<p style="color:var(--text-secondary);font-size:0.85rem;">Loading&hellip;</p>';

  const [ivRes, arRes] = await Promise.all([
    fetch('/api/interviews', { headers: { 'X-Admin-Password': adminPassword } }),
    fetch('/api/articles', { headers: { 'X-Admin-Password': adminPassword } }),
  ]);

  const interviews = ivRes.ok ? await ivRes.json() : [];
  const articles = arRes.ok ? await arRes.json() : [];

  const combined = [
    ...interviews.map(iv => ({ ...iv, _type: 'interview' })),
    ...articles.map(ar => ({ ...ar, _type: 'article' })),
  ].sort((a, b) => b.published_date.localeCompare(a.published_date));

  if (!combined.length) {
    container.innerHTML = '<p style="color:var(--text-secondary);font-size:0.85rem;">No content yet.</p>';
    return;
  }

  container.innerHTML = combined.map(item => `
    <div class="admin-interview-row">
      <div class="admin-row-title">
        <span class="card-badge ${item._type === 'interview' ? 'card-badge-interview' : 'card-badge-article'}">
          ${item._type === 'interview' ? 'Interview' : 'Article'}
        </span>
        ${escHtml(item.title)}
      </div>
      <div class="admin-row-date">${item.published_date}</div>
      <div class="admin-row-actions">
        <button class="btn-secondary edit-btn" data-id="${escHtml(item.slug)}" data-type="${item._type}">Edit</button>
        <button class="btn-danger delete-btn" data-id="${escHtml(item.slug)}" data-type="${item._type}">Delete</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.edit-btn').forEach(btn => {
    btn.addEventListener('click', () => loadForEdit(btn.dataset.id, btn.dataset.type));
  });
  container.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteContent(btn.dataset.id, btn.dataset.type));
  });
}

async function loadForEdit(slug, type) {
  const url = type === 'interview'
    ? `/api/interviews/${encodeURIComponent(slug)}`
    : `/api/articles/${encodeURIComponent(slug)}`;

  const res = await fetch(url);
  if (!res.ok) return showFormMsg(type === 'interview' ? 'iv' : 'ar', 'Could not load content.', 'error');
  const data = await res.json();

  document.getElementById('editing-id').value = data.slug;
  document.getElementById('editing-type').value = type;

  if (type === 'interview') {
    switchTab('interview');
    document.getElementById('iv-title').value = data.title;
    document.getElementById('iv-banner').value = data.banner_url;
    document.getElementById('iv-date').value = data.published_date;
    document.getElementById('iv-submit-btn').textContent = 'Update Interview';
    document.getElementById('iv-cancel-btn').style.display = '';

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
  } else {
    switchTab('article');
    document.getElementById('ar-title').value = data.title;
    document.getElementById('ar-banner').value = data.banner_url || '';
    document.getElementById('ar-date').value = data.published_date;
    document.getElementById('ar-body').value = data.body;
    document.getElementById('ar-submit-btn').textContent = 'Update Article';
    document.getElementById('ar-cancel-btn').style.display = '';

    selectedTags = new Set(data.tags ? data.tags.split(',').filter(Boolean) : []);
    buildPresetTags();
    renderSelectedTags();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteContent(slug, type) {
  if (!confirm('Delete this content? This cannot be undone.')) return;

  const url = type === 'interview'
    ? `/api/interviews/${encodeURIComponent(slug)}`
    : `/api/articles/${encodeURIComponent(slug)}`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: { 'X-Admin-Password': adminPassword },
  });

  const msgKey = type === 'interview' ? 'iv' : 'ar';
  if (!res.ok) return showFormMsg(msgKey, 'Delete failed.', 'error');
  showFormMsg(msgKey, 'Deleted.', 'success');
  loadAdminContent();
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function showFormMsg(form, text, type) {
  const el = document.getElementById(`${form}-form-msg`);
  el.textContent = text;
  el.className = `form-msg ${type}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4000);
}

function setTodayDate(fieldId) {
  document.getElementById(fieldId).value = new Date().toISOString().split('T')[0];
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
