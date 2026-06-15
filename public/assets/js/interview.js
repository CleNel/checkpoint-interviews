(async () => {
  const container = document.getElementById('interview-content');
  const params = new URLSearchParams(location.search);
  const id = params.get('id');

  if (!id) {
    container.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:4rem 2rem;">Interview not found.</p>';
    return;
  }

  let data;
  try {
    const res = await fetch(`/api/interviews/${encodeURIComponent(id)}`);
    if (res.status === 404) throw new Error('not found');
    if (!res.ok) throw new Error('error');
    data = await res.json();
  } catch {
    container.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:4rem 2rem;">Interview not found.</p>';
    return;
  }

  document.title = `${data.title} — Checkpoint`;

  const segmentsHtml = data.segments.map(seg => {
    const isHost = seg.speaker === 'host';
    return `
      <div class="segment ${isHost ? 'segment-host' : 'segment-guest'}">
        <div class="segment-label">${isHost ? 'Host' : 'Guest'}</div>
        <div class="segment-text">${escHtml(seg.text).replace(/\n/g, '<br />')}</div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="interview-banner-wrap">
      <img class="interview-banner" src="${escHtml(data.banner_url)}" alt="${escHtml(data.title)}" />
    </div>
    <header class="interview-header">
      <h1>${escHtml(data.title)}</h1>
      <div class="interview-date">${formatDate(data.published_date)}</div>
    </header>
    <hr class="interview-divider" />
    <article class="interview-body">
      ${segmentsHtml}
    </article>
  `;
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
