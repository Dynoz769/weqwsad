// Load products from Firestore (Buyer page)
async function loadProducts() {
  const productsGrid = document.getElementById('productsGrid');
  const snap = await db.collection('products').get();  // Fetch products from Firestore
  productsGrid.innerHTML = '';  // Clear the grid before displaying new products

  if (snap.empty) {
    productsGrid.innerHTML = '<p>No products available.</p>';
    return;
  }

  snap.forEach(doc => {
    const p = doc.data();  // Get product data
    const productCard = document.createElement('div');
    productCard.className = 'card';
    productCard.innerHTML = `
      <img src="${p.image_url}" alt="${p.name}">
      <h3 class="title">${p.name}</h3>
      <div class="price">RM ${p.price}</div>
      <button class="btn small add-to-cart" data-id="${doc.id}" data-name="${p.name}" data-price="${p.price}" data-image="${p.image_url}">Tambah ke Troli</button>
    `;
    productsGrid.appendChild(productCard);
  });

  // Add event listeners for adding items to the cart
  const addToCartButtons = document.querySelectorAll('.add-to-cart');
  addToCartButtons.forEach(button => {
    button.addEventListener('click', (e) => {
      const productId = e.target.getAttribute('data-id');
      const productName = e.target.getAttribute('data-name');
      const productPrice = parseFloat(e.target.getAttribute('data-price'));
      const productImage = e.target.getAttribute('data-image');
      
      addToCart(productId, productName, productPrice, productImage);  // Add product to cart
    });
  });
}

// Call loadProducts when the page loads
window.onload = loadProducts;
