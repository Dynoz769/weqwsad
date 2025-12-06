// Function to add product to Firestore
async function addProduct() {
  const name = document.getElementById('p_name').value;
  const price = parseFloat(document.getElementById('p_price').value);
  const stock = parseInt(document.getElementById('p_stock').value);
  const file = document.getElementById('p_image').files[0];

  if (!name || !price || !stock) {
    alert('Tolong isi semua bidang!');
    return;
  }

  let image_url = 'https://via.placeholder.com/400x300'; // Default image

  // If an image is uploaded, store it in Firebase Storage
  if (file) {
    const ref = storage.ref('products/' + Date.now() + '_' + file.name);
    await ref.put(file);
    image_url = await ref.getDownloadURL();  // Get the image URL after upload
  }

  // Add product to Firestore
  await db.collection('products').add({
    name: name,
    price: price,
    stock: stock,
    image_url: image_url,
    created_at: firebase.firestore.FieldValue.serverTimestamp() // Timestamp
  });

  alert('Produk berjaya ditambah!');
  document.getElementById('p_name').value = '';
  document.getElementById('p_price').value = '';
  document.getElementById('p_stock').value = '';
  loadProducts(); // Reload the products on the seller's page
}

// Function to load products for display
async function loadProducts() {
  const grid = document.getElementById('sellerProducts');
  const snapshot = await db.collection('products').get();
  grid.innerHTML = ''; // Clear the grid

  snapshot.forEach(doc => {
    const p = doc.data();
    const productCard = document.createElement('div');
    productCard.className = 'card';
    productCard.innerHTML = `
      <img src="${p.image_url}" alt="${p.name}">
      <h3 class="title">${p.name}</h3>
      <div class="price">RM ${p.price}</div>
      <div class="stock">Stok: ${p.stock}</div>
    `;
    grid.appendChild(productCard);
  });
}

// Call loadProducts on page load to display existing products
window.onload = loadProducts;
