/* DetanZa — How to Use page: video gallery with product filter */
DZ.ready.then(({ products, videos: all }) => {
  const videos = all.filter((v) => v.type !== 'review');
  const { esc, videoCard } = DZ;
  const grid = document.getElementById('videoGrid');
  const filter = document.getElementById('videoFilter');

  const usedProducts = products.filter((p) => videos.some((v) => v.productId === p.id));
  const initial = new URLSearchParams(location.search).get('product') || '';
  let active = usedProducts.some((p) => p.id === initial) ? initial : '';

  if (usedProducts.length) {
    filter.innerHTML = [{ id: '', name: 'All videos' }, ...usedProducts]
      .map((p) => `<button type="button" class="chip" data-id="${esc(p.id)}" aria-pressed="${p.id === active}">${esc(p.name)}</button>`)
      .join('');
  }
  filter.hidden = !usedProducts.length;

  function render() {
    const list = videos.filter((v) => !active || v.productId === active);
    grid.innerHTML = list.length
      ? list.map((v) => videoCard(v, products)).join('')
      : `<div class="empty"><strong>Videos are coming soon</strong>We're preparing step-by-step guides for every product.</div>`;
  }

  filter.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    active = btn.dataset.id;
    filter.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
    render();
  });

  render();

  // Written steps and cautions under the videos (the box QR code opens this page)
  const withSteps = products.filter((p) => (p.howToUse || []).length);
  if (withSteps.length) {
    document.getElementById('howSteps').innerHTML = withSteps
      .map((p) => `
        <article>
          <h2>${esc(p.name)}: step by step</h2>
          <ol class="step-list">${p.howToUse.filter((s) => !/scan the qr/i.test(s)).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          ${p.caution ? `<h3>Caution &amp; storage</h3><p>${esc(p.caution)}</p>` : ''}
          <a class="btn btn-primary" href="${DZ.productUrl(p)}">View product &amp; order</a>
        </article>`)
      .join('');
    document.getElementById('stepsSection').hidden = false;
  }
});
