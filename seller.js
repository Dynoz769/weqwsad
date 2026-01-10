function setFooterYear() {
  const year = document.getElementById('year');
  if (year) {
    year.textContent = new Date().getFullYear();
  }
}

const AUTH_KEY = 'kvpm_session';
const ACCOUNTS_KEY = 'kvpm_accounts';
let sellerAuthMode = 'login';
let sellerProfile = null;

const sellerEls = {
  authStatus: document.getElementById('sellerAuthStatus'),
  logoutBtn: document.getElementById('sellerLogoutBtn'),
  loginBtn: document.getElementById('sellerLoginBtn'),
  registerBtn: document.getElementById('sellerRegisterBtn'),
  emailInput: document.getElementById('sellerEmail'),
  passwordInput: document.getElementById('sellerPassword'),
  tabLogin: document.getElementById('sellerTabLogin'),
  tabRegister: document.getElementById('sellerTabRegister'),
  submitBtn: document.getElementById('sellerSubmitBtn'),
  openAuthBtn: document.getElementById('sellerOpenAuth'),
  authPanel: document.getElementById('sellerAuthPanel'),
  productsGrid: document.getElementById('sellerProducts'),
  refreshSalesBtn: document.getElementById('refreshSalesBtn'),
  refreshPaymentsBtn: document.getElementById('refreshPaymentsBtn'),
  printChartBtn: document.getElementById('printChartBtn'),
  salesSummary: document.getElementById('salesSummary'),
  salesChart: document.getElementById('salesChart'),
  salesBreakdown: document.getElementById('salesBreakdown'),
  recentOrders: document.getElementById('recentOrders'),
  paymentReviewList: document.getElementById('paymentReviewList'),
  sellerPhone: document.getElementById('sellerPhone'),
  sellerQrUrl: document.getElementById('sellerQrUrl'),
  sellerQrFile: document.getElementById('sellerQrFile'),
  sellerReceiptUrl: document.getElementById('sellerReceiptUrl'),
  saveProfileBtn: document.getElementById('saveProfileBtn'),
  profileStatus: document.getElementById('profileStatus'),
  statTotalSales: document.getElementById('statTotalSales'),
  statTotalOrders: document.getElementById('statTotalOrders'),
  statAvgOrder: document.getElementById('statAvgOrder'),
  statPending: document.getElementById('statPending'),
  statApproved: document.getElementById('statApproved'),
  statRejected: document.getElementById('statRejected'),
  statsNote: document.getElementById('statsNote'),
};

function formatCurrency(value) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}

function encodeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
}

function normalizeCategory(category) {
  const value = String(category || '').trim().toLowerCase();
  if (value.includes('bpr')) return 'bpr';
  if (value.includes('bpm')) return 'bpm';
  if (value.includes('bpp')) return 'bpp';
  return 'bpp';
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
  loadProducts();
  loadSellerProfile();
  loadSellerDashboard();
}

function clearSession() {
  localStorage.removeItem(AUTH_KEY);
  renderAuthState();
  loadProducts();
  loadSellerProfile();
  loadSellerDashboard();
}

function setSellerMode(mode) {
  sellerAuthMode = mode;
  if (sellerEls.tabLogin) sellerEls.tabLogin.classList.toggle('active', mode === 'login');
  if (sellerEls.tabRegister) sellerEls.tabRegister.classList.toggle('active', mode === 'register');
  if (sellerEls.submitBtn) {
    sellerEls.submitBtn.textContent = mode === 'login' ? 'Log Masuk' : 'Daftar & Log Masuk';
  }
}

function renderAuthState() {
  const user = getCurrentUser();
  const { authStatus, logoutBtn, submitBtn, emailInput } = sellerEls;
  if (user) {
    if (authStatus) {
      authStatus.textContent = `Status: Log masuk sebagai ${user.email} (${user.role})`;
    }
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    if (submitBtn) submitBtn.disabled = true;
    if (emailInput) emailInput.value = user.email;
    if (sellerEls.passwordInput) sellerEls.passwordInput.value = '';
  } else {
    if (authStatus) authStatus.textContent = 'Status: belum log masuk';
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function loadSellerProfile() {
  const user = getCurrentUser();
  if (!user || user.role !== 'seller') {
    sellerProfile = null;
    if (sellerEls.sellerPhone) sellerEls.sellerPhone.value = '';
    if (sellerEls.sellerQrUrl) sellerEls.sellerQrUrl.value = '';
    if (sellerEls.sellerReceiptUrl) sellerEls.sellerReceiptUrl.value = '';
    if (sellerEls.profileStatus) sellerEls.profileStatus.textContent = 'Log masuk untuk kemaskini profil.';
    return;
  }

  try {
    const docId = encodeKey(user.email);
    const doc = await db.collection('sellers').doc(docId).get();
    if (doc.exists) {
      sellerProfile = doc.data();
    } else {
      sellerProfile = {
        email: user.email,
        phone: '',
        qr_url: '',
        receipt_upload_url: '',
      };
    }

    if (sellerEls.sellerPhone) sellerEls.sellerPhone.value = sellerProfile.phone || '';
    if (sellerEls.sellerQrUrl) sellerEls.sellerQrUrl.value = sellerProfile.qr_url || '';
    if (sellerEls.sellerReceiptUrl) {
      sellerEls.sellerReceiptUrl.value = sellerProfile.receipt_upload_url || '';
    }
    if (sellerEls.profileStatus) {
      sellerEls.profileStatus.textContent = sellerProfile.phone
        ? 'Profil dimuatkan.'
        : 'Sila lengkapkan profil anda.';
    }
  } catch (err) {
    console.error('Gagal memuatkan profil penjual', err);
    if (sellerEls.profileStatus) {
      sellerEls.profileStatus.textContent = 'Ralat memuatkan profil.';
    }
  }
}

async function updateSellerProductsProfile(email, phone, qrUrl, receiptUrl) {
  if (!email) return;
  try {
    const snapshot = await db.collection('products')
      .where('seller_email', '==', email)
      .get();
    if (snapshot.empty) return;
    const batch = db.batch();
    snapshot.forEach(doc => {
      batch.update(doc.ref, {
        seller_phone: phone,
        seller_qr_url: qrUrl || '',
        seller_receipt_url: receiptUrl || '',
      });
    });
    await batch.commit();
  } catch (err) {
    console.error('Gagal kemaskini profil pada produk', err);
  }
}

async function saveSellerProfile() {
  const user = getCurrentUser();
  if (!user || user.role !== 'seller') {
    alert('Sila log masuk sebagai penjual untuk kemaskini profil.');
    return;
  }
  const phone = (sellerEls.sellerPhone?.value || '').trim();
  const qrUrlInput = (sellerEls.sellerQrUrl?.value || '').trim();
  const receiptUrlInput = (sellerEls.sellerReceiptUrl?.value || '').trim();
  const qrFile = sellerEls.sellerQrFile?.files?.[0];

  if (!phone) {
    alert('Masukkan nombor telefon penjual.');
    return;
  }

  if (sellerEls.profileStatus) {
    sellerEls.profileStatus.textContent = 'Menyimpan profil...';
  }

  try {
    let qrUrl = qrUrlInput || sellerProfile?.qr_url || '';
    if (qrFile) {
      const ref = storage.ref(`seller-qr/${Date.now()}_${qrFile.name}`);
      await ref.put(qrFile, { contentType: qrFile.type || 'image/jpeg' });
      qrUrl = await ref.getDownloadURL();
      if (sellerEls.sellerQrUrl) sellerEls.sellerQrUrl.value = qrUrl;
    }

    const profileData = {
      email: user.email,
      phone,
      qr_url: qrUrl || '',
      receipt_upload_url: receiptUrlInput || '',
      updated_at: firebase.firestore.FieldValue.serverTimestamp(),
    };
    const docId = encodeKey(user.email);
    await db.collection('sellers').doc(docId).set(profileData, { merge: true });
    sellerProfile = { ...sellerProfile, ...profileData };

    if (sellerEls.profileStatus) {
      sellerEls.profileStatus.textContent = 'Profil berjaya disimpan.';
    }
    await updateSellerProductsProfile(user.email, phone, qrUrl, receiptUrlInput);
    loadProducts();
  } catch (err) {
    console.error('Gagal simpan profil penjual', err);
    if (sellerEls.profileStatus) {
      sellerEls.profileStatus.textContent = 'Gagal simpan profil.';
    }
  }
}

async function addProduct() {
  const nameInput = document.getElementById('p_name');
  const priceInput = document.getElementById('p_price');
  const stockInput = document.getElementById('p_stock');
  const categoryInput = document.getElementById('p_category');
  const qrUrlInput = document.getElementById('p_qr_url');
  const qrFileInput = document.getElementById('p_qr_file');
  const fileInput = document.getElementById('p_image');

  const name = nameInput.value.trim();
  const price = Number(priceInput.value);
  const stock = Number(stockInput.value);
  const file = fileInput.files[0];
  const categoryKey = normalizeCategory(categoryInput?.value || 'bpp');
  const qrUrlValue = (qrUrlInput?.value || '').trim();
  const qrFile = qrFileInput?.files?.[0];

  if (!name || !Number.isFinite(price) || price <= 0 || !Number.isFinite(stock) || stock < 0) {
    alert('Isi nama produk, harga (>0), dan stok (>=0).');
    return;
  }

  const user = getCurrentUser();
  if (!user || user.role !== 'seller') {
    alert('Sila log masuk sebagai penjual untuk tambah produk.');
    return;
  }

  const sellerPhone = sellerProfile?.phone || '';
  if (!sellerPhone) {
    alert('Sila lengkapkan nombor telefon di Profil Penjual terlebih dahulu.');
    return;
  }

  let imageUrl = 'https://via.placeholder.com/400x300';
  let sellerQrUrl = qrUrlValue || (sellerProfile?.qr_url || '');
  const sellerReceiptUrl = sellerProfile?.receipt_upload_url || '';

  try {
    if (file) {
      // Simpan dengan nama unik dan pastikan ada contentType
      const ref = storage.ref('products/' + Date.now() + '_' + file.name);
      await ref.put(file, { contentType: file.type || 'image/jpeg' });
      imageUrl = await ref.getDownloadURL();
    }
    if (qrFile) {
      const qrRef = storage.ref('seller-qr/' + Date.now() + '_' + qrFile.name);
      await qrRef.put(qrFile, { contentType: qrFile.type || 'image/jpeg' });
      sellerQrUrl = await qrRef.getDownloadURL();
    }

    await db.collection('products').add({
      name,
      price,
      stock,
      category: categoryKey,
      image_url: imageUrl,
      seller_email: user.email,
      seller_phone: sellerPhone,
      seller_qr_url: sellerQrUrl || '',
      seller_receipt_url: sellerReceiptUrl,
      created_at: firebase.firestore.FieldValue.serverTimestamp(),
    });

    alert('Produk berjaya ditambah!');
    nameInput.value = '';
    priceInput.value = '';
    stockInput.value = '';
    if (categoryInput) categoryInput.value = 'bpp';
    if (qrUrlInput) qrUrlInput.value = '';
    if (qrFileInput) qrFileInput.value = '';
    fileInput.value = '';
    loadProducts();
  } catch (err) {
    console.error('Gagal tambah produk', err);
    alert(err.message || 'Tambah produk gagal. Cuba lagi.');
  }
}

async function saveProductEdit(card) {
  const id = card.getAttribute('data-id');
  const nameInput = card.querySelector('[data-field="name"]');
  const priceInput = card.querySelector('[data-field="price"]');
  const stockInput = card.querySelector('[data-field="stock"]');
  const categoryInput = card.querySelector('[data-field="category"]');
  const name = nameInput.value.trim();
  const price = Number(priceInput.value);
  const stock = Number(stockInput.value);
  const categoryKey = normalizeCategory(categoryInput?.value || 'bpp');
  const user = getCurrentUser();

  if (!user || user.role !== 'seller') {
    alert('Sesi tamat. Sila log masuk semula.');
    return;
  }
  if (!name || !Number.isFinite(price) || price <= 0 || !Number.isFinite(stock) || stock < 0) {
    alert('Pastikan nama tidak kosong, harga > 0 dan stok >= 0.');
    return;
  }

  try {
    const updates = {
      name,
      price,
      stock,
      category: categoryKey,
      seller_email: user.email,
    };
    if (sellerProfile?.phone) {
      updates.seller_phone = sellerProfile.phone;
    }
    if (sellerProfile?.qr_url !== undefined) {
      updates.seller_qr_url = sellerProfile.qr_url || '';
    }
    if (sellerProfile?.receipt_upload_url !== undefined) {
      updates.seller_receipt_url = sellerProfile.receipt_upload_url || '';
    }
    await db.collection('products').doc(id).update(updates);
    alert('Produk dikemaskini & stok ditetapkan semula.');
    loadProducts();
  } catch (err) {
    console.error('Gagal kemaskini produk', err);
    alert(err.message || 'Kemaskini gagal. Cuba lagi.');
  }
}

async function loadProducts() {
  const grid = sellerEls.productsGrid;
  if (!grid) return;
  const user = getCurrentUser();
  if (!user || user.role !== 'seller') {
    grid.innerHTML = '<p>Log masuk sebagai penjual untuk lihat dan kemaskini produk.</p>';
    return;
  }

  grid.innerHTML = '<p>Sedang memuatkan...</p>';

  try {
    let snapshot;
    try {
      snapshot = await db.collection('products')
        .where('seller_email', '==', user.email)
        .orderBy('created_at', 'desc')
        .get();
    } catch (err) {
      console.warn('Order by created_at gagal, fallback tanpa susunan', err);
      snapshot = await db.collection('products')
        .where('seller_email', '==', user.email)
        .get();
    }

    const products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (!products.length) {
      grid.innerHTML = '<p>Tiada produk lagi. Tambah produk pertama anda!</p>';
      return;
    }

    grid.innerHTML = '';
    products.forEach(p => {
      const card = document.createElement('div');
      const priceVal = Number(p.price || 0);
      const stockVal = Number(p.stock ?? 0);
      const categoryKey = normalizeCategory(p.category || 'bpp');
      const categoryOptions = ['bpp', 'bpr', 'bpm']
        .map(key => `<option value="${key}" ${categoryKey === key ? 'selected' : ''}>${key.toUpperCase()}</option>`)
        .join('');
      card.className = 'card seller-card';
      card.setAttribute('data-id', p.id);
      card.innerHTML = `
        <img src="${p.image_url || 'https://via.placeholder.com/400x300'}" alt="${p.name}">
        <div class="pill">Kategori: ${categoryKey.toUpperCase()}</div>
        <h3 class="title">${p.name}</h3>
        <div class="muted">Pemilik: ${p.seller_email || user.email}</div>
        <div class="muted small">Telefon: ${p.seller_phone || '-'}</div>
        <div class="price">${formatCurrency(priceVal)}</div>
        <div class="stock">Stok semasa: ${stockVal}</div>
        <div class="form-row">
          <label>Nama Produk</label>
          <input data-field="name" value="${p.name || ''}">
        </div>
        <div class="form-row">
          <label>Harga (RM)</label>
          <input data-field="price" type="number" min="0" step="0.01" value="${priceVal.toFixed(2)}">
        </div>
        <div class="form-row">
          <label>Stok baharu (boleh tambah walaupun stok 0)</label>
          <input data-field="stock" type="number" min="0" step="1" value="${stockVal}">
        </div>
        <div class="form-row">
          <label>Kategori Troli</label>
          <select data-field="category">
            ${categoryOptions}
          </select>
        </div>
        <button class="btn small" data-action="save">Simpan & Restock</button>
      `;
      grid.appendChild(card);
    });

    grid.querySelectorAll('[data-action="save"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const card = e.target.closest('.seller-card');
        saveProductEdit(card);
      });
    });
  } catch (err) {
    console.error('Gagal memuatkan produk', err);
    grid.innerHTML = '<p>Ralat memuatkan produk.</p>';
  }
}

function drawSalesChart(labels, values) {
  const canvas = sellerEls.salesChart;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth || 600;
  const height = canvas.height || 260;
  canvas.width = width;
  canvas.height = height;
  ctx.clearRect(0, 0, width, height);

  if (!labels.length) {
    ctx.fillStyle = '#6b7280';
    ctx.font = '14px Arial';
    ctx.fillText('Tiada data jualan lagi.', 20, height / 2);
    return;
  }

  const padding = 40;
  const chartHeight = height - padding * 2;
  const chartWidth = width - padding * 2;
  const maxVal = Math.max(...values, 1);
  const barSpace = chartWidth / labels.length;
  const barWidth = Math.max(20, barSpace * 0.6);

  ctx.strokeStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, height - padding);
  ctx.lineTo(width - padding, height - padding);
  ctx.stroke();

  ctx.fillStyle = '#0b5ed7';
  ctx.textAlign = 'center';
  ctx.font = '12px Arial';

  labels.forEach((label, idx) => {
    const barHeight = (values[idx] / maxVal) * chartHeight;
    const x = padding + idx * barSpace + (barSpace - barWidth) / 2;
    const y = height - padding - barHeight;
    ctx.fillRect(x, y, barWidth, barHeight);
    ctx.fillText(formatCurrency(values[idx]), x + barWidth / 2, y - 6);
    ctx.fillText(label.slice(5), x + barWidth / 2, height - padding + 14);
  });
}

function getSellerTotalForOrder(order, sellerEmail) {
  if (!order) return 0;
  if (order.seller_totals && order.seller_totals[sellerEmail] !== undefined) {
    return Number(order.seller_totals[sellerEmail] || 0);
  }
  const items = order.items || [];
  return items.reduce((sum, item) => {
    const itemSeller = item.sellerEmail || item.seller_email || '';
    if (itemSeller !== sellerEmail) return sum;
    return sum + (Number(item.price || 0) * (item.qty || 0));
  }, 0);
}

function getSellerStatus(order, sellerEmail) {
  const key = encodeKey(sellerEmail);
  const statusEntry = order?.seller_statuses?.[key];
  return statusEntry?.status || 'pending';
}

function renderSalesBreakdown(labels, totalsByDate, countsByDate) {
  if (!sellerEls.salesBreakdown) return;
  if (!labels.length) {
    sellerEls.salesBreakdown.innerHTML = '<p class="muted">Tiada data jualan.</p>';
    return;
  }
  const rows = labels.map(label => {
    const total = totalsByDate[label] || 0;
    const count = countsByDate[label] || 0;
    return `
      <div class="breakdown-row">
        <span>${label}</span>
        <span>${formatCurrency(total)}</span>
        <span class="muted small">${count} pesanan</span>
      </div>
    `;
  }).join('');
  sellerEls.salesBreakdown.innerHTML = rows;
}

function renderRecentOrders(orders, sellerEmail) {
  if (!sellerEls.recentOrders) return;
  if (!orders.length) {
    sellerEls.recentOrders.innerHTML = '<p class="muted">Tiada pesanan lagi.</p>';
    return;
  }
  const recent = orders.slice(0, 6).map(order => {
    const total = getSellerTotalForOrder(order, sellerEmail);
    const status = getSellerStatus(order, sellerEmail);
    const statusMap = {
      pending: 'menunggu semakan',
      approved: 'diluluskan',
      rejected: 'ditolak',
    };
    const statusText = statusMap[status] || status;
    const created = order.created_at?.toDate ? order.created_at.toDate() : new Date();
    return `
      <div class="order-row">
        <div>
          <div class="item-name">${order.receipt_number || order.id}</div>
          <div class="muted small">${created.toLocaleString()} - ${order.buyerPhone || order.buyer_phone || '-'}</div>
        </div>
        <div class="order-meta">
          <span class="status-pill ${status}">${statusText}</span>
          <strong>${formatCurrency(total)}</strong>
        </div>
      </div>
    `;
  }).join('');
  sellerEls.recentOrders.innerHTML = recent;
}

function renderPaymentReviews(orders, sellerEmail) {
  if (!sellerEls.paymentReviewList) return;
  if (!orders.length) {
    sellerEls.paymentReviewList.innerHTML = '<p class="muted">Tiada bukti bayaran.</p>';
    return;
  }

  const rows = orders.map(order => {
    const total = getSellerTotalForOrder(order, sellerEmail);
    const status = getSellerStatus(order, sellerEmail);
    const proofUrl = order.payment_proof_url || '';
    const hasProof = Boolean(proofUrl);
    const statusLabel = !hasProof ? 'menunggu_bukti' : status;
    const statusTextMap = {
      pending: 'menunggu semakan',
      approved: 'diluluskan',
      rejected: 'ditolak',
      menunggu_bukti: 'menunggu bukti',
    };
    const statusText = statusTextMap[statusLabel] || statusLabel;
    const canReview = hasProof && status === 'pending';
    const buyerPhone = order.buyerPhone || order.buyer_phone || '-';
    return `
      <div class="review-card" data-id="${order.id}">
        <div class="review-head">
          <div>
            <div class="item-name">${order.receipt_number || order.id}</div>
            <div class="muted small">Pembeli: ${order.buyerEmail || '-'} - Tel: ${buyerPhone}</div>
          </div>
          <div class="review-meta">
            <span class="status-pill ${statusLabel}">${statusText}</span>
            <strong>${formatCurrency(total)}</strong>
          </div>
        </div>
        <div class="proof-preview">
          ${hasProof ? `<img src="${proofUrl}" alt="Bukti bayaran">` : '<div class="proof-placeholder muted">Belum ada bukti bayaran.</div>'}
        </div>
        <div class="review-actions">
          <button class="btn small" data-action="approve" ${canReview ? '' : 'disabled'}>Approve</button>
          <button class="btn small danger" data-action="reject" ${canReview ? '' : 'disabled'}>Reject</button>
          ${hasProof ? `<a class="btn secondary small" href="${proofUrl}" target="_blank" rel="noopener">Buka Bukti</a>` : ''}
        </div>
      </div>
    `;
  }).join('');

  sellerEls.paymentReviewList.innerHTML = rows;
  sellerEls.paymentReviewList.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const card = e.currentTarget.closest('.review-card');
      const action = e.currentTarget.getAttribute('data-action');
      if (!card || !action) return;
      reviewPayment(card.getAttribute('data-id'), action);
    });
  });
}

async function loadSales() {
  const user = getCurrentUser();
  const summaryEl = sellerEls.salesSummary;
  if (!user || user.role !== 'seller') {
    if (summaryEl) summaryEl.textContent = 'Log masuk untuk melihat graf jualan anda.';
    if (sellerEls.salesChart) {
      const ctx = sellerEls.salesChart.getContext('2d');
      ctx.clearRect(0, 0, sellerEls.salesChart.width, sellerEls.salesChart.height);
    }
    if (sellerEls.paymentReviewList) {
      sellerEls.paymentReviewList.innerHTML = '<p class="muted">Log masuk untuk semakan bayaran.</p>';
    }
    if (sellerEls.salesBreakdown) sellerEls.salesBreakdown.innerHTML = '';
    if (sellerEls.recentOrders) sellerEls.recentOrders.innerHTML = '';
    if (sellerEls.statTotalSales) sellerEls.statTotalSales.textContent = formatCurrency(0);
    if (sellerEls.statTotalOrders) sellerEls.statTotalOrders.textContent = '0';
    if (sellerEls.statAvgOrder) sellerEls.statAvgOrder.textContent = formatCurrency(0);
    if (sellerEls.statPending) sellerEls.statPending.textContent = '0';
    if (sellerEls.statApproved) sellerEls.statApproved.textContent = '0';
    if (sellerEls.statRejected) sellerEls.statRejected.textContent = '0';
    if (sellerEls.statsNote) sellerEls.statsNote.textContent = '';
    return;
  }

  if (summaryEl) summaryEl.textContent = 'Sedang memuatkan jualan...';
  if (sellerEls.paymentReviewList) {
    sellerEls.paymentReviewList.innerHTML = '<p class="muted">Sedang memuatkan bukti bayaran...</p>';
  }

  try {
    let snapshot;
    try {
      snapshot = await db.collection('orders')
        .where('seller_emails', 'array-contains', user.email)
        .orderBy('created_at', 'desc')
        .limit(60)
        .get();
    } catch (err) {
      console.warn('Order by created_at gagal, fallback tanpa susunan', err);
      snapshot = await db.collection('orders')
        .where('seller_emails', 'array-contains', user.email)
        .get();
    }

    const orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (!orders.length) {
      if (summaryEl) summaryEl.textContent = 'Belum ada jualan untuk dipaparkan.';
      if (sellerEls.salesChart) drawSalesChart([], []);
      renderSalesBreakdown([], {}, {});
      renderRecentOrders([], user.email);
      renderPaymentReviews([], user.email);
      if (sellerEls.statTotalSales) sellerEls.statTotalSales.textContent = formatCurrency(0);
      if (sellerEls.statTotalOrders) sellerEls.statTotalOrders.textContent = '0';
      if (sellerEls.statAvgOrder) sellerEls.statAvgOrder.textContent = formatCurrency(0);
      if (sellerEls.statPending) sellerEls.statPending.textContent = '0';
      if (sellerEls.statApproved) sellerEls.statApproved.textContent = '0';
      if (sellerEls.statRejected) sellerEls.statRejected.textContent = '0';
      if (sellerEls.statsNote) sellerEls.statsNote.textContent = '';
      return;
    }

    const totalsByDate = {};
    const countsByDate = {};
    let totalSales = 0;
    let totalOrders = 0;
    let awaitingProof = 0;
    let pendingReview = 0;
    let approved = 0;
    let rejected = 0;

    orders.forEach(order => {
      const totalForSeller = getSellerTotalForOrder(order, user.email);
      totalSales += totalForSeller;
      totalOrders += 1;
      const created = order.created_at?.toDate ? order.created_at.toDate() : new Date();
      const key = created.toISOString().slice(0, 10);
      totalsByDate[key] = (totalsByDate[key] || 0) + totalForSeller;
      countsByDate[key] = (countsByDate[key] || 0) + 1;

      const status = getSellerStatus(order, user.email);
      if (!order.payment_proof_url) {
        awaitingProof += 1;
      } else if (status === 'approved') {
        approved += 1;
      } else if (status === 'rejected') {
        rejected += 1;
      } else {
        pendingReview += 1;
      }
    });

    const labels = Object.keys(totalsByDate).sort();
    const values = labels.map(label => totalsByDate[label]);
    drawSalesChart(labels, values);

    const avgOrder = totalOrders ? totalSales / totalOrders : 0;
    let bestDay = '-';
    let bestTotal = 0;
    labels.forEach(label => {
      const total = totalsByDate[label] || 0;
      if (total > bestTotal) {
        bestTotal = total;
        bestDay = label;
      }
    });

    if (summaryEl) {
      summaryEl.textContent = `Jumlah jualan anda: ${formatCurrency(totalSales)}. Pesanan: ${totalOrders}. Purata pesanan: ${formatCurrency(avgOrder)}. Hari terbaik: ${bestDay} (${formatCurrency(bestTotal)}).`;
    }
    if (sellerEls.statTotalSales) sellerEls.statTotalSales.textContent = formatCurrency(totalSales);
    if (sellerEls.statTotalOrders) sellerEls.statTotalOrders.textContent = `${totalOrders}`;
    if (sellerEls.statAvgOrder) sellerEls.statAvgOrder.textContent = formatCurrency(avgOrder);
    if (sellerEls.statPending) sellerEls.statPending.textContent = `${awaitingProof + pendingReview}`;
    if (sellerEls.statApproved) sellerEls.statApproved.textContent = `${approved}`;
    if (sellerEls.statRejected) sellerEls.statRejected.textContent = `${rejected}`;
    if (sellerEls.statsNote) {
      sellerEls.statsNote.textContent = `Menunggu bukti: ${awaitingProof}, menunggu semakan: ${pendingReview}.`;
    }

    renderSalesBreakdown(labels, totalsByDate, countsByDate);
    renderRecentOrders(orders, user.email);
    renderPaymentReviews(orders, user.email);
  } catch (err) {
    console.error('Gagal memuatkan jualan', err);
    if (summaryEl) summaryEl.textContent = 'Ralat memuatkan jualan. Cuba lagi.';
    if (sellerEls.paymentReviewList) {
      sellerEls.paymentReviewList.innerHTML = '<p class="muted">Ralat memuatkan bukti bayaran.</p>';
    }
  }
}

async function reviewPayment(orderId, action) {
  const user = getCurrentUser();
  if (!user || user.role !== 'seller') {
    alert('Sila log masuk sebagai penjual untuk semakan bayaran.');
    return;
  }
  const status = action === 'approve' ? 'approved' : 'rejected';
  try {
    const key = encodeKey(user.email);
    const update = {};
    update[`seller_statuses.${key}`] = {
      status,
      reviewed_at: firebase.firestore.FieldValue.serverTimestamp(),
    };
    await db.collection('orders').doc(orderId).update(update);
    alert(status === 'approved' ? 'Pembayaran diluluskan.' : 'Pembayaran ditolak.');
    loadSales();
  } catch (err) {
    console.error('Gagal kemaskini status bayaran', err);
    alert('Gagal kemaskini status bayaran. Cuba lagi.');
  }
}

function bindEvents() {
  if (sellerEls.openAuthBtn && sellerEls.authPanel) {
    sellerEls.openAuthBtn.addEventListener('click', () => {
      sellerEls.authPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  if (sellerEls.tabLogin) {
    sellerEls.tabLogin.addEventListener('click', () => setSellerMode('login'));
  }
  if (sellerEls.tabRegister) {
    sellerEls.tabRegister.addEventListener('click', () => setSellerMode('register'));
  }

  if (sellerEls.submitBtn) {
    sellerEls.submitBtn.addEventListener('click', () => {
      seedAccounts();
      const email = (sellerEls.emailInput?.value || '').trim().toLowerCase();
      const password = sellerEls.passwordInput?.value || '';
      if (!email || !password) {
        alert('Isi emel dan kata laluan.');
        return;
      }
      const accounts = getAccounts();
      if (sellerAuthMode === 'register') {
        const existingSameRole = accounts.find(acc => acc.email === email && acc.role === 'seller');
        if (existingSameRole) {
          alert('Emel sudah wujud untuk peranan Penjual. Sila log masuk.');
          setSellerMode('login');
          return;
        }
        accounts.push({ email, password, role: 'seller' });
        saveAccounts(accounts);
        alert('Pendaftaran penjual berjaya. Anda kini log masuk.');
        setCurrentUser({ email, role: 'seller' });
      } else {
        const account = accounts.find(acc => acc.email === email && acc.role === 'seller');
        if (!account || account.password !== password) {
          alert('Emel/kata laluan tidak sah atau bukan penjual.');
          return;
        }
        setCurrentUser({ email, role: 'seller' });
        alert('Log masuk berjaya.');
      }
    });
  }

  if (sellerEls.logoutBtn) {
    sellerEls.logoutBtn.addEventListener('click', () => {
      clearSession();
      alert('Anda telah log keluar.');
    });
  }

  if (sellerEls.saveProfileBtn) {
    sellerEls.saveProfileBtn.addEventListener('click', saveSellerProfile);
  }

  if (sellerEls.refreshSalesBtn) {
    sellerEls.refreshSalesBtn.addEventListener('click', loadSales);
  }

  if (sellerEls.refreshPaymentsBtn) {
    sellerEls.refreshPaymentsBtn.addEventListener('click', loadSales);
  }

  if (sellerEls.printChartBtn) {
    sellerEls.printChartBtn.addEventListener('click', () => window.print());
  }
}

document.addEventListener('DOMContentLoaded', () => {
  setFooterYear();
  seedAccounts();
  setSellerMode('login');
  renderAuthState();
  loadProducts();
  loadSales();
  loadSellerProfile();
  bindEvents();
});
