(async () => {
  const list = document.getElementById('interviews-list');

  let interviews;
  try {
    const res = await fetch('/api/interviews');
    if (!res.ok) throw new Error('Failed to load');
    interviews = await res.json();
  } catch {
    list.innerHTML = '<p class="no-interviews">Could not load interviews. Please try again later.</p>';
    return;
  }

  if (!interviews.length) {
    list.innerHTML = '<p class="no-interviews">No interviews published yet.</p>';
    return;
  }

  list.innerHTML = interviews.map(iv => `
    <a class="interview-card" href="/interview.html?id=${encodeURIComponent(iv.slug)}">
      <div class="card-banner-wrap">
        <img class="card-banner" src="${escHtml(iv.banner_url)}" alt="${escHtml(iv.title)}" loading="lazy" />
      </div>
      <div class="card-info">
        <div class="card-date">${formatDate(iv.published_date)}</div>
        <div class="card-title">${escHtml(iv.title)}</div>
        <div class="card-read">Read Interview &rarr;</div>
      </div>
    </a>
  `).join('');
})();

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
