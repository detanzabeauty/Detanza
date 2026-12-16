/* DetanZa — product detail page (/product?id=...) */
DZ.ready.then(({ settings, products, videos }) => {
  const { esc, money, discount, buyLink, productCard, videoCard, img, ICONS } = DZ;
  const root = document.getElementById('productRoot');
  const id = new URLSearchParams(location.search).get('id');
  const p = products.find((x) => x.id === id);

  if (!p) {
    document.title = 'Product not found — DetanZa™';
    root.innerHTML = `
      <div class="notice">
        <h1>Product not found</h1>
        <p>This product may have been removed or the link is incorrect.</p>
        <a class="btn btn-primary" href="/#shop">Back to Shop</a>
      </div>`;
    return;
  }

  document.title = `${p.name} — DetanZa™`;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.content = p.tagline || (p.description || "").slice(0, 150) || desc.content;

  const images = [p.image, ...(p.gallery || [])].filter(Boolean);
  const off = discount(p);
  const buy = buyLink(p, settings);
  const linked = videos.filter((v) => v.productId === p.id);
  const related = linked.filter((v) => v.type !== 'review');
  const reviews = linked.filter((v) => v.type === 'review');

  const mainImg = images.length
    ? `<img id="pdpMainImg" src="${esc(img(images[0], 1000))}" alt="${esc(p.name)}">`
    : `<div class="noimg" style="display:flex;align-items:center;justify-content:center;height:100%;padding:25%"><img src="/logo-cropped.png" alt="" style="opacity:.5;height:auto"></div>`;

  root.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="/">Home</a><span>/</span><a href="/#shop">Shop</a>
      ${p.category ? `<span>/</span><span>${esc(p.category)}</span>` : ''}
    </nav>
    <div class="pdp">
      <div class="pdp-gallery">
        <div class="pdp-main">${mainImg}</div>
        ${images.length > 1 ? `<div class="pdp-thumbs">${images
          .map((src, i) => `<button type="button" data-src="${esc(img(src, 1000))}" aria-current="${i === 0}" aria-label="Show image ${i + 1}"><img src="${esc(img(src, 160))}" alt=""></button>`)
          .join('')}</div>` : ''}
      </div>
      <div class="pdp-info">
        ${p.category ? `<span class="product-cat">${esc(p.category)}</span>` : ''}
        <h1>${esc(p.name)}</h1>
        ${p.tagline ? `<p class="pdp-tagline">${esc(p.tagline)}</p>` : ''}
        ${p.size ? `<span class="pdp-size">${esc(p.size)}</span>` : ''}
        <div class="price-row">
          ${p.price != null ? `<span class="price">${money(p.price)}</span>` : ''}
          ${off ? `<span class="mrp">MRP ${money(p.mrp)}</span><span class="off">${off}% off</span>` : ''}
        </div>
        ${p.price != null ? `<p class="tax-note">Inclusive of all taxes</p>` : ''}
        <div class="pdp-actions">
          ${buy.wa ? `<a class="btn btn-wa" href="#orderForm">${ICONS.wa}${esc(buy.label)}</a>` : `<a class="btn btn-primary" href="${esc(buy.href)}" ${buy.external ? 'target="_blank" rel="noopener"' : ''}>${esc(buy.label)}</a>`}
          <button type="button" class="btn btn-light" id="enquireBtn">${ICONS.wa} Enquire</button>
          ${related.length ? `<a class="btn btn-outline" href="#howto">Watch How to Use</a>` : ''}
        </div>
        ${buy.wa ? `<form class="order-form" id="orderForm">
          <h2>Order this product</h2>
          <label>Quantity<input name="qty" type="number" min="1" max="20" value="1" required></label>
          <label>Your name<input name="name" autocomplete="name" minlength="2" maxlength="80" required></label>
          <label class="wide">Mobile number<input name="phone" type="tel" autocomplete="tel" inputmode="tel" minlength="10" maxlength="16" required></label>
          <label class="wide">Delivery address with pincode<textarea name="address" rows="2" autocomplete="street-address" minlength="10" maxlength="500" required></textarea></label>
          <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button class="btn btn-wa wide" type="submit">${ICONS.wa}Place order on WhatsApp</button>
          <p class="form-status wide" role="status"></p>
          <p class="form-note wide">We save these details to process your order. Price, payment and delivery are confirmed on WhatsApp.</p>
        </form>` : ''}
        ${p.description ? `<div class="pdp-block"><h2>Description</h2><p>${esc(p.description)}</p></div>` : ''}
        ${(p.benefits || []).length ? `<div class="pdp-block"><h2>Key Benefits</h2><ul class="benefit-list">${p.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>` : ''}
        ${(p.howToUse || []).length ? `<div class="pdp-block"><h2>How to Use</h2><ol class="step-list">${p.howToUse.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}
        ${p.ingredients ? `<details class="pdp-block pdp-acc"><summary><h2>Ingredients</h2></summary><p>${esc(p.ingredients)}</p></details>` : ''}
        ${p.caution ? `<details class="pdp-block pdp-acc"><summary><h2>Caution &amp; Storage</h2></summary><p>${esc(p.caution)}</p></details>` : ''}
      </div>
    </div>
    <dialog class="enquiry-dialog" id="enquiryDialog" aria-labelledby="enquiryTitle">
      <form class="order-form inquiry" id="enquiryForm">
        <h2 id="enquiryTitle">Enquire about ${esc(p.name)}</h2>
        <button type="button" class="enquiry-close" aria-label="Close">&times;</button>
        <label class="wide">Your name<input name="name" autocomplete="name" minlength="2" maxlength="80" required></label>
        <label class="wide">Mobile number<input name="phone" type="tel" autocomplete="tel" minlength="10" maxlength="16" required></label>
        <label class="wide">City / address<input name="address" autocomplete="street-address" maxlength="500"></label>
        <label class="wide">Your question<textarea name="message" rows="3" maxlength="800" required>I want to know more about ${esc(p.name)}.</textarea></label>
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn btn-wa wide" type="submit">${ICONS.wa}Send on WhatsApp</button>
        <p class="form-status wide" role="status"></p>
      </form>
    </dialog>
    ${related.length ? `
      <section id="howto" style="padding-bottom:56px">
        <div class="section-head"><div><h2>How to Use — Video</h2><p>Watch and follow along.</p></div></div>
        <div class="video-grid">${related.map((v) => videoCard(v, products)).join('')}</div>
      </section>` : ''}
    ${reviews.length ? `
      <section style="padding-bottom:56px">
        <div class="section-head"><div><h2>Customer Reviews</h2></div></div>
        <div class="video-grid">${reviews.map((v) => videoCard(v, products)).join('')}</div>
      </section>` : ''}`;

  // Order form: saved in the admin panel, then sent on WhatsApp
  const form = document.getElementById('orderForm');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    DZ.sendForm(form, settings.whatsapp, { ...d, productId: p.id, qty: Number(d.qty) }, (orderId) =>
      `Hi DetanZa, I want to order:\n${p.name} × ${d.qty}${orderId ? `\nOrder no: ${orderId}` : ''}\nName: ${d.name}\nMobile: ${d.phone}\nAddress: ${d.address}`);
  });
  // Enquiry popup: customer details are saved and sent on WhatsApp
  const dialog = document.getElementById('enquiryDialog');
  const enquiry = document.getElementById('enquiryForm');
  document.getElementById('enquireBtn').addEventListener('click', () => dialog.showModal());
  dialog.querySelector('.enquiry-close').addEventListener('click', () => dialog.close());
  enquiry.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(enquiry));
    DZ.sendForm(enquiry, settings.whatsapp, { ...d, type: 'inquiry', message: `${p.name}: ${d.message}` }, (id) =>
      `Hi DetanZa, I have an enquiry.\nProduct: ${p.name}${id ? `\nRef: ${id}` : ''}\nName: ${d.name}\nMobile: ${d.phone}${d.address ? `\nAddress: ${d.address}` : ''}\nQuestion: ${d.message}`);
  });

  if (location.hash === '#orderForm') form?.scrollIntoView();

  // Related products: same category first
  const others = products
    .filter((x) => x.id !== p.id)
    .sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category))
    .slice(0, 4);
  if (others.length) {
    document.getElementById('relatedGrid').innerHTML = others.map((x) => productCard(x, settings)).join('');
    document.getElementById('relatedSection').hidden = false;
  }
});
