(async () => {
  const list = document.getElementById('interviews-list');

  let interviews, articles;
  try {
    const [ivRes, arRes] = await Promise.all([
      fetch('/api/interviews'),
      fetch('/api/articles'),
    ]);
    if (!ivRes.ok || !arRes.ok) throw new Error('Failed to load');
    interviews = await ivRes.json();
    articles = await arRes.json();
  } catch {
    list.innerHTML = '<p class="no-interviews">Could not load content. Please try again later.</p>';
    return;
  }

  const combined = [
    ...interviews.map(iv => ({ ...iv, _type: 'interview' })),
    ...articles.map(ar => ({ ...ar, _type: 'article' })),
  ].sort((a, b) => b.published_date.localeCompare(a.published_date));

  if (!combined.length) {
    list.innerHTML = '<p class="no-interviews">No posts published yet.</p>';
    return;
  }

  list.innerHTML = combined.map(item =>
    item._type === 'interview' ? renderInterviewCard(item) : renderArticleCard(item)
  ).join('');
})();

function renderInterviewCard(iv) {
  return `
    <a class="interview-card" href="/interview.html?id=${encodeURIComponent(iv.slug)}">
      <div class="card-banner-wrap">
        <img class="card-banner" src="${escHtml(iv.banner_url)}" alt="${escHtml(iv.title)}" loading="lazy" />
      </div>
      <div class="card-info">
        <div class="card-date">
          <span class="card-badge card-badge-interview">Interview</span>
          ${formatDate(iv.published_date)}
        </div>
        <div class="card-title">${escHtml(iv.title)}</div>
        <div class="card-read">Read Interview &rarr;</div>
      </div>
    </a>
  `;
}

function renderArticleCard(ar) {
  const tags = ar.tags ? ar.tags.split(',').filter(Boolean) : [];
  const tagsHtml = tags.length
    ? `<div class="card-tags">${tags.map(t => `<span class="tag-pill">${escHtml(t)}</span>`).join('')}</div>`
    : '';
  const readingTime = readTime(ar.word_count);

  if (ar.banner_url) {
    return `
      <a class="interview-card" href="/article.html?id=${encodeURIComponent(ar.slug)}">
        <div class="card-banner-wrap">
          <img class="card-banner" src="${escHtml(ar.banner_url)}" alt="${escHtml(ar.title)}" loading="lazy" />
        </div>
        <div class="card-info">
          <div class="card-date">
            <span class="card-badge card-badge-article">Article</span>
            ${formatDate(ar.published_date)}
            <span class="card-reading-time">&middot; ${readingTime}</span>
          </div>
          <div class="card-title">${escHtml(ar.title)}</div>
          ${tagsHtml}
          <div class="card-read">Read Article &rarr;</div>
        </div>
      </a>
    `;
  }

  return `
    <a class="interview-card" href="/article.html?id=${encodeURIComponent(ar.slug)}">
      <div class="card-no-banner">
        <div class="card-date">
          <span class="card-badge card-badge-article">Article</span>
          ${formatDate(ar.published_date)}
          <span class="card-reading-time">&middot; ${readingTime}</span>
        </div>
        <div class="card-title">${escHtml(ar.title)}</div>
        ${tagsHtml}
        <div class="card-read" style="margin-top:0.8rem;">Read Article &rarr;</div>
      </div>
    </a>
  `;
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
