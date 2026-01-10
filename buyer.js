const LEGACY_CART_KEY = 'kvpm_cart';
const CART_KEYS = {
  bpp: 'kvpm_cart_bpp',
  bpr: 'kvpm_cart_bpr',
  bpm: 'kvpm_cart_bpm',
};
const CART_LABELS = {
  bpp: 'BPP',
  bpr: 'BPR',
  bpm: 'BPM',
};
const CART_ORDER = ['bpp', 'bpr', 'bpm'];
const ACTIVE_CART_KEY = 'kvpm_cart_active';
const AUTH_KEY = 'kvpm_session';
const ACCOUNTS_KEY = 'kvpm_accounts';
let buyerAuthMode = 'login';
let pendingOrder = null;
let lastOrderId = null;
let receiptUploadLinks = [];
let activeCartKey = CART_ORDER[0];
let activeCategoryFilter = 'all';
const ADD_ONS = [
  { id: 'gift-wrap', name: 'Bungkus Hadiah', price: 2.5 },
  { id: 'greeting-card', name: 'Kad Ucapan', price: 1.5 },
  { id: 'care-pack', name: 'Pek Penjagaan', price: 3.0 },
];
let selectedAddons = new Set();

const elements = {
  productsGrid: document.getElementById('productsGrid'),
  cartDrawer: document.getElementById('cartDrawer'),
  cartItems: document.getElementById('cartItems'),
  cartTotal: document.getElementById('cartTotal'),
  cartCount: document.getElementById('cartCount'),
  checkoutBtn: document.getElementById('checkoutBtn'),
  closeCartBtn: document.getElementById('closeCartBtn'),
  searchInput: document.getElementById('search'),
  openCartBtn: document.getElementById('openCartBtn'),
  year: document.getElementById('year'),
  buyerEmail: document.getElementById('buyerEmail'),
  buyerPassword: document.getElementById('buyerPassword'),
  buyerLogoutBtn: document.getElementById('buyerLogoutBtn'),
  buyerAuthStatus: document.getElementById('buyerAuthStatus'),
  buyerSubmitBtn: document.getElementById('buyerSubmitBtn'),
  buyerTabLogin: document.getElementById('buyerTabLogin'),
  buyerTabRegister: document.getElementById('buyerTabRegister'),
  buyerAuthPanel: document.getElementById('buyerAuthPanel'),
  buyerOpenAuth: document.getElementById('buyerOpenAuth'),
  filterMinPrice: document.getElementById('filterMinPrice'),
  filterMaxPrice: document.getElementById('filterMaxPrice'),
  filterInStock: document.getElementById('filterInStock'),
  categoryTabs: document.getElementById('categoryTabs'),
  checkoutModal: document.getElementById('checkoutModal'),
  checkoutSummary: document.getElementById('checkoutSummary'),
  buyerPhone: document.getElementById('buyerPhone'),
  qrContainer: document.getElementById('qrContainer'),
  confirmPaymentBtn: document.getElementById('confirmPaymentBtn'),
  receiptContainer: document.getElementById('receiptContainer'),
  printReceiptBtn: document.getElementById('printReceiptBtn'),
  closeCheckoutBtn: document.getElementById('closeCheckoutBtn'),
  paymentProof: document.getElementById('paymentProof'),
  submitProofBtn: document.getElementById('submitProofBtn'),
  proofStatus: document.getElementById('proofStatus'),
  proofUploadLinks: document.getElementById('proofUploadLinks'),
  proofUploadForm: document.getElementById('proofUploadForm'),
  cartTabs: document.getElementById('cartTabs'),
  cartMeta: document.getElementById('cartMeta'),
};

function formatCurrency(value) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}

function setFooterYear() {
  if (elements.year) {
    elements.year.textContent = new Date().getFullYear();
  }
}

function seedAccounts() {
  if (localStorage.getItem(ACCOUNTS_KEY)) return;
  const defaults = [
    { email: 'pembeli@example.com', password: 'pembeli123', role: 'buyer' },
    { email: 'penjual@example.com', password: 'penjual123', role: 'seller' },
  ];
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(defaults));
}

function getAccounts() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY)) || [];
  } catch (err) {
    console.error('Gagal baca akaun', err);
    return [];
  }
}

function saveAccounts(accounts) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY));
  } catch (err) {
    return null;
  }
}

function setCurrentUser(user) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  renderAuthState();
}

function clearSession() {
  localStorage.removeItem(AUTH_KEY);
  renderAuthState();
}

function renderAuthState() {
  const user = getCurrentUser();
  if (!elements.buyerAuthStatus || !elements.buyerLogoutBtn || !elements.buyerSubmitBtn) return;

  if (user) {
    elements.buyerAuthStatus.textContent = `Status: Log masuk sebagai ${user.email} (${user.role})`;
    elements.buyerLogoutBtn.style.display = 'inline-flex';
    elements.buyerSubmitBtn.disabled = true;
    if (elements.buyerEmail) elements.buyerEmail.value = user.email;
    if (elements.buyerPassword) elements.buyerPassword.value = '';
  } else {
    elements.buyerAuthStatus.textContent = 'Status: belum log masuk';
    elements.buyerLogoutBtn.style.display = 'none';
    elements.buyerSubmitBtn.disabled = false;
  }
}

function setBuyerMode(mode) {
  buyerAuthMode = mode;
  if (elements.buyerTabLogin) elements.buyerTabLogin.classList.toggle('active', mode === 'login');
  if (elements.buyerTabRegister) elements.buyerTabRegister.classList.toggle('active', mode === 'register');
  if (elements.buyerSubmitBtn) {
    elements.buyerSubmitBtn.textContent = mode === 'login' ? 'Log Masuk' : 'Daftar & Log Masuk';
  }
}

function normalizeCategory(category) {
  const value = String(category || '').trim().toLowerCase();
  if (value.includes('bpr')) return 'bpr';
  if (value.includes('bpm')) return 'bpm';
  if (value.includes('bpp')) return 'bpp';
  return CART_ORDER[0];
}

function extractDriveFileId(url) {
  const safeUrl = String(url || '');
  if (!safeUrl.includes('drive.google.com')) return '';
  const match = safeUrl.match(/(?:file\/d\/|id=)([a-zA-Z0-9_-]{10,})/);
  return match ? match[1] : '';
}

function normalizeDriveImageUrl(url) {
  if (!url) return '';
  const driveId = extractDriveFileId(url);
  if (!driveId) return url;
  return `https://drive.google.com/uc?export=view&id=${driveId}`;
}

function getReceiptUploadLinks(order) {
  const sellers = order?.sellers || [];
  return sellers
    .map((seller) => ({
      email: seller.email || 'Penjual',
      url: seller.receiptUrl || '',
    }))
    .filter((entry) => entry.url);
}

function renderProofUploadLinks(order) {
  if (!elements.proofUploadLinks) return;
  const links = getReceiptUploadLinks(order);
  receiptUploadLinks = links;
  const hasLinks = links.length > 0;

  if (elements.proofUploadForm) {
    elements.proofUploadForm.style.display = hasLinks ? 'none' : '';
  }
  if (elements.submitProofBtn) {
    elements.submitProofBtn.style.display = hasLinks ? 'none' : '';
  }

  if (!hasLinks) {
    elements.proofUploadLinks.innerHTML = '';
    return;
  }

  const linksHtml = links
    .map((entry) => `
      <div class="proof-link-row">
        <span class="muted small">Penjual: ${entry.email}</span>
        <a class="btn secondary small proof-link-btn" href="${entry.url}" target="_blank" rel="noopener">Muat Naik Bukti Bayar</a>
      </div>
    `)
    .join('');
  elements.proofUploadLinks.innerHTML = linksHtml;
  if (elements.proofStatus) {
    elements.proofStatus.textContent = 'Klik pautan di atas untuk muat naik bukti bayaran di Google Drive.';
  }
}

function hasReceiptUploadLinks() {
  return receiptUploadLinks.length > 0;
}

function encodeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
}

function migrateLegacyCart() {
  const legacy = localStorage.getItem(LEGACY_CART_KEY);
  if (!legacy) return;
  localStorage.setItem(CART_KEYS.bpp, legacy);
  localStorage.removeItem(LEGACY_CART_KEY);
}

function loadActiveCartKey() {
  const stored = localStorage.getItem(ACTIVE_CART_KEY);
  if (stored && CART_KEYS[stored]) {
    activeCartKey = stored;
  }
}

function setActiveCartKey(nextKey) {
  const normalized = CART_KEYS[nextKey] ? nextKey : CART_ORDER[0];
  activeCartKey = normalized;
  localStorage.setItem(ACTIVE_CART_KEY, normalized);
  renderCart();
  renderCartTabs();
  renderCartMeta();
}

function getCart(cartKey = activeCartKey) {
  try {
    const storageKey = CART_KEYS[cartKey] || CART_KEYS[CART_ORDER[0]];
    return JSON.parse(localStorage.getItem(storageKey)) || [];
  } catch (err) {
    console.error('Gagal baca troli:', err);
    return [];
  }
}

function saveCart(cart, cartKey = activeCartKey) {
  const storageKey = CART_KEYS[cartKey] || CART_KEYS[CART_ORDER[0]];
  localStorage.setItem(storageKey, JSON.stringify(cart));
  updateCartBadge();
  if (cartKey === activeCartKey) {
    renderCart(cart);
  }
  renderCartTabs();
  renderCartMeta();
}

function getCartTotals() {
  return CART_ORDER.reduce((acc, key) => {
    const cart = getCart(key);
    const qty = cart.reduce((sum, item) => sum + (item.qty || 0), 0);
    const total = cart.reduce((sum, item) => sum + (item.price || 0) * (item.qty || 0), 0);
    acc[key] = { qty, total };
    return acc;
  }, {});
}

function updateCartBadge() {
  if (!elements.cartCount) return;
  const totals = getCartTotals();
  const totalQty = CART_ORDER.reduce((sum, key) => sum + (totals[key]?.qty || 0), 0);
  elements.cartCount.textContent = totalQty;
}

function toggleCart(forceOpen) {
  if (!elements.cartDrawer) return;
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !elements.cartDrawer.classList.contains('open');
  elements.cartDrawer.classList.toggle('open', shouldOpen);
}

function addToCart(item) {
  const cartKey = normalizeCategory(item.category || activeCartKey);
  const cart = getCart(cartKey);
  const existing = cart.find(entry => entry.id === item.id);

  const available = typeof item.stock === 'number' ? item.stock : undefined;

  if (existing) {
    if (typeof available === 'number') {
      existing.stock = available;
      if (existing.qty >= available) {
        alert('Stok tidak mencukupi.');
        return;
      }
    }
    existing.qty += 1;
  } else {
    if (typeof available === 'number' && available <= 0) {
      alert('Stok habis.');
      return;
    }
    cart.push({
      id: item.id,
      name: item.name,
      price: item.price,
      image: item.image,
      qty: 1,
      stock: available,
      sellerEmail: item.sellerEmail,
      sellerPhone: item.sellerPhone,
      sellerQrUrl: item.sellerQrUrl,
      category: cartKey,
    });
  }
  saveCart(cart, cartKey);
  setActiveCartKey(cartKey);
}

function changeQty(id, delta) {
  const cart = getCart(activeCartKey);
  const idx = cart.findIndex(entry => entry.id === id);
  if (idx === -1) return;

  if (delta === 'remove') {
    cart.splice(idx, 1);
  } else {
    const maxStock = cart[idx].stock;
    if (delta === 1 && typeof maxStock === 'number' && cart[idx].qty >= maxStock) {
      alert('Stok tidak mencukupi.');
      return;
    }
    const nextQty = (cart[idx].qty || 0) + delta;
    if (nextQty <= 0) {
      cart.splice(idx, 1);
    } else {
      cart[idx].qty = nextQty;
    }
  }

  saveCart(cart, activeCartKey);
}

function renderCart(cart = getCart(activeCartKey)) {
  if (!elements.cartItems || !elements.cartTotal) return;

  if (!cart.length) {
    elements.cartItems.innerHTML = '<p>Troli kosong.</p>';
    elements.cartTotal.textContent = 'RM 0';
    updateCartBadge();
    return;
  }

  elements.cartItems.innerHTML = '';
  let total = 0;

  cart.forEach(item => {
    total += (item.price || 0) * (item.qty || 0);
    const node = document.createElement('div');
    node.className = 'cart-item';
    const sellerInfo = item.sellerPhone
      ? `Penjual: ${item.sellerEmail || '-'} - Tel: ${item.sellerPhone}`
      : `Penjual: ${item.sellerEmail || '-'}`;
    const categoryLabel = CART_LABELS[item.category] || CART_LABELS[activeCartKey];
    node.innerHTML = `
      <div>
        <div class="name">${item.name}</div>
        <div class="muted">Qty: ${item.qty} - Troli ${categoryLabel}</div>
        <div class="muted small">${sellerInfo}</div>
      </div>
      <div class="cart-actions">
        <div class="price">${formatCurrency(item.price || 0)}</div>
        <div class="qty-controls">
          <button class="btn small" data-action="dec" data-id="${item.id}">-</button>
          <button class="btn small" data-action="inc" data-id="${item.id}">+</button>
          <button class="btn small danger" data-action="remove" data-id="${item.id}">Buang</button>
        </div>
      </div>
    `;
    elements.cartItems.appendChild(node);
  });

  elements.cartItems.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const action = e.currentTarget.getAttribute('data-action');
      const id = e.currentTarget.getAttribute('data-id');
      if (action === 'inc') changeQty(id, 1);
      if (action === 'dec') changeQty(id, -1);
      if (action === 'remove') changeQty(id, 'remove');
    });
  });

  elements.cartTotal.textContent = formatCurrency(total);
  updateCartBadge();
}

function renderCartTabs() {
  if (!elements.cartTabs) return;
  const totals = getCartTotals();
  elements.cartTabs.innerHTML = CART_ORDER.map((key) => {
    const qty = totals[key]?.qty || 0;
    const activeClass = key === activeCartKey ? 'active' : '';
    return `
      <button type="button" class="cart-tab ${activeClass}" data-cart="${key}">
        ${CART_LABELS[key]}
        <span class="cart-tab-badge">${qty}</span>
      </button>
    `;
  }).join('');

  elements.cartTabs.querySelectorAll('[data-cart]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const key = e.currentTarget.getAttribute('data-cart');
      setActiveCartKey(key);
    });
  });
}

function renderCartMeta() {
  if (!elements.cartMeta) return;
  const totals = getCartTotals();
  const info = totals[activeCartKey] || { qty: 0, total: 0 };
  elements.cartMeta.textContent = `Troli aktif: ${CART_LABELS[activeCartKey]} - ${info.qty} item - ${formatCurrency(info.total)}`;
}

function getFilters() {
  const minVal = parseFloat(elements.filterMinPrice?.value);
  const maxVal = parseFloat(elements.filterMaxPrice?.value);
  const minPrice = Number.isFinite(minVal) ? Math.max(0, minVal) : null;
  const maxPrice = Number.isFinite(maxVal) ? Math.max(0, maxVal) : null;
  const inStockOnly = elements.filterInStock ? elements.filterInStock.checked : true;
  const category = activeCategoryFilter === 'all' ? null : activeCategoryFilter;
  return { minPrice, maxPrice, inStockOnly, category };
}

function setCategoryFilter(category) {
  const next = category || 'all';
  activeCategoryFilter = next;
  if (elements.categoryTabs) {
    elements.categoryTabs.querySelectorAll('[data-category]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-category') === next);
    });
  }
  if (next !== 'all') {
    setActiveCartKey(next);
  }
  loadProducts(elements.searchInput?.value || '');
}

async function loadProducts(searchTerm = '') {
  if (!elements.productsGrid) return;
  elements.productsGrid.innerHTML = '<p>Sedang memuatkan produk...</p>';

  try {
    let snap;
    try {
      snap = await db.collection('products').orderBy('created_at', 'desc').get();
    } catch (err) {
      console.warn('Order by created_at gagal, fallback tanpa susunan', err);
      snap = await db.collection('products').get();
    }

    const products = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const searchTermClean = (typeof searchTerm === 'string' ? searchTerm : elements.searchInput?.value || '').trim().toLowerCase();
    const { minPrice, maxPrice, inStockOnly, category } = getFilters();

    const filtered = products.filter(p => {
      const stockVal = Number(p.stock ?? 0);
      const priceVal = Number(p.price || 0);
      const categoryKey = normalizeCategory(p.category || '');
      const nameMatch = searchTermClean ? (p.name || '').toLowerCase().includes(searchTermClean) : true;
      const minMatch = minPrice === null ? true : priceVal >= minPrice;
      const maxMatch = maxPrice === null ? true : priceVal <= maxPrice;
      const stockMatch = inStockOnly ? stockVal > 0 : true;
      const categoryMatch = category ? categoryKey === category : true;
      return nameMatch && minMatch && maxMatch && stockMatch && categoryMatch;
    });

    if (!filtered.length) {
      elements.productsGrid.innerHTML = '<p>Tiada produk tersedia (mungkin stok habis atau penapis terlalu ketat).</p>';
      return;
    }

    elements.productsGrid.innerHTML = '';
    filtered.forEach(p => {
      const imageUrl = p.image_url || 'https://via.placeholder.com/400x300';
      const priceVal = Number(p.price || 0);
      const stockVal = Number(p.stock ?? 0);
      const categoryKey = normalizeCategory(p.category || '');
      const categoryLabel = CART_LABELS[categoryKey] || CART_LABELS[CART_ORDER[0]];
      const sellerPhone = p.seller_phone || '-';
      const sellerEmail = p.seller_email || 'Tidak dinyatakan';
      const card = document.createElement('div');
      const addLabel = stockVal > 0 ? `Tambah ke Troli ${categoryLabel}` : 'Habis Stok';
      card.className = 'card';
      card.innerHTML = `
        <img src="${imageUrl}" alt="${p.name}">
        <div class="card-meta">
          <span class="pill">${categoryLabel}</span>
          <span class="muted small">Penjual: ${sellerEmail}</span>
        </div>
        <h3 class="title">${p.name}</h3>
        <div class="price">${formatCurrency(priceVal)}</div>
        <div class="stock">Stok: ${Number.isFinite(stockVal) ? stockVal : '-'}</div>
        <div class="muted small">Tel penjual: ${sellerPhone}</div>
        <button class="btn small add-to-cart">${addLabel}</button>
      `;

      const addBtn = card.querySelector('.add-to-cart');
      addBtn.disabled = !Number.isFinite(stockVal) ? false : stockVal <= 0;
      addBtn.addEventListener('click', () => {
        addToCart({
          id: p.id,
          name: p.name,
          price: priceVal,
          image: imageUrl,
          stock: Number.isFinite(stockVal) ? stockVal : undefined,
          sellerEmail,
          sellerPhone,
          sellerQrUrl: p.seller_qr_url,
          sellerReceiptUrl: p.seller_receipt_url,
          category: categoryKey,
        });
      });

      elements.productsGrid.appendChild(card);
    });
  } catch (err) {
    console.error('Gagal memuatkan produk', err);
    elements.productsGrid.innerHTML = '<p>Gagal memuatkan produk. Cuba lagi.</p>';
  }
}

function openCheckoutModal() {
  if (elements.checkoutModal) {
    elements.checkoutModal.classList.add('open');
  }
  if (elements.buyerPhone) {
    elements.buyerPhone.focus();
  }
}

function resetCheckoutUI() {
  pendingOrder = null;
  lastOrderId = null;
  receiptUploadLinks = [];
  selectedAddons = new Set();
  if (elements.qrContainer) elements.qrContainer.innerHTML = '';
  if (elements.receiptContainer) elements.receiptContainer.style.display = 'none';
  if (elements.printReceiptBtn) elements.printReceiptBtn.style.display = 'none';
  if (elements.paymentProof) elements.paymentProof.value = '';
  if (elements.proofUploadLinks) elements.proofUploadLinks.innerHTML = '';
  if (elements.proofUploadForm) elements.proofUploadForm.style.display = '';
  if (elements.submitProofBtn) elements.submitProofBtn.style.display = '';
  if (elements.submitProofBtn) elements.submitProofBtn.disabled = true;
  if (elements.proofStatus) elements.proofStatus.textContent = '';
  if (elements.confirmPaymentBtn) {
    elements.confirmPaymentBtn.disabled = false;
    elements.confirmPaymentBtn.textContent = 'Sahkan & Hantar Resit';
  }
}

function closeCheckoutModal() {
  resetCheckoutUI();
  if (elements.checkoutModal) {
    elements.checkoutModal.classList.remove('open');
  }
}

function getSelectedAddons() {
  return ADD_ONS.filter(addon => selectedAddons.has(addon.id));
}

function calculateAddonsTotal() {
  return getSelectedAddons().reduce((sum, addon) => sum + (addon.price || 0), 0);
}

function updatePendingOrderTotals() {
  if (!pendingOrder) return;
  pendingOrder.addons = getSelectedAddons();
  pendingOrder.addonsTotal = calculateAddonsTotal();
  pendingOrder.total = (pendingOrder.itemsTotal || 0) + (pendingOrder.addonsTotal || 0);
}

function updateCheckoutTotalsUI() {
  if (!elements.checkoutSummary || !pendingOrder) return;
  const addonsEl = elements.checkoutSummary.querySelector('#addonsTotal');
  const totalEl = elements.checkoutSummary.querySelector('#checkoutTotal');
  if (addonsEl) addonsEl.textContent = formatCurrency(pendingOrder.addonsTotal || 0);
  if (totalEl) totalEl.textContent = formatCurrency(pendingOrder.total || 0);
}

function bindAddonEvents() {
  if (!elements.checkoutSummary) return;
  elements.checkoutSummary.querySelectorAll('[data-addon-id]').forEach(input => {
    input.addEventListener('change', (e) => {
      const id = e.target.getAttribute('data-addon-id');
      if (e.target.checked) {
        selectedAddons.add(id);
      } else {
        selectedAddons.delete(id);
      }
      updatePendingOrderTotals();
      updateCheckoutTotalsUI();
      generateQrForOrder(pendingOrder);
    });
  });
}

function renderCheckoutSummary(order) {
  if (!elements.checkoutSummary) return;
  if (!order || !order.items.length) {
    elements.checkoutSummary.innerHTML = '<p>Tiada item dalam troli.</p>';
    return;
  }
  updatePendingOrderTotals();
  const itemCount = order.items.reduce((sum, item) => sum + (item.qty || 0), 0);
  const lines = order.items
    .map(item => `<li>${item.name} x${item.qty} - ${formatCurrency((item.price || 0) * (item.qty || 0))}</li>`)
    .join('');
  const addonOptions = ADD_ONS.map(addon => {
    const isChecked = selectedAddons.has(addon.id) ? 'checked' : '';
    return `
      <label class="addon-option">
        <input type="checkbox" data-addon-id="${addon.id}" ${isChecked}>
        <span>${addon.name}</span>
        <strong>${formatCurrency(addon.price)}</strong>
      </label>
    `;
  }).join('');
  elements.checkoutSummary.innerHTML = `
    <div class="summary-row"><span>Kategori troli</span><strong>${CART_LABELS[order.cartKey] || '-'}</strong></div>
    <div class="summary-row"><span>Jumlah item</span><strong>${itemCount}</strong></div>
    <ul>${lines}</ul>
    <div class="addon-group">
      <div class="summary-row"><span>Add-on pilihan</span><strong id="addonsTotal">${formatCurrency(order.addonsTotal || 0)}</strong></div>
      <div class="addon-options">${addonOptions}</div>
    </div>
    <div class="summary-row total-row"><span>Jumlah perlu dibayar</span><strong id="checkoutTotal">${formatCurrency(order.total)}</strong></div>
  `;
  bindAddonEvents();
}

function generateQrForOrder(order) {
  if (!elements.qrContainer || !order) return;
  const sellers = order.sellers || [];
  if (!sellers.length) {
    elements.qrContainer.innerHTML = `
      <div class="qr-box">
        <img src="maybank-qr.png" alt="QR Maybank" class="qr-static">
      </div>
      <p class="muted small" style="text-align:center;">Jumlah perlu dibayar: ${formatCurrency(order.total)}<br>Imbas QR ini di aplikasi Maybank / DuitNow.</p>
    `;
    return;
  }

  const addonsTotal = order.addonsTotal || 0;
  const isSingleSeller = sellers.length === 1;
  const multiNote = sellers.length > 1
    ? 'Jika pesanan melibatkan lebih dari 1 penjual, buat pembayaran berasingan ikut jumlah setiap penjual.'
    : 'Imbas QR penjual di bawah untuk bayar (jumlah termasuk add-on jika ada).';

  const qrCards = sellers.map((seller) => {
    const qrUrl = seller.qrUrl || '';
    const qrImageUrl = qrUrl ? normalizeDriveImageUrl(qrUrl) : 'maybank-qr.png';
    const qrLink = qrUrl
      ? `<a class="btn secondary small" href="${qrUrl}" target="_blank" rel="noopener">Buka QR</a>`
      : '';
    const receiptLink = seller.receiptUrl
      ? `<a class="btn secondary small" href="${seller.receiptUrl}" target="_blank" rel="noopener">Muat Naik Resit</a>`
      : '';
    const actions = qrLink || receiptLink
      ? `<div class="qr-actions">${qrLink}${receiptLink}</div>`
      : '';
    const sellerTotal = isSingleSeller ? (seller.total || 0) + addonsTotal : (seller.total || 0);
    const note = qrUrl
      ? 'QR penjual telah disetkan.'
      : 'QR penjual belum diisi, guna QR ini sebagai sementara.';
    return `
      <div class="seller-qr-card">
        <div class="seller-qr-head">
          <div>
            <strong>${seller.email || 'Penjual'}</strong>
            <span class="muted small">Jumlah: ${formatCurrency(sellerTotal)}</span>
          </div>
          <span class="pill">${CART_LABELS[order.cartKey] || '-'}</span>
        </div>
        <div class="qr-box">
          <img src="${qrImageUrl}" alt="QR penjual" class="qr-static">
        </div>
        ${actions}
        <p class="muted small">${note}</p>
      </div>
    `;
  }).join('');

  elements.qrContainer.innerHTML = `
    <div class="qr-grid">${qrCards}</div>
    <p class="muted small" style="text-align:center;">${multiNote}</p>
  `;
}

async function startCheckoutFlow() {
  const cart = getCart(activeCartKey);
  if (!cart.length) {
    alert(`Troli ${CART_LABELS[activeCartKey]} kosong. Tambah produk dahulu.`);
    return;
  }
  const user = getCurrentUser();
  if (!user || user.role !== 'buyer') {
    alert('Sila log masuk sebagai pembeli sebelum checkout.');
    return;
  }

  resetCheckoutUI();

  if (elements.checkoutBtn) {
    elements.checkoutBtn.disabled = true;
    elements.checkoutBtn.textContent = 'Memeriksa stok...';
  }

  try {
    const freshItems = [];
    for (const item of cart) {
      const ref = db.collection('products').doc(item.id);
      const snap = await ref.get();
      if (!snap.exists) {
        throw new Error(`Produk "${item.name}" tiada.`);
      }
      const data = snap.data();
      const currentStock = Number(data.stock || 0);
      if (currentStock < item.qty) {
        throw new Error(`Stok ${data.name || item.name} tidak mencukupi. Tinggal ${currentStock}.`);
      }
      const price = Number(data.price || item.price || 0);
      const sellerEmail = data.seller_email || item.sellerEmail || 'unknown';
      const sellerPhone = data.seller_phone || item.sellerPhone || '';
      const sellerQrUrl = data.seller_qr_url || item.sellerQrUrl || '';
      const sellerReceiptUrl = data.seller_receipt_url || item.sellerReceiptUrl || '';
      const categoryKey = normalizeCategory(data.category || item.category || activeCartKey);
      freshItems.push({
        ...item,
        name: data.name || item.name,
        price,
        stock: currentStock,
        sellerEmail,
        sellerPhone,
        sellerQrUrl,
        sellerReceiptUrl,
        category: categoryKey,
        image: data.image_url || item.image,
      });
    }

    const itemsTotal = freshItems.reduce((sum, itm) => sum + (itm.price || 0) * (itm.qty || 0), 0);
    const sellerMap = freshItems.reduce((map, itm) => {
      const key = itm.sellerEmail || 'unknown';
      if (!map[key]) {
        map[key] = {
          email: itm.sellerEmail || 'unknown',
          phone: itm.sellerPhone || '-',
          qrUrl: itm.sellerQrUrl || '',
          receiptUrl: itm.sellerReceiptUrl || '',
          total: 0,
        };
      } else if (!map[key].receiptUrl && itm.sellerReceiptUrl) {
        map[key].receiptUrl = itm.sellerReceiptUrl;
      }
      map[key].total += (itm.price || 0) * (itm.qty || 0);
      return map;
    }, {});
    const sellers = Object.values(sellerMap);
    pendingOrder = {
      items: freshItems,
      itemsTotal,
      total: itemsTotal,
      buyerEmail: user.email,
      cartKey: activeCartKey,
      sellers,
    };

    renderCheckoutSummary(pendingOrder);
    generateQrForOrder(pendingOrder);
    renderProofUploadLinks(pendingOrder);
    toggleCart(false);
    openCheckoutModal();
  } catch (err) {
    console.error('Checkout gagal', err);
    alert(err.message || 'Checkout gagal. Cuba lagi.');
  } finally {
    if (elements.checkoutBtn) {
      elements.checkoutBtn.disabled = false;
      elements.checkoutBtn.textContent = 'Checkout';
    }
  }
}

function renderReceipt(receiptData) {
  if (!elements.receiptContainer) return;
  const itemsHtml = receiptData.items
    .map(item => {
      const lineTotal = formatCurrency((item.price || 0) * (item.qty || 0));
      return `
        <div class="receipt-item-row">
          <div>
            <div class="item-name">${item.name}</div>
            <div class="muted small">Qty ${item.qty} @ ${formatCurrency(item.price || 0)}</div>
          </div>
          <div class="item-amount">${lineTotal}</div>
        </div>
      `;
    })
    .join('');
  const addonsHtml = (receiptData.addons || [])
    .map(addon => `
      <div class="receipt-item-row">
        <div>
          <div class="item-name">${addon.name}</div>
          <div class="muted small">Add-on</div>
        </div>
        <div class="item-amount">${formatCurrency(addon.price || 0)}</div>
      </div>
    `)
    .join('');
  const addonsBlock = addonsHtml
    ? `
      <div class="receipt-items">
        <div class="receipt-items-header">
          <h4>Add-on</h4>
          <span class="muted">Pilihan anda</span>
        </div>
        ${addonsHtml}
      </div>
    `
    : '';
  const sellerContactsHtml = (receiptData.sellerContacts || [])
    .map(contact => `
      <div class="contact-row">
        <div>
          <div class="item-name">${contact.email}</div>
          <div class="muted small">Telefon: ${contact.phone || '-'}</div>
        </div>
      </div>
    `)
    .join('');
  const sellerContactsBlock = sellerContactsHtml
    ? `
      <div class="receipt-contacts">
        <h4>Hubungi Penjual</h4>
        ${sellerContactsHtml}
      </div>
    `
    : '';
  const warning = receiptData.saveWarning
    ? `<p class="muted text-danger">Amaran: ${receiptData.saveWarning}</p>`
    : '';
  elements.receiptContainer.innerHTML = `
    <div class="receipt-header">
      <div class="receipt-brand">
        <div class="badge-text">Resit Pembayaran</div>
        <h3>KVPM Mall</h3>
      </div>
      <div class="receipt-ref">
        <span>No. Resit</span>
        <strong>${receiptData.receiptNumber || receiptData.id}</strong>
      </div>
    </div>
    <div class="receipt-meta">
      <div>
        <span>Emel Pembeli</span>
        <strong>${receiptData.buyerEmail}</strong>
      </div>
      <div>
        <span>No. Telefon</span>
        <strong>${receiptData.buyerPhone}</strong>
      </div>
      <div>
        <span>Tarikh</span>
        <strong>${receiptData.createdAt ? receiptData.createdAt.toLocaleString() : new Date().toLocaleString()}</strong>
      </div>
    </div>
    <div class="receipt-items">
      <div class="receipt-items-header">
        <h4>Butiran Pesanan</h4>
        <span class="muted">Bayaran diterima</span>
      </div>
      ${itemsHtml}
    </div>
    ${addonsBlock}
    <div class="receipt-total">
      <span>Jumlah Dibayar</span>
      <strong>${formatCurrency(receiptData.total)}</strong>
    </div>
    ${sellerContactsBlock}
    ${warning}
    <p class="muted receipt-footer-note">Terima kasih kerana membeli di KVPM Mall. Simpan resit ini sebagai bukti pembayaran.</p>
  `;
  elements.receiptContainer.style.display = 'block';
  if (elements.printReceiptBtn) {
    elements.printReceiptBtn.style.display = 'inline-flex';
  }
}

async function confirmPayment() {
  if (!pendingOrder || !pendingOrder.items.length) {
    alert('Tiada pesanan untuk diproses.');
    return;
  }
  const user = getCurrentUser();
  if (!user || user.role !== 'buyer') {
    alert('Sesi tamat. Sila log masuk semula.');
    return;
  }
  const phone = (elements.buyerPhone?.value || '').trim();
  if (!phone) {
    alert('Masukkan nombor telefon sebelum membuat bayaran.');
    return;
  }

  updatePendingOrderTotals();

  if (elements.confirmPaymentBtn) {
    elements.confirmPaymentBtn.disabled = true;
    elements.confirmPaymentBtn.textContent = 'Memproses & menjana resit...';
  }

  try {
    const orderItems = [];
    const sellerPhones = {};
    const sellerQrUrls = {};
    const sellerReceiptUrls = {};
    await db.runTransaction(async (tx) => {
      const stockUpdates = [];
      for (const item of pendingOrder.items) {
        const ref = db.collection('products').doc(item.id);
        const snap = await tx.get(ref);
        if (!snap.exists) {
          throw new Error(`Produk "${item.name}" tiada.`);
        }
        const data = snap.data();
        const currentStock = Number(data.stock || 0);
        if (currentStock < item.qty) {
          throw new Error(`Stok ${data.name || item.name} tidak mencukupi. Tinggal ${currentStock}.`);
        }
        const price = Number(data.price || item.price || 0);
        const sellerEmail = data.seller_email || item.sellerEmail || 'unknown';
        const sellerKey = encodeKey(sellerEmail);
        const sellerPhone = data.seller_phone || item.sellerPhone || '';
        const sellerQrUrl = data.seller_qr_url || item.sellerQrUrl || '';
        const sellerReceiptUrl = data.seller_receipt_url || item.sellerReceiptUrl || '';
        const categoryKey = normalizeCategory(data.category || item.category || pendingOrder.cartKey);
        orderItems.push({
          productId: item.id,
          name: data.name || item.name,
          qty: item.qty,
          price,
          sellerEmail,
          sellerPhone,
          sellerKey,
          sellerReceiptUrl,
          category: categoryKey,
        });
        sellerPhones[sellerKey] = sellerPhone || '';
        sellerQrUrls[sellerKey] = sellerQrUrl || '';
        sellerReceiptUrls[sellerKey] = sellerReceiptUrl || '';
        stockUpdates.push({ ref, stock: currentStock - item.qty });
      }
      // Firestore requires all reads to finish before any writes in a transaction.
      for (const update of stockUpdates) {
        tx.update(update.ref, { stock: update.stock });
      }
    });

    const itemsTotal = orderItems.reduce((sum, itm) => sum + (itm.price || 0) * (itm.qty || 0), 0);
    const addons = pendingOrder.addons || [];
    const addonsTotal = pendingOrder.addonsTotal || 0;
    const paidTotal = itemsTotal + addonsTotal;
    const sellerTotals = orderItems.reduce((map, itm) => {
      const key = itm.sellerEmail || 'unknown';
      map[key] = (map[key] || 0) + (itm.price || 0) * (itm.qty || 0);
      return map;
    }, {});
    const sellerEmails = Object.keys(sellerTotals).filter(Boolean);
    const sellerStatuses = sellerEmails.reduce((map, email) => {
      map[encodeKey(email)] = { status: 'pending', reviewed_at: null };
      return map;
    }, {});
    const receiptNumber = `ORD-${Date.now()}`;
    const sellerContacts = sellerEmails.map(email => ({
      email,
      phone: sellerPhones[encodeKey(email)] || '-',
    }));
    const receiptData = {
      receiptNumber,
      buyerEmail: user.email,
      buyerPhone: phone,
      total: paidTotal,
      addons,
      addonsTotal,
      items: orderItems,
      sellerContacts,
      createdAt: new Date(),
    };

    try {
      const orderDoc = await db.collection('orders').add({
        buyerEmail: user.email,
        buyerPhone: phone,
        items: orderItems,
        addons,
        addons_total: addonsTotal,
        total: paidTotal,
        seller_totals: sellerTotals,
        seller_emails: sellerEmails,
        seller_phones: sellerPhones,
        seller_qr_urls: sellerQrUrls,
        seller_receipt_urls: sellerReceiptUrls,
        seller_statuses: sellerStatuses,
        cart_category: pendingOrder.cartKey,
        payment_status: 'awaiting_proof',
        payment_proof_url: null,
        receipt_number: receiptNumber,
        created_at: firebase.firestore.FieldValue.serverTimestamp(),
      });
      receiptData.id = orderDoc.id;
      lastOrderId = orderDoc.id;
    } catch (saveErr) {
      console.error('Gagal simpan rekod pesanan, resit masih dijana', saveErr);
      receiptData.saveWarning = 'Rekod pesanan tidak sempat disimpan. Simpan resit ini sebagai bukti bayaran.';
    }

    renderReceipt(receiptData);

    if (elements.proofStatus) {
      if (!receiptData.id) {
        elements.proofStatus.textContent = 'Resit dijana tanpa rekod pesanan. Bukti bayaran tidak boleh dihantar.';
      } else if (hasReceiptUploadLinks()) {
        elements.proofStatus.textContent = 'Resit dijana. Sila muat naik bukti bayaran melalui pautan di atas.';
      } else {
        elements.proofStatus.textContent = 'Resit dijana. Sila muat naik bukti bayaran.';
      }
    }
    if (elements.submitProofBtn) {
      elements.submitProofBtn.disabled = !receiptData.id || !(elements.paymentProof?.files?.length);
    }

    saveCart([], pendingOrder.cartKey);
    pendingOrder = null;
    loadProducts();
  } catch (err) {
    console.error('Checkout gagal', err);
    alert(err.message || 'Checkout gagal. Cuba lagi.');
  } finally {
    if (elements.confirmPaymentBtn) {
      elements.confirmPaymentBtn.disabled = false;
      elements.confirmPaymentBtn.textContent = 'Sahkan & Hantar Resit';
    }
  }
}

function updateProofButtonState() {
  if (!elements.submitProofBtn) return;
  if (hasReceiptUploadLinks()) {
    elements.submitProofBtn.disabled = true;
    return;
  }
  const hasFile = Boolean(elements.paymentProof?.files?.length);
  elements.submitProofBtn.disabled = !lastOrderId || !hasFile;
}

async function submitPaymentProof() {
  if (!lastOrderId) {
    alert('Rekod pesanan tidak dijumpai untuk bukti bayaran.');
    return;
  }
  if (hasReceiptUploadLinks()) {
    alert('Sila gunakan pautan Google Drive untuk muat naik bukti bayaran.');
    return;
  }
  const file = elements.paymentProof?.files?.[0];
  if (!file) {
    alert('Sila pilih gambar bukti bayaran.');
    return;
  }
  const user = getCurrentUser();
  if (!user || user.role !== 'buyer') {
    alert('Sila log masuk sebagai pembeli untuk hantar bukti bayaran.');
    return;
  }
  if (location.protocol === 'file:') {
    alert('Sila buka melalui http:// (contoh Live Server) untuk muat naik bukti bayaran.');
    if (elements.proofStatus) {
      elements.proofStatus.textContent = 'Muat naik gagal: buka melalui server (http://).';
    }
    return;
  }

  if (elements.submitProofBtn) {
    elements.submitProofBtn.disabled = true;
    elements.submitProofBtn.textContent = 'Memuat naik bukti...';
  }
  if (elements.proofStatus) {
    elements.proofStatus.textContent = 'Sedang memuat naik bukti bayaran...';
  }

  try {
    const ref = storage.ref(`payment-proofs/${lastOrderId}_${Date.now()}_${file.name}`);
    const uploadTask = ref.put(file, { contentType: file.type || 'image/jpeg' });
    const uploadPromise = new Promise((resolve, reject) => {
      const timeoutMs = 60000;
      const timeoutId = setTimeout(() => {
        if (typeof uploadTask.cancel === 'function') {
          uploadTask.cancel();
        }
        reject(new Error('Muat naik terlalu lama. Sila cuba lagi.'));
      }, timeoutMs);
      uploadTask.on(
        'state_changed',
        (snapshot) => {
          if (!elements.proofStatus) return;
          const total = snapshot.totalBytes || 0;
          const sent = snapshot.bytesTransferred || 0;
          if (total > 0) {
            const pct = Math.round((sent / total) * 100);
            elements.proofStatus.textContent = `Sedang memuat naik bukti bayaran... ${pct}%`;
          }
        },
        (error) => {
          clearTimeout(timeoutId);
          reject(error);
        },
        () => {
          clearTimeout(timeoutId);
          resolve();
        }
      );
    });
    await uploadPromise;
    const url = await uploadTask.snapshot.ref.getDownloadURL();

    await db.collection('orders').doc(lastOrderId).update({
      payment_proof_url: url,
      payment_status: 'pending_review',
      payment_submitted_at: firebase.firestore.FieldValue.serverTimestamp(),
    });

    if (elements.proofStatus) {
      elements.proofStatus.textContent = 'Bukti bayaran dihantar. Menunggu semakan penjual.';
    }
    if (elements.submitProofBtn) {
      elements.submitProofBtn.textContent = 'Bukti Dihantar';
      elements.submitProofBtn.disabled = true;
    }
  } catch (err) {
    console.error('Gagal muat naik bukti bayaran', err);
    const friendlyMessage = err && err.message === 'Muat naik terlalu lama. Sila cuba lagi.'
      ? err.message
      : 'Gagal hantar bukti bayaran. Cuba lagi.';
    if (elements.proofStatus) {
      elements.proofStatus.textContent = friendlyMessage;
    }
    if (elements.submitProofBtn) {
      elements.submitProofBtn.textContent = 'Submit Bukti Bayar';
      elements.submitProofBtn.disabled = false;
    }
  }
}

function bindEvents() {
  if (elements.openCartBtn && elements.cartDrawer) {
    elements.openCartBtn.addEventListener('click', () => toggleCart());
  }

  if (elements.closeCartBtn) {
    elements.closeCartBtn.addEventListener('click', () => toggleCart(false));
  }

  if (elements.checkoutBtn) {
    elements.checkoutBtn.addEventListener('click', startCheckoutFlow);
  }

  if (elements.confirmPaymentBtn) {
    elements.confirmPaymentBtn.addEventListener('click', confirmPayment);
  }

  if (elements.closeCheckoutBtn) {
    elements.closeCheckoutBtn.addEventListener('click', closeCheckoutModal);
  }

  if (elements.paymentProof) {
    elements.paymentProof.addEventListener('change', updateProofButtonState);
  }

  if (elements.submitProofBtn) {
    elements.submitProofBtn.addEventListener('click', submitPaymentProof);
  }

  if (elements.searchInput) {
    elements.searchInput.addEventListener('input', (e) => {
      loadProducts(e.target.value);
    });
  }

  if (elements.categoryTabs) {
    elements.categoryTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-category]');
      if (!btn) return;
      setCategoryFilter(btn.getAttribute('data-category'));
    });
  }

  if (elements.filterMinPrice) {
    elements.filterMinPrice.addEventListener('input', () => loadProducts(elements.searchInput?.value || ''));
  }
  if (elements.filterMaxPrice) {
    elements.filterMaxPrice.addEventListener('input', () => loadProducts(elements.searchInput?.value || ''));
  }
  if (elements.filterInStock) {
    elements.filterInStock.addEventListener('change', () => loadProducts(elements.searchInput?.value || ''));
  }

  if (elements.printReceiptBtn) {
    elements.printReceiptBtn.addEventListener('click', () => window.print());
  }

  if (elements.buyerOpenAuth && elements.buyerAuthPanel) {
    elements.buyerOpenAuth.addEventListener('click', () => {
      elements.buyerAuthPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  if (elements.buyerTabLogin) {
    elements.buyerTabLogin.addEventListener('click', () => setBuyerMode('login'));
  }
  if (elements.buyerTabRegister) {
    elements.buyerTabRegister.addEventListener('click', () => setBuyerMode('register'));
  }

  if (elements.buyerSubmitBtn) {
    elements.buyerSubmitBtn.addEventListener('click', () => {
      seedAccounts();
      const email = (elements.buyerEmail?.value || '').trim().toLowerCase();
      const password = elements.buyerPassword?.value || '';
      if (!email || !password) {
        alert('Isi emel dan kata laluan.');
        return;
      }
      const accounts = getAccounts();
      if (buyerAuthMode === 'register') {
        const existingSameRole = accounts.find(acc => acc.email === email && acc.role === 'buyer');
        if (existingSameRole) {
          alert('Emel sudah wujud untuk peranan Pembeli. Sila log masuk.');
          setBuyerMode('login');
          return;
        }
        accounts.push({ email, password, role: 'buyer' });
        saveAccounts(accounts);
        alert('Pendaftaran berjaya. Anda kini log masuk.');
        setCurrentUser({ email, role: 'buyer' });
      } else {
        const account = accounts.find(acc => acc.email === email && acc.role === 'buyer');
        if (!account || account.password !== password) {
          alert('Emel/kata laluan tidak sah atau bukan pembeli.');
          return;
        }
        setCurrentUser({ email, role: 'buyer' });
        alert('Log masuk berjaya.');
      }
    });
  }

  if (elements.buyerLogoutBtn) {
    elements.buyerLogoutBtn.addEventListener('click', () => {
      clearSession();
      alert('Anda telah log keluar.');
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  setFooterYear();
  bindEvents();
  seedAccounts();
  setBuyerMode('login');
  renderAuthState();
  migrateLegacyCart();
  loadActiveCartKey();
  renderCart();
  renderCartTabs();
  renderCartMeta();
  updateCartBadge();
  if (elements.filterInStock) {
    elements.filterInStock.checked = true;
  }
  setCategoryFilter('all');
});

