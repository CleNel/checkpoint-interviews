(async () => {
  const container = document.getElementById('article-content');
  const params = new URLSearchParams(location.search);
  const id = params.get('id');

  if (!id) {
    container.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:4rem 2rem;">Article not found.</p>';
    return;
  }

  let data;
  try {
    const res = await fetch(`/api/articles/${encodeURIComponent(id)}`);
    if (res.status === 404) throw new Error('not found');
    if (!res.ok) throw new Error('error');
    data = await res.json();
  } catch {
    container.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:4rem 2rem;">Article not found.</p>';
    return;
  }

  document.title = `${data.title} — Checkpoint`;

  const tags = data.tags ? data.tags.split(',').filter(Boolean) : [];
  const tagsHtml = tags.length
    ? `<div class="article-tags">${tags.map(t => `<span class="tag-pill">${escHtml(t)}</span>`).join('')}</div>`
    : '';

  const readingTime = readTime(data.word_count);

  const bannerHtml = data.banner_url
    ? `<div class="interview-banner-wrap">
         <img class="interview-banner" src="${escHtml(data.banner_url)}" alt="${escHtml(data.title)}" />
       </div>`
    : '';

  container.innerHTML = `
    ${bannerHtml}
    <header class="interview-header">
      <div class="content-type-badge badge-article">Article</div>
      <h1>${escHtml(data.title)}</h1>
      <div class="interview-date">${formatDate(data.published_date)} &middot; ${readingTime}</div>
      ${tagsHtml}
    </header>
    <hr class="interview-divider" />
    <article class="interview-body article-body">
      ${renderBody(data.body)}
    </article>
  `;
})();

function renderBody(text) {
  return text.split(/\n\n+/).map(block => {
    block = block.trim();
    if (!block) return '';
    if (block.startsWith('## ')) {
      return `<h2 class="article-subheading">${escHtml(block.slice(3).trim())}</h2>`;
    }
    const lines = block.split('\n').map(line => {
      let out = escHtml(line);
      out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      return out;
    });
    return `<p>${lines.join('<br />')}</p>`;
  }).filter(Boolean).join('');
}

function readTime(wordCount) {
  const mins = Math.max(1, Math.ceil((wordCount || 0) / 200));
  return `${mins} min read`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
