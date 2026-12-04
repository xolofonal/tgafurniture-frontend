const API_URL = 'https://tgafurniture-backend.vercel.app/api';

// Universal Custom Toast Alert Function
function showToast(message, type = "info") {
  let container = document.getElementById("toast-container");
  
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  let icon = '<i class="fa-solid fa-circle-info" style="color: #3b82f6;"></i>';
  if (type === "success") icon = '<i class="fa-solid fa-circle-check" style="color: #10b981;"></i>';
  if (type === "error") icon = '<i class="fa-solid fa-circle-exclamation" style="color: #ef4444;"></i>';

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <div class="toast-content">
      ${icon}
      <span>${message}</span>
    </div>
    <button class="toast-close-btn" onclick="this.parentElement.remove()">&times;</button>
  `;

  container.appendChild(toast);

  setTimeout(() => toast.classList.add("show"), 10);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 350);
  }, 4000);
}

function checkAuthAndOpenCart(event) {
  if (event) event.preventDefault();
  
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user"));

  if (!token || !user) {
    showToast("Please Log/Register first!", "error");
    if (typeof openAuthModal === 'function') {
      openAuthModal();
    }
  } else {
    window.location.href = "cart.html"; 
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const cartButtons = document.querySelectorAll(".cart-btn");
  cartButtons.forEach(btn => {
    btn.addEventListener("click", checkAuthAndOpenCart);
  });
});

function getCart() {
  const cartData = localStorage.getItem("cartItems");
  try {
    const parsed = cartData ? JSON.parse(cartData) : [];
    return Array.isArray(parsed) ? parsed.filter(item => item !== null && item !== undefined) : [];
  } catch (e) {
    console.error("Error parsing cart data", e);
    return [];
  }
}

function saveCart(cartList) {
  localStorage.setItem("cartItems", JSON.stringify(cartList));
  localStorage.setItem("cart", JSON.stringify(cartList));
  updateCartBadge();
}

function updateCartBadge() {
  const cartList = getCart();
  const totalCount = cartList.reduce((total, item) => total + (Number(item.quantity || item.qty) || 0), 0);
  const cartBadges = document.querySelectorAll(".cart-badge");
  cartBadges.forEach(badge => {
    badge.textContent = totalCount;
  });
}

function addToCart(product) {
  let cart = getCart();
  const rawPrice = product.price !== undefined ? product.price : 0;
  const price = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice).replace(/[^0-9.]/g, "")) || 0;

  const itemTitle = (typeof product.name === 'string' && product.name.trim() !== "") ? product.name : "Furniture Item";

  // FIX: Match by unique _id first, if not present match by exact item name
  const existingIndex = cart.findIndex(item => {
    if (product._id && item._id) {
      return item._id === product._id;
    }
    return item.name === itemTitle;
  });

  if (existingIndex > -1) {
    cart[existingIndex].quantity = (Number(cart[existingIndex].quantity || cart[existingIndex].qty) || 1) + 1;
    cart[existingIndex].qty = cart[existingIndex].quantity;
  } else {
    cart.push({
      _id: product._id || Date.now().toString() + Math.random().toString(36).substr(2, 4),
      name: itemTitle,
      price: price,
      imageUrl: product.imageUrl || product.image || "https://via.placeholder.com/150",
      category: product.category || "Furniture",
      quantity: 1,
      qty: 1
    });
  }

  saveCart(cart);
  showToast(`${itemTitle} added to cart!`, "success");
}

window.addToCart = addToCart;

document.addEventListener("DOMContentLoaded", () => {
  updateUserUI();
  updateCartBadge();
  loadAnnouncements();
  fetchAndRenderProducts(); 

  const cartContainer = document.getElementById('cart-items-list');
  if (cartContainer) {
    renderCartPage();
  }

  const checkoutContainer = document.getElementById('checkout-items-list');
  if (checkoutContainer) {
    renderCheckoutSummary();
  }

  const menuBtn = document.getElementById('mobile-menu-btn');
  const navLinks = document.getElementById('nav-links');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      navLinks.classList.toggle('active');
    });
  }

const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      showLogoutConfirm(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        showToast("Logged out successfully!", "info");
        setTimeout(() => window.location.reload(), 1000);
      });
    });
  }
});

async function fetchAndRenderProducts() {
  try {
    const response = await fetch(`${API_URL}/products`);
    if (!response.ok) return;

    const products = await response.json();
    renderQuickCategories(Array.isArray(products) ? products : []);
    if (!Array.isArray(products) || products.length === 0) return;

    // 1. Grid Sections සුද්ද කිරීම (Clear Grid)
    const sections = ['bedroom-sec', 'living-sec', 'dining-sec', 'office-sec', 'decor-sec', 'mattress-sec'];
    sections.forEach(secId => {
      const secEl = document.getElementById(secId);
      if (secEl) {
        const grid = secEl.querySelector('.furniture-item-grid');
        if (grid) grid.innerHTML = '';
      }
    });

    
    products.forEach(product => {
      const category = (product.category || '').toLowerCase();
      let targetSecId = 'living-sec'; // Default section

      // Category matching logic
      if (category.includes('mattress')) targetSecId = 'mattress-sec';
      else if (category.includes('bed') || category.includes('room')) targetSecId = 'bedroom-sec';
      else if (category.includes('liv') || category.includes('sofa') || category.includes('chair')) targetSecId = 'living-sec';
      else if (category.includes('din') || category.includes('table')) targetSecId = 'dining-sec';
      else if (category.includes('off') || category.includes('desk')) targetSecId = 'office-sec';
      else if (category.includes('dec') || category.includes('decor')) targetSecId = 'decor-sec';

      const secElement = document.getElementById(targetSecId);
      if (secElement) {
        const grid = secElement.querySelector('.furniture-item-grid');
        if (grid) {
          const displayPrice = product.discountPrice ? product.discountPrice : product.price;
          const oldPriceHTML = product.discountPrice 
            ? `<span class="price-strike" style="text-decoration:line-through; color:#888; font-size:0.85rem; margin-right:5px;">LKR ${Number(product.price).toLocaleString()}</span>` 
            : '';

          let displayImage = 'https://via.placeholder.com/150';
          
          if (product.imageUrl && typeof product.imageUrl === 'string' && product.imageUrl.trim() !== '') {
            displayImage = product.imageUrl.trim();
          } else if (Array.isArray(product.images) && product.images.length > 0 && product.images[0]) {
            displayImage = product.images[0].trim();
          }

          if (typeof displayImage === 'string') {
            displayImage = displayImage.replace(/\\/g, '/');
          }

          if (displayImage && !displayImage.startsWith('http://') && !displayImage.startsWith('https://') && !displayImage.startsWith('data:image')) {
            try {
              const baseUrl = API_URL.replace(/\/api\/?$/, '');
              displayImage = new URL(displayImage, baseUrl).href;
            } catch (err) {
              console.error("Error constructing image URL:", err);
              displayImage = 'https://via.placeholder.com/150';
            }
          }

          // Card Element එක නිර්මාණය කිරීම
          const card = document.createElement('div');
          card.className = 'furniture-card';
          card.setAttribute('data-category', category);

          card.innerHTML = `
            <img src="${displayImage}" alt="${product.name}" onerror="this.onerror=null;this.src='https://via.placeholder.com/150';">
            <div class="furniture-card-info">
              <h4>${product.name}</h4>
              <p>Category: ${product.category || 'General'}</p>
              <div class="price-container">
                ${oldPriceHTML}
                <span class="price">LKR ${Number(displayPrice).toLocaleString()}</span>
              </div>
              <button class="btn add-to-cart-btn" 
                      data-id="${product._id}" 
                      data-name="${product.name}" 
                      data-price="${displayPrice}" 
                      data-image="${displayImage}"
                      data-category="${product.category}">
                <i class="fa-solid fa-cart-shopping"></i> Add to Cart
              </button>
            </div>
          `;

          // Card එක Click කළ විට Modal එක Open වීම (Add to Cart Button එක හැර)
          card.addEventListener('click', (e) => {
            if (!e.target.closest('.add-to-cart-btn')) {
              openProductModal(product);
            }
          });

          grid.appendChild(card);
        }
      }
    });
  } catch (error) {
    console.error("Error loading products:", error);
  }
}

function renderCartItems() {
  const drawerList = document.getElementById("cartItemsList");
  const subtotalEl = document.getElementById("cartSubtotal");
  const discountEl = document.getElementById("cartDiscount");
  const totalEl = document.getElementById("cartTotal");

  if (!drawerList) return;

  const cart = getCart();

  if (!cart || cart.length === 0) {
    drawerList.innerHTML = `
      <div style="text-align:center; padding: 2rem 1rem;">
        <i class="fa-solid fa-basket-shopping" style="font-size: 2.5rem; color: #cbd5e1; margin-bottom: 0.5rem;"></i>
        <p style="color: #64748b; font-size: 0.95rem;">Your cart is empty.</p>
      </div>`;
    if (subtotalEl) subtotalEl.innerText = "LKR 0.00";
    if (discountEl) discountEl.innerText = "- LKR 0.00";
    if (totalEl) totalEl.innerText = "LKR 0.00";
    return;
  }

  let subtotal = 0;

  drawerList.innerHTML = cart.map((item, index) => {
    const qty = Number(item.quantity || item.qty || 1);
    const rawPrice = item.price !== undefined ? item.price : item.unitPrice;
    const price = typeof rawPrice === 'number' 
                  ? rawPrice 
                  : parseFloat(String(rawPrice || 0).replace(/[^0-9.]/g, "")) || 0;
    const itemTotal = price * qty;
    subtotal += itemTotal;

    const itemImg = item.imageUrl || item.image || "https://via.placeholder.com/60";
    const itemName = item.name || item.title || "Furniture Item";

    return `
      <div class="cart-drawer-item" style="display:flex; align-items:center; justify-content:space-between; padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
        <div style="display:flex; align-items:center; gap: 10px;">
          <img src="${itemImg}" alt="${itemName}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 6px;">
          <div>
            <h5 style="margin:0; font-size: 0.9rem; color: #1e293b;">${itemName}</h5>
            <span style="font-size: 0.8rem; color: #64748b;">LKR ${price.toLocaleString('en-US', {minimumFractionDigits: 2})} x ${qty}</span>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap: 8px;">
          <span style="font-weight: bold; font-size: 0.85rem; color: #0f172a;">
            LKR ${itemTotal.toLocaleString('en-US', {minimumFractionDigits: 2})}
          </span>
          <button type="button" onclick="window.removeCartItem(${index})" style="background:none; border:none; color:#ef4444; cursor:pointer; font-size: 0.9rem;">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  const discount = subtotal * 0.10;
  const total = subtotal - discount;

  if (subtotalEl) subtotalEl.innerText = `LKR ${subtotal.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  if (discountEl) discountEl.innerText = `- LKR ${discount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  if (totalEl) totalEl.innerText = `LKR ${total.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
}

window.renderCartItems = renderCartItems;

let currentProductImages = [];
let currentImageIndex = 0;
let currentSelectedProduct = null;

function openProductModal(product) {
  currentSelectedProduct = product;
  
  let rawImages = [];

  if (product.imageUrl && typeof product.imageUrl === 'string' && product.imageUrl.trim() !== '') {
    rawImages.push(product.imageUrl.trim());
  }

  if (Array.isArray(product.images) && product.images.length > 0) {
    product.images.forEach(img => {
      if (img && typeof img === 'string' && img.trim() !== '') {
        rawImages.push(img.trim());
      }
    });
  }

  if (Array.isArray(product.imageUrls) && product.imageUrls.length > 0) {
    product.imageUrls.forEach(url => {
      if (url && typeof url === 'string' && url.trim() !== '') {
        rawImages.push(url.trim());
      }
    });
  }

  rawImages = [...new Set(rawImages)];

  if (rawImages.length === 0) {
    rawImages = ['https://via.placeholder.com/300'];
  }

  currentProductImages = rawImages.map(img => {
    if (!img) return 'https://via.placeholder.com/300';
    
    let cleanImg = img.replace(/\\/g, '/');

    if (!cleanImg.startsWith('http://') && !cleanImg.startsWith('https://') && !cleanImg.startsWith('data:image')) {
      const baseUrl = API_URL.replace(/\/api\/?$/, '');
      const cleanPath = cleanImg.startsWith('/') ? cleanImg : `/${cleanImg}`;
      return `${baseUrl}${cleanPath}`;
    }
    return cleanImg;
  });
    
  currentImageIndex = 0;

  document.getElementById('modalTitle').textContent = product.name;
  document.getElementById('modalCategory').textContent = product.category || 'General';
  document.getElementById('modalDescription').textContent = product.description || 'No description available.';
  
  const mainPrice = product.discountPrice || product.price;
  document.getElementById('modalDiscountPrice').textContent = `LKR ${Number(mainPrice).toLocaleString()}`;
  
  const oldPriceEl = document.getElementById('modalOriginalPrice');
  if (product.discountPrice) {
    oldPriceEl.textContent = `LKR ${Number(product.price).toLocaleString()}`;
    oldPriceEl.style.display = 'inline';
  } else {
    oldPriceEl.style.display = 'none';
  }

  document.getElementById('modalQty').value = 1;

  updateGalleryImage();
  renderThumbnails();

  document.getElementById('productDetailModal').classList.remove('hidden');
}

function changeImage(direction) {
  currentImageIndex += direction;
  if (currentImageIndex < 0) {
    currentImageIndex = currentProductImages.length - 1;
  } else if (currentImageIndex >= currentProductImages.length) {
    currentImageIndex = 0;
  }
  updateGalleryImage();
}

function updateGalleryImage() {
  document.getElementById('modalMainImg').src = currentProductImages[currentImageIndex];
  
  const thumbs = document.querySelectorAll('.thumbnail-list img');
  thumbs.forEach((thumb, index) => {
    thumb.classList.toggle('active-thumb', index === currentImageIndex);
  });
}

function renderThumbnails() {
  const thumbContainer = document.getElementById('modalThumbnails');
  thumbContainer.innerHTML = '';

  currentProductImages.forEach((imgUrl, index) => {
    const img = document.createElement('img');
    img.src = imgUrl;
    if (index === currentImageIndex) img.classList.add('active-thumb');
    img.onclick = () => {
      currentImageIndex = index;
      updateGalleryImage();
    };
    thumbContainer.appendChild(img);
  });
}

function closeProductModal() {
  document.getElementById('productDetailModal').classList.add('hidden');
}

function updateQty(delta) {
  const qtyInput = document.getElementById('modalQty');
  let val = parseInt(qtyInput.value) + delta;
  if (val < 1) val = 1;
  qtyInput.value = val;
}

function addToCartFromModal() {
  try {
    const qtyInput = document.getElementById('modalQty');
    const qty = qtyInput ? parseInt(qtyInput.value) || 1 : 1;
    
    if (typeof currentSelectedProduct !== 'undefined' && currentSelectedProduct) {
      const mainPrice = currentSelectedProduct.discountPrice || currentSelectedProduct.price || 0;
      const rawPrice = typeof mainPrice === 'number' ? mainPrice : parseFloat(String(mainPrice).replace(/[^0-9.]/g, "")) || 0;

      let cart = typeof getCart === 'function' ? getCart() : [];
      if (!Array.isArray(cart)) cart = [];

      const itemTitle = (typeof currentSelectedProduct.name === 'string' && currentSelectedProduct.name.trim() !== "") 
                        ? currentSelectedProduct.name 
                        : "Furniture Item";

      const existingIndex = cart.findIndex(item => item.name === itemTitle || (currentSelectedProduct._id && item._id === currentSelectedProduct._id));

      if (existingIndex > -1) {
        const currentQty = Number(cart[existingIndex].quantity || cart[existingIndex].qty) || 0;
        cart[existingIndex].quantity = currentQty + qty;
        cart[existingIndex].qty = cart[existingIndex].quantity;
      } else {
        cart.push({
          _id: currentSelectedProduct._id || Date.now().toString(),
          name: itemTitle,
          price: rawPrice,
          imageUrl: currentSelectedProduct.imageUrl || (currentSelectedProduct.images && currentSelectedProduct.images[0]) || "",
          category: currentSelectedProduct.category || "Furniture",
          quantity: qty,
          qty: qty
        });
      }

      if (typeof saveCart === 'function') {
        saveCart(cart);
      }
      showToast(`${qty} item(s) added to cart!`, "success");
      if (typeof closeProductModal === 'function') {
        closeProductModal();
      }
    }
  } catch (error) {
    console.error("Cart error:", error);
    showToast("Error adding item to cart", "error");
  }
}

// Custom Logout Confirmation Modal Function
function showLogoutConfirm(onConfirm) {
  let modal = document.getElementById("custom-confirm-modal");
  
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "custom-confirm-modal";
    modal.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 9999; opacity: 0; transition: opacity 0.3s ease;";
    
    modal.innerHTML = `
      <div style="background: #ffffff; padding: 25px; border-radius: 12px; width: 320px; text-align: center; box-shadow: 0 10px 25px rgba(0,0,0,0.2); transform: scale(0.9); transition: transform 0.3s ease;">
        <div style="font-size: 2.5rem; color: #f59e0b; margin-bottom: 10px;">
          <i class="fa-solid fa-triangle-exclamation"></i>
        </div>
        <h3 style="margin: 0 0 10px; color: #1e293b; font-size: 1.2rem;">Log Out</h3>
        <p style="color: #64748b; font-size: 0.95rem; margin-bottom: 20px;">Are you want to log-out?</p>
        <div style="display: flex; gap: 10px; justify-content: center;">
          <button id="confirmNoBtn" style="padding: 8px 16px; border: 1px solid #cbd5e1; background: #f1f5f9; color: #334155; border-radius: 6px; cursor: pointer; font-weight: 600; flex: 1;">Cancel</button>
          <button id="confirmYesBtn" style="padding: 8px 16px; border: none; background: #ef4444; color: #ffffff; border-radius: 6px; cursor: pointer; font-weight: 600; flex: 1;">Log Out</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  modal.style.display = "flex";
  setTimeout(() => {
    modal.style.opacity = "1";
    modal.firstElementChild.style.transform = "scale(1)";
  }, 10);

  const yesBtn = document.getElementById("confirmYesBtn");
  const noBtn = document.getElementById("confirmNoBtn");

  const closeModal = () => {
    modal.style.opacity = "0";
    modal.firstElementChild.style.transform = "scale(0.9)";
    setTimeout(() => {
      modal.style.display = "none";
    }, 300);
  };

  yesBtn.onclick = () => {
    closeModal();
    if (onConfirm) onConfirm();
  };

  noBtn.onclick = () => {
    closeModal();
  };
  
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };
}

const userIcon = document.querySelector(".account-btn") || document.querySelector(".fa-user")?.closest("button, a");
if (userIcon) {
  userIcon.addEventListener("click", (e) => {
    e.preventDefault();
    const user = JSON.parse(localStorage.getItem("user"));
    if (user) {
      showLogoutConfirm(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        showToast("Logged out successfully!", "info");
        setTimeout(() => location.reload(), 1000);
      });
    } else {
      openAuthModal();
    }
  });
}

const cartIconBtn = document.querySelector(".header-actions .cart-btn");
if (cartIconBtn) {
  cartIconBtn.addEventListener("click", (e) => {
    e.preventDefault();
    window.location.href = "cart.html";
  });
}

const drawerIconBtn = document.querySelector(".header-actions .drawer-cart-btn");
if (drawerIconBtn) {
  drawerIconBtn.addEventListener("click", (e) => {
    e.preventDefault();
    openCartDrawer();
  });
}

const authModal = document.getElementById("authModal");
if (authModal) {
  authModal.addEventListener("click", (e) => {
    if (e.target === authModal) closeAuthModal();
  });
}

const forgotModal = document.getElementById("forgotPasswordModal");
if (forgotModal) {
  forgotModal.addEventListener("click", (e) => {
    if (e.target === forgotModal) closeForgotPasswordModal();
  });
}

function openAuthModal() {
  const modal = document.getElementById("authModal");
  if (modal) {
    modal.classList.add("active");
    modal.classList.remove("hidden");
    modal.style.display = "flex";
  }
}

function closeAuthModal() {
  const modal = document.getElementById("authModal");
  if (modal) {
    modal.classList.remove("active");
    modal.classList.add("hidden");
    modal.style.display = "none";
  }
}

function switchAuthTab(tab) {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const otpForm = document.getElementById('otpForm');
  const loginTab = document.getElementById('loginTabBtn');
  const regTab = document.getElementById('registerTabBtn');

  if (otpForm) otpForm.style.display = 'none';

  if (tab === 'login') {
    if (loginForm) loginForm.style.display = 'block';
    if (registerForm) registerForm.style.display = 'none';
    if (loginTab) loginTab.classList.add('active');
    if (regTab) regTab.classList.remove('active');
  } else {
    if (loginForm) loginForm.style.display = 'none';
    if (registerForm) registerForm.style.display = 'block';
    if (regTab) regTab.classList.add('active');
    if (loginTab) loginTab.classList.remove('active');
  }
}

function showForgotPasswordModal() {
  const authModal = document.getElementById('authModal');
  if (authModal) {
    authModal.classList.add('hidden');
    authModal.style.display = 'none';
  }
  
  const forgotModal = document.getElementById('forgotPasswordModal');
  if (forgotModal) {
    forgotModal.classList.remove('hidden');
    forgotModal.classList.add('active');
    forgotModal.style.display = 'flex';

    document.getElementById('stepSendOtp')?.classList.remove('hidden');
    document.getElementById('stepVerifyOtp')?.classList.add('hidden');
    
    if (document.getElementById('resetEmailInput')) document.getElementById('resetEmailInput').value = '';
    if (document.getElementById('otpCodeInput')) document.getElementById('otpCodeInput').value = '';
    if (document.getElementById('resetNewPasswordInput')) document.getElementById('resetNewPasswordInput').value = '';
  }
}

function closeForgotPasswordModal() {
  const forgotModal = document.getElementById('forgotPasswordModal');
  if (forgotModal) {
    forgotModal.classList.add('hidden');
    forgotModal.classList.remove('active');
    forgotModal.style.display = 'none';
  }
  const emailInput = document.getElementById('resetEmailInput');
  const otpInput = document.getElementById('otpCodeInput');
  const passInput = document.getElementById('resetNewPasswordInput');
  
  if (emailInput) emailInput.value = '';
  if (otpInput) otpInput.value = '';
  if (passInput) passInput.value = '';
}

async function sendResetOTP() {
  const emailInput = document.getElementById('resetEmailInput');
  const email = emailInput?.value.trim().toLowerCase();
  
  if (!email) {
    showToast("Please enter your registered email address!", "error");
    return;
  }

  try {
    const res = await fetch(`${API_URL}/users/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    
    const data = await res.json();
    
    if (res.ok) {
      showToast(data.message || "OTP code sent to your email!", "success");
      document.getElementById('stepSendOtp')?.classList.add('hidden');
      document.getElementById('stepVerifyOtp')?.classList.remove('hidden');
    } else {
      showToast(data.message || "Failed to send OTP", "error");
    }
  } catch (err) {
    showToast("Connection Error: " + err.message, "error");
  }
}

async function verifyOTPAndResetPassword() {
  const email = document.getElementById('resetEmailInput')?.value.trim().toLowerCase();
  const otp = document.getElementById('otpCodeInput')?.value.trim();
  const newPassword = document.getElementById('resetNewPasswordInput')?.value.trim();

  if (!otp || !newPassword) {
    showToast("Please enter both the OTP code and your new password!", "error");
    return;
  }

  try {
    const res = await fetch(`${API_URL}/users/reset-password-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, newPassword })
    });

    const data = await res.json();

    if (res.ok) {
      showToast(data.message || "Password updated successfully!", "success");
      closeForgotPasswordModal();
      openAuthModal();
      switchAuthTab("login");
    } else {
      showToast(data.message || "Invalid OTP code", "error");
    }
  } catch (err) {
    showToast("Connection Error: " + err.message, "error");
  }
}

async function handleLogin(event) {
  if (event) event.preventDefault();

  const email = document.getElementById("loginEmail")?.value.trim().toLowerCase();
  const password = document.getElementById("loginPassword")?.value.trim();

  if (!email || !password) {
    showToast("Please enter both email and password!", "error");
    return;
  }

  try {
    const response = await fetch(`${API_URL}/users/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (response.ok) {
      showToast(data.message || "Login Successful!", "success");
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      closeAuthModal();
      setTimeout(() => location.reload(), 1000);
    } else {
      showToast(data.message || "Invalid credentials", "error");
    }
  } catch (error) {
    console.error("Login failed:", error);
    showToast("Connection Error. Please check if backend server is running.", "error");
  }
}

async function handleRegister(event) {
  if (event) event.preventDefault();

  const name = document.getElementById("regName")?.value.trim();
  const email = document.getElementById("regEmail")?.value.trim().toLowerCase();
  const password = document.getElementById("regPassword")?.value.trim();

  try {
    const response = await fetch(`${API_URL}/users/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await response.json();

    if (response.ok) {
      showToast(data.message || "Registration successful!", "success");

      const regForm = document.getElementById("registerForm");
      const otpForm = document.getElementById("otpForm");
      const authTabs = document.getElementById("authTabs");

      if (regForm) regForm.style.display = "none";
      if (authTabs) authTabs.style.display = "none";
      if (otpForm) otpForm.style.display = "block";

      const otpEmailInput = document.getElementById("otpEmail");
      if (otpEmailInput) otpEmailInput.value = email;
    } else {
      showToast(data.message || "Registration failed", "error");
    }
  } catch (error) {
    console.error("Registration failed:", error);
    showToast("Connection Error. Please check if backend server is running.", "error");
  }
}

async function handleVerifyOTP(event) {
  if (event) event.preventDefault();

  const email = document.getElementById("otpEmail")?.value.trim().toLowerCase();
  const otp = document.getElementById("otpInput")?.value.trim();

  try {
    const response = await fetch(`${API_URL}/users/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp }),
    });

    const data = await response.json();

    if (response.ok) {
      showToast(data.message || "Verification successful!", "success");
      switchAuthTab("login");
    } else {
      showToast(data.message || "Verification failed", "error");
    }
  } catch (error) {
    console.error("OTP Verification failed:", error);
    showToast("Connection Error. Please check if backend server is running.", "error");
  }
}

function updateUserUI() {
  const user = JSON.parse(localStorage.getItem("user"));
  const accountBtn = document.querySelector(".account-btn") || document.querySelector(".fa-user")?.closest("button, a");

  if (user && accountBtn) {
    const firstName = user.name ? user.name.split(' ')[0] : "Account";
    accountBtn.innerHTML = `<i class="fa-solid fa-user-check" style="color: #10b981;"></i> <span style="font-size: 0.85rem; margin-left: 4px;">${firstName}</span>`;
    accountBtn.title = `Logged in as ${user.name || 'User'} (Click to Logout)`;
  }
}

function openCartDrawer() {
  if (typeof renderCartItems === 'function') renderCartItems();
  const drawer = document.getElementById("cartDrawer");
  if (drawer) {
    drawer.style.display = "flex";
    setTimeout(() => drawer.classList.add("active"), 10);
  }
}

function closeCartDrawer() {
  const drawer = document.getElementById("cartDrawer");
  if (drawer) {
    drawer.classList.remove("active");
    setTimeout(() => {
      drawer.style.display = "none";
    }, 300);
  }
}

function renderCartPage() {
  const container = document.getElementById('cart-items-list');
  const cartCountEl = document.getElementById('cart-total-count');
  const cart = getCart();

  if (!container) return;

  if (!cart || cart.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding: 3rem 1rem;">
        <i class="fa-solid fa-basket-shopping" style="font-size: 3rem; color: #cbd5e1; margin-bottom: 1rem;"></i>
        <p style="color: #64748b; font-size: 1.1rem; font-weight: 600;">Your cart is empty.</p>
      </div>`;
    if (cartCountEl) cartCountEl.innerText = '0';
    updateCartTotals();
    return;
  }

  let totalQty = 0;

  container.innerHTML = cart.map((item, index) => {
    const qty = Number(item.quantity || item.qty || 1);
    totalQty += qty;

    const rawPrice = item.price !== undefined ? item.price : item.unitPrice;
    const price = typeof rawPrice === 'number' 
                  ? rawPrice 
                  : parseFloat(String(rawPrice || 0).replace(/[^0-9.]/g, "")) || 0;
                  
    const itemImg = item.imageUrl || item.image || item.img || "https://via.placeholder.com/60";
    const itemName = item.name || item.title || "Furniture Item";

    return `
      <div class="cart-item">
        <div style="display:flex; align-items:center; gap: 15px;">
          <img src="${itemImg}" alt="${itemName}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;">
          <div>
            <h4 style="margin: 0; font-size: 1rem; color: #1e293b;">${itemName}</h4>
            <p style="margin: 4px 0 0; color: #64748b; font-size: 0.9rem;">LKR ${price.toLocaleString('en-US', {minimumFractionDigits: 2})}</p>
          </div>
        </div>
        
        <div style="display:flex; align-items:center; gap: 15px;">
          <div style="display:flex; align-items:center; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; background: #fff;">
            <button type="button" onclick="window.updateItemQuantity(${index}, -1)" style="padding: 4px 10px; border:none; background: #f1f5f9; cursor:pointer; font-weight:bold;">-</button>
            <span style="padding: 4px 12px; font-weight: 600; min-width: 20px; text-align: center;">${qty}</span>
            <button type="button" onclick="window.updateItemQuantity(${index}, 1)" style="padding: 4px 10px; border:none; background: #f1f5f9; cursor:pointer; font-weight:bold;">+</button>
          </div>
          
          <span style="font-weight: bold; min-width: 100px; text-align: right; color: #0f172a;">
            LKR ${(price * qty).toLocaleString('en-US', {minimumFractionDigits: 2})}
          </span>
          
          <button type="button" onclick="window.removeCartItem(${index})" style="padding: 6px 10px; border:none; background:#ef4444; color:#fff; border-radius: 6px; cursor:pointer;" title="Remove Item">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (cartCountEl) cartCountEl.innerText = totalQty;
  updateCartTotals();
}

function updateItemQuantity(index, delta) {
  let cartList = getCart();
  if (cartList[index]) {
    const currentQty = Number(cartList[index].quantity || cartList[index].qty || 1);
    const newQty = currentQty + delta;

    if (newQty <= 0) {
      cartList.splice(index, 1);
      showToast("Item removed from cart", "info");
    } else {
      cartList[index].quantity = newQty;
      cartList[index].qty = newQty;
    }

    saveCart(cartList);
    renderCartPage();
    renderCartItems();
  }
}

function removeCartItem(index) {
  let cartList = getCart();
  const removedName = cartList[index] ? cartList[index].name : "Item";
  cartList.splice(index, 1);
  saveCart(cartList);
  renderCartPage();
  if (typeof renderCartItems === 'function') renderCartItems();
  showToast(`${removedName} removed from cart`, "info");
}

window.updateItemQuantity = updateItemQuantity;
window.removeCartItem = removeCartItem;
window.removeItem = removeCartItem;
window.changeQuantity = updateItemQuantity;
window.removeFromCart = removeCartItem;
window.renderCartItems = renderCartItems;
window.addToCart = addToCart;

function updateCartTotals() {
  const cartList = getCart();
  let subtotal = 0;
  let totalQty = 0;

  cartList.forEach(item => {
    const rawPrice = item.price !== undefined ? item.price : item.unitPrice;
    const price = typeof rawPrice === 'number' 
                  ? rawPrice 
                  : parseFloat(String(rawPrice || 0).replace(/[^0-9.]/g, "")) || 0;
    const qty = Number(item.quantity || item.qty || 1);
    
    subtotal += price * qty;
    totalQty += qty;
  });

  const summaryQty = document.getElementById('summary-qty');
  const subtotalEl = document.getElementById('subtotal-amount');
  const totalEl = document.getElementById('total-amount');

  if (summaryQty) summaryQty.innerText = totalQty;
  if (subtotalEl) subtotalEl.innerText = `LKR ${subtotal.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  if (totalEl) totalEl.innerText = `LKR ${subtotal.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
}

function toggleCheckoutDelivery(isDelivery) {
  localStorage.setItem('isDeliveryChecked', JSON.stringify(isDelivery));
  renderCheckoutSummary();
}

function renderCheckoutSummary() {
  const checkoutListContainer = document.getElementById('checkout-items-list');
  const checkoutSubtotal = document.getElementById('checkout-subtotal');
  const checkoutDelivery = document.getElementById('checkout-delivery');
  const checkoutTotal = document.getElementById('checkout-total');

  const cart = getCart(); 
  if (!cart || cart.length === 0) return;

  const storedDelivery = JSON.parse(localStorage.getItem('isDeliveryChecked'));
  const isDeliveryChecked = storedDelivery !== null ? storedDelivery : true;

  const chkDelivery = document.getElementById('chk-delivery');
  const chkPickup = document.getElementById('chk-pickup');
  if (chkDelivery && chkPickup) {
    chkDelivery.checked = isDeliveryChecked;
    chkPickup.checked = !isDeliveryChecked;
  }

  const deliveryFee = isDeliveryChecked ? 2500 : 0;
  let subtotal = 0;
  if (checkoutListContainer) checkoutListContainer.innerHTML = '';

  cart.forEach(item => {
    const rawPrice = item.price !== undefined ? item.price : 0;
    const price = typeof rawPrice === 'number' 
                  ? rawPrice 
                  : parseFloat(String(rawPrice || 0).replace(/[^0-9.]/g, "")) || 0;
    const qty = Number(item.quantity || item.qty || 1);
    const itemTotal = price * qty;
    subtotal += itemTotal;

    if (checkoutListContainer) {
      checkoutListContainer.innerHTML += `
        <div class="checkout-item-row" style="display:flex; justify-content:space-between; margin-bottom: 8px;">
          <span>${item.name || item.title} (x${qty})</span>
          <span>LKR ${itemTotal.toLocaleString('en-US', {minimumFractionDigits: 2})}</span>
        </div>
      `;
    }
  });

  const grandTotal = subtotal + deliveryFee;

  if (checkoutSubtotal) checkoutSubtotal.textContent = `LKR ${subtotal.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  if (checkoutDelivery) checkoutDelivery.textContent = `LKR ${deliveryFee.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
  if (checkoutTotal) checkoutTotal.textContent = `LKR ${grandTotal.toLocaleString('en-US', {minimumFractionDigits: 2})}`;

  const addressSection = document.getElementById('address-section');
  const addressInput = document.getElementById('address');
  const cityInput = document.getElementById('city');

  if (!isDeliveryChecked) {
    if (addressSection) addressSection.style.display = 'none';
    if (addressInput) addressInput.removeAttribute('required');
    if (cityInput) cityInput.removeAttribute('required');
  } else {
    if (addressSection) addressSection.style.display = 'block';
    if (addressInput) addressInput.setAttribute('required', 'true');
    if (cityInput) cityInput.setAttribute('required', 'true');
  }
}

document.addEventListener("click", function (e) {
  const btn = e.target.closest(".add-to-cart-btn");
  if (!btn) return;

  e.preventDefault();
  e.stopPropagation();

  if (btn.classList.contains("processing")) return;
  btn.classList.add("processing");

  const card = btn.closest(".furniture-card");
  
  let rawName = btn.dataset.name || card?.querySelector("h4")?.innerText || "Furniture Item";
  let rawPrice = btn.dataset.price || card?.querySelector(".price")?.innerText || "0";
  let rawImage = btn.dataset.image || card?.querySelector("img")?.src || "";
  let rawCategory = btn.dataset.category || card?.getAttribute("data-category") || "Furniture";

  const productData = {
    _id: btn.dataset.id || undefined,
    name: rawName,
    price: rawPrice,
    category: rawCategory,
    imageUrl: rawImage
  };

  addToCart(productData);

  const originalHTML = btn.innerHTML;
  btn.innerHTML = '<i class="fa-solid fa-check"></i> Added!';
  btn.style.background = "#10b981";
  btn.style.color = "#ffffff";

  setTimeout(() => {
    btn.innerHTML = originalHTML;
    btn.style.background = "";
    btn.style.color = "";
    btn.classList.remove("processing");
  }, 1500);
});

function proceedToCheckout() {
  const token = localStorage.getItem("token");
  const cart = getCart();
  
  if (!cart || cart.length === 0) {
    showToast("Your Cart is empty!", "error");
    return;
  }

  if (!token) {
    showToast("Please login before the Checkout.", "info");
    openAuthModal();
    return;
  }

  window.location.href = 'checkout.html';
}

async function loadAnnouncements() {
  try {
    const trackContainer = document.getElementById('announcementTrack');
    if (!trackContainer) return;

    const response = await fetch(`${API_URL}/announcements`);
    if (!response.ok) return;

    const announcements = await response.json();

    if (announcements && announcements.length > 0) {
      trackContainer.innerHTML = announcements
        .map(item => `<span>${item.text}</span>`)
        .join('');
    }
  } catch (error) {
    console.error("Announcement Bar Error:", error);
  }
}

function filterByCategory(category, element) {
  const chips = document.querySelectorAll(".filter-chip");
  chips.forEach((chip) => chip.classList.remove("active"));
  if (element) element.classList.add("active");

  const selectedCategory = category.toLowerCase();
  const cards = document.querySelectorAll(".furniture-card");

  cards.forEach((card) => {
    const cardCat = (card.getAttribute("data-category") || "").toLowerCase();
    if (selectedCategory === "all" || cardCat === selectedCategory) {
      card.style.setProperty("display", "flex", "important");
    } else {
      card.style.setProperty("display", "none", "important");
    }
  });

  const blocks = document.querySelectorAll(".room-category-block");
  blocks.forEach((block) => {
    const secCategory = (block.getAttribute("data-sec-category") || "").toLowerCase();
    if (selectedCategory === "all" || secCategory === selectedCategory) {
      block.style.display = "block";
    } else {
      block.style.display = "none";
    }
  });
}

function openDrawerSearch() {
  const drawer = document.getElementById("drawerSearch");
  if (drawer) drawer.classList.add("active");
}

function closeDrawerSearch() {
  const drawer = document.getElementById("drawerSearch");
  if (drawer) drawer.classList.remove("active");
}

function suggestSearch() {
  const input = document.getElementById("drawerInput");
  const res = document.getElementById("searchResults");
  const cards = document.querySelectorAll(".furniture-card");

  if (!input || !res) return;

  // Search input එක ලබාගෙන trim සහ lowerCase කරගැනීම
  const val = input.value.toLowerCase().trim();

  // Search Input එක හිස් නම් drawer එකේ results මුලුමනින්ම clear කිරීම
  if (val === "") {
    res.innerHTML = "";
    return;
  }

  // Search Input එක කුඩා කොටස් වලට කඩා නොගෙන, මුළු වචනය එකවර සෙවීම (Exact String Matching)
  let matchedCards = [];

  cards.forEach((card) => {
    const title = card.querySelector("h4") ? card.querySelector("h4").innerText.toLowerCase() : "";
    const category = card.getAttribute("data-category") ? card.getAttribute("data-category").toLowerCase() : "";
    
    // සම්පූර්ණ Input එක Title එකේ හෝ Category එකේ තිබේදැයි බලයි
    if (title.includes(val) || category.includes(val)) {
      matchedCards.push(card);
    }
  });

  // Drawer එකේ ඇති පැරණි ප්‍රතිඵල ඉවත් කිරීම
  res.innerHTML = "";

  if (matchedCards.length > 0) {
    // 1. ගණන පෙන්වන Header එක
    const countText = document.createElement("p");
    countText.style.cssText = "color: #64748b; padding: 10px 0 5px 0; font-weight: 600; font-size: 0.9rem;";
    countText.innerText = `Found ${matchedCards.length} item(s)`;
    res.appendChild(countText);

    // 2. Horizontal Scroll සක්‍රිය වන Image Grid Container එක සෑදීම
    const gridContainer = document.createElement("div");
    gridContainer.className = "search-results-grid";

    // 3. සොයාගත් Cards වල Clone (පිටපතක්) Horizontal Bar එකට එකතු කිරීම
    matchedCards.forEach((card) => {
      const clonedCard = card.cloneNode(true);
      clonedCard.style.setProperty("display", "flex", "important");
      
      // Card එක Click කළ විට Original Modal එක Open වන ලෙස Event එක නැවත බද්ධ කිරීම
      clonedCard.addEventListener('click', (e) => {
        if (!e.target.closest('.add-to-cart-btn')) {
          // Card එකේ ඇති Product details ලබාගෙන Modal එක open කිරීම
          const title = clonedCard.querySelector("h4")?.innerText || "";
          const priceText = clonedCard.querySelector(".price")?.innerText || "0";
          const price = parseFloat(priceText.replace(/[^0-9.]/g, "")) || 0;
          const imageUrl = clonedCard.querySelector("img")?.src || "";
          const category = clonedCard.getAttribute("data-category") || "";

          openProductModal({
            name: title,
            price: price,
            imageUrl: imageUrl,
            category: category
          });
        }
      });

      gridContainer.appendChild(clonedCard);
    });

    res.appendChild(gridContainer);
  } else {
    // කිසිවක් හමු නොවූ විට
    res.innerHTML = `<p style="color: #ef4444; padding: 10px 0; font-weight: 600;">No items found matching "${input.value}"</p>`;
  }
}

function openProductPage(product) {
  localStorage.setItem("selectedProduct", JSON.stringify(product));
  window.location.href = "product-detail.html";
}

function toggleCategoryMore(button) {
  const categoryBlock = button.closest('.room-category-block');
  
  if (!categoryBlock) return;

  const grid = categoryBlock.querySelector('.furniture-item-grid');

  if (grid) {
    grid.classList.toggle('show-all');

    if (grid.classList.contains('show-all')) {
      button.innerHTML = 'View Less Items <i class="fa-solid fa-chevron-up"></i>';
      button.classList.add('expanded');
    } else {
      button.innerHTML = 'View More Items <i class="fa-solid fa-chevron-down"></i>';
      button.classList.remove('expanded');
    }
  }
}

function filterByQuickType(selectedCategory, element) {
  // Active class manage karne ke liye
  const allBlocks = document.querySelectorAll('.horizontal-grid .room-category-block');
  allBlocks.forEach(block => block.classList.remove('active'));
  if (element) element.classList.add('active');

  const targetCategory = selectedCategory.toLowerCase();
  const productCards = document.querySelectorAll('.furniture-card');

  productCards.forEach(card => {
    // Har product card ke data-category attribute ko check karein
    const cardCategory = (card.getAttribute('data-category') || '').toLowerCase();

    if (targetCategory === 'all' || cardCategory === targetCategory) {
      card.style.setProperty('display', 'flex', 'important');
    } else {
      card.style.setProperty('display', 'none', 'important');
    }
  });
}
// ================= QUICK CATEGORIES (built from database products) =================
// Each product can have a "quickCategory" (set in the admin panel). Products with the
// same quickCategory are grouped into one tile on the home page. Clicking a tile opens
// a big modal with every item in that group.

let quickCategoryGroups = {};

const QUICK_CATEGORY_ICONS = {
  beds: "fa-bed",
  chairs: "fa-chair",
  tables: "fa-table",
  sofa: "fa-couch",
  storage: "fa-box-archive",
  decorations: "fa-gem"
};

function escapeHTML(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getProductImageUrl(product) {
  let img = "";
  if (product.imageUrl && typeof product.imageUrl === "string" && product.imageUrl.trim() !== "") {
    img = product.imageUrl.trim();
  } else if (Array.isArray(product.images) && product.images[0]) {
    img = String(product.images[0]).trim();
  }
  if (!img) return "https://via.placeholder.com/300";
  img = img.replace(/\\/g, "/");
  if (!/^(https?:|data:image)/i.test(img)) {
    try {
      img = new URL(img, API_URL.replace(/\/api\/?$/, "")).href;
    } catch (err) {
      img = "https://via.placeholder.com/300";
    }
  }
  return img;
}

function renderQuickCategories(products) {
  const grid = document.getElementById("quickCategoryGrid");
  if (!grid) return;

  quickCategoryGroups = {};
  products.forEach(product => {
    const name = (product.quickCategory || "").trim();
    if (!name) return;
    const key = name.toLowerCase();
    if (!quickCategoryGroups[key]) quickCategoryGroups[key] = { name: name, items: [] };
    quickCategoryGroups[key].items.push(product);
  });

  const keys = Object.keys(quickCategoryGroups).sort();
  if (keys.length === 0) {
    grid.innerHTML = '<p class="quick-cat-empty">Categories will appear here once items are added.</p>';
    return;
  }

  grid.innerHTML = "";
  keys.forEach(key => {
    const group = quickCategoryGroups[key];
    const icon = QUICK_CATEGORY_ICONS[key] || "fa-tag";
    const count = group.items.length;

    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "quick-cat-tile";
    tile.innerHTML = `
      <div class="quick-cat-img-wrap">
        <img src="${escapeHTML(getProductImageUrl(group.items[0]))}" alt="${escapeHTML(group.name)}" loading="lazy"
             onerror="this.onerror=null;this.src='https://via.placeholder.com/300';">
      </div>
      <div class="quick-cat-name"><i class="fa-solid ${icon}"></i><span>${escapeHTML(group.name)}</span></div>
      <div class="quick-cat-count">${count} item${count === 1 ? "" : "s"}</div>
    `;
    tile.addEventListener("click", () => openQuickCategoryModal(key));
    grid.appendChild(tile);
  });
}

function openQuickCategoryModal(key) {
  const group = quickCategoryGroups[key];
  const modal = document.getElementById("quickCategoryModal");
  const list = document.getElementById("quickCategoryItems");
  const title = document.getElementById("quickCategoryTitle");
  if (!group || !modal || !list) return;

  title.textContent = `${group.name} (${group.items.length})`;
  list.innerHTML = "";

  group.items.forEach(product => {
    const image = getProductImageUrl(product);
    const hasDiscount = product.discountPrice && Number(product.discountPrice) > 0;
    const displayPrice = hasDiscount ? product.discountPrice : product.price;

    const item = document.createElement("div");
    item.className = "quick-cat-item";
    item.innerHTML = `
      <img src="${escapeHTML(image)}" alt="${escapeHTML(product.name)}" loading="lazy"
           onerror="this.onerror=null;this.src='https://via.placeholder.com/300';">
      <div class="quick-cat-item-info">
        <h4>${escapeHTML(product.name)}</h4>
        <div class="price-container">
          ${hasDiscount ? `<span class="price-strike" style="text-decoration:line-through; color:#888; font-size:0.85rem; margin-right:5px;">LKR ${Number(product.price).toLocaleString()}</span>` : ""}
          <span class="price">LKR ${Number(displayPrice).toLocaleString()}</span>
        </div>
        <button class="btn add-to-cart-btn"
                data-id="${escapeHTML(product._id)}"
                data-name="${escapeHTML(product.name)}"
                data-price="${escapeHTML(displayPrice)}"
                data-image="${escapeHTML(image)}"
                data-category="${escapeHTML(product.category || "Furniture")}">
          <i class="fa-solid fa-cart-shopping"></i> Add to Cart
        </button>
      </div>
    `;
    // Clicking the photo opens the normal product details popup
    item.querySelector("img").addEventListener("click", () => {
      closeQuickCategoryModal();
      openProductModal(product);
    });
    list.appendChild(item);
  });

  modal.classList.remove("hidden");
  document.body.classList.add("quick-cat-open");
  const closeBtn = modal.querySelector(".quick-cat-close");
  if (closeBtn) closeBtn.focus();
}

function closeQuickCategoryModal() {
  const modal = document.getElementById("quickCategoryModal");
  if (!modal) return;
  modal.classList.add("hidden");
  document.body.classList.remove("quick-cat-open");
}

window.openQuickCategoryModal = openQuickCategoryModal;
window.closeQuickCategoryModal = closeQuickCategoryModal;

// Close by clicking outside the box
document.addEventListener("click", (e) => {
  if (e.target && e.target.id === "quickCategoryModal") closeQuickCategoryModal();
});

// Close with the Esc key
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const modal = document.getElementById("quickCategoryModal");
    if (modal && !modal.classList.contains("hidden")) closeQuickCategoryModal();
  }
});
