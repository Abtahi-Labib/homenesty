/* ================================================
   HomeNesty — Dynamic Frontend JavaScript
   Connects to Node.js / Express API
   ================================================ */

const API = '';  // Same-origin
let currentFilter = 'all';
let currentSearch = '';
let pendingRegisterEmail = '';
let authToken = localStorage.getItem('hn_token') || null;
let currentUser = JSON.parse(localStorage.getItem('hn_user') || 'null');

/* ── ICONS BY CATEGORY ── */
const ICONS = { student: '🎓', family: '🏠', bachelor: '🏢', jobholder: '💼' };
const CAT_LABELS = { student: 'Student', family: 'Family', bachelor: 'Bachelor', jobholder: 'Job Holder' };

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', () => {
  updateNavForAuth();
  loadProperties();
});

/* ── API HELPER ── */
async function apiFetch(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  const res = await fetch(API + url, { ...options, headers });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

/* ── LOAD PROPERTIES ── */
async function loadProperties(category = 'all', search = '') {
  const grid = document.getElementById('listingsGrid');
  grid.innerHTML = `
    <div class="skeleton"></div>
    <div class="skeleton"></div>
    <div class="skeleton"></div>
    <div class="skeleton"></div>
    <div class="skeleton"></div>
    <div class="skeleton"></div>
  `;

  let url = '/api/properties?';
  if (category && category !== 'all') url += `category=${category}&`;
  if (search) url += `search=${encodeURIComponent(search)}&`;

  try {
    const { ok, data } = await apiFetch(url);
    if (!ok) throw new Error(data.message);
    renderProperties(data.properties);
    document.getElementById('totalCount').textContent = data.count || data.properties.length;
  } catch (err) {
    console.error('Load properties error:', err);
    grid.innerHTML = `<div class="empty"><div class="icon">⚠️</div><p>Could not load listings. Please try again.</p></div>`;
  }
}

/* ── RENDER PROPERTY CARDS ── */
function renderProperties(properties) {
  const grid = document.getElementById('listingsGrid');
  if (!properties || properties.length === 0) {
    grid.innerHTML = `<div class="empty"><div class="icon">🏚️</div><p>No properties found matching your criteria.</p></div>`;
    return;
  }

  grid.innerHTML = properties.map(p => `
    <div class="card" onclick="openDetail('${p._id}')">
      <div class="card-img">${ICONS[p.category] || '🏠'}</div>
      <div class="card-body">
        <div class="card-tags">
          <span class="tag tag-${p.category}">${CAT_LABELS[p.category] || p.category}</span>
          ${p.rooms ? `<span class="tag" style="background:#f0f0f0;color:#555">${p.rooms} Room${p.rooms > 1 ? 's' : ''}</span>` : ''}
        </div>
        <h3>${escHtml(p.title)}</h3>
        <div class="card-location">📍 ${escHtml(p.location)}</div>
        <div class="card-footer">
          <div class="price">৳${Number(p.rent).toLocaleString()} <small>/month</small></div>
          <button class="btn btn-sm btn-primary" onclick="event.stopPropagation();openDetail('${p._id}')">View Details</button>
        </div>
      </div>
    </div>
  `).join('');
}

/* ── FILTER ── */
function filterBy(category, btn) {
  currentFilter = category;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  loadProperties(category, currentSearch);
}

/* ── SEARCH ── */
function handleSearch() {
  currentSearch = document.getElementById('searchInput').value.trim();
  loadProperties(currentFilter, currentSearch);
}

function scrollToListings() {
  document.getElementById('listings-section').scrollIntoView({ behavior: 'smooth' });
}

/* ── OPEN PROPERTY DETAIL ── */
async function openDetail(id) {
  try {
    const { ok, data } = await apiFetch(`/api/properties/${id}`);
    if (!ok) throw new Error(data.message);
    const p = data.property;

    document.getElementById('detailIcon').textContent = ICONS[p.category] || '🏠';
    document.getElementById('detailTitle').textContent = p.title;
    document.getElementById('detailPrice').textContent = `৳${Number(p.rent).toLocaleString()} / month`;
    document.getElementById('detailLocation').textContent = p.location;
    document.getElementById('detailRooms').textContent = p.rooms ? `${p.rooms} Room${p.rooms > 1 ? 's' : ''}` : 'N/A';
    document.getElementById('detailCategory').textContent = CAT_LABELS[p.category] || p.category;
    document.getElementById('detailDesc').textContent = p.description || 'No description provided.';
    document.getElementById('detailPhone').textContent = p.landlordPhone;
    document.getElementById('detailEmail').textContent = p.landlordEmail || 'Not provided';
    document.getElementById('detailLandlord').textContent = p.landlordName;

    const mapEl = document.getElementById('detailMapLink');
    if (p.mapLink) {
      mapEl.href = p.mapLink;
      mapEl.style.display = 'inline-flex';
    } else {
      mapEl.style.display = 'none';
    }

    openModal('detailModal');
  } catch (err) {
    showToast('Could not load property details.', 'error');
  }
}

/* ── ADD PROPERTY ── */
function openAddProperty() {
  openModal('addModal');
}

async function addProperty() {
  const btn = document.getElementById('submitPropertyBtn');
  const title = document.getElementById('title').value.trim();
  const location = document.getElementById('location').value.trim();
  const rent = document.getElementById('rent').value.trim();
  const rooms = document.getElementById('rooms').value.trim();
  const category = document.getElementById('category').value;
  const description = document.getElementById('description').value.trim();
  const landlordName = document.getElementById('landlordName').value.trim();
  const landlordPhone = document.getElementById('landlordPhone').value.trim();
  const landlordEmail = document.getElementById('landlordEmail').value.trim();
  const mapLink = document.getElementById('mapLink').value.trim();

  if (!title || !location || !rent || !category || !landlordName || !landlordPhone) {
    showToast('Please fill all required fields marked with *', 'error');
    return;
  }

  setLoading(btn, true, 'Publishing...');

  try {
    const { ok, data } = await apiFetch('/api/properties', {
      method: 'POST',
      body: JSON.stringify({ title, location, rent, rooms, category, description, landlordName, landlordPhone, landlordEmail, mapLink })
    });

    if (!ok) throw new Error(data.message);

    showToast('🎉 Property listed successfully!', 'success');
    closeModal('addModal');
    clearAddForm();
    loadProperties(currentFilter, currentSearch);
  } catch (err) {
    showToast(err.message || 'Failed to add property.', 'error');
  } finally {
    setLoading(btn, false, 'Publish Property Listing');
  }
}

function clearAddForm() {
  ['title','location','rent','rooms','category','description','landlordName','landlordPhone','landlordEmail','mapLink']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
}

/* ── AUTH: LOGIN ── */
async function handleLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPass').value;
  const role = document.getElementById('loginRole').value;
  const btn = document.querySelector('#loginPanel .btn-success');

  if (!email || !password) {
    showToast('Please enter email and password.', 'error');
    return;
  }

  setLoading(btn, true, 'Logging in...');

  try {
    const { ok, data } = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role })
    });

    if (!ok) throw new Error(data.message);

    authToken = data.token;
    currentUser = data.user;
    localStorage.setItem('hn_token', authToken);
    localStorage.setItem('hn_user', JSON.stringify(currentUser));

    showToast(`✅ ${data.message}`, 'success');
    closeModal('authModal');
    updateNavForAuth();
  } catch (err) {
    showToast(err.message || 'Login failed.', 'error');
  } finally {
    setLoading(btn, false, 'Log In');
  }
}

/* ── AUTH: REGISTER ── */
async function handleRegister() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const password = document.getElementById('regPass').value;
  const password2 = document.getElementById('regPass2').value;
  const role = document.getElementById('regRole').value;
  const btn = document.querySelector('#registerStep1 .btn-success');

  if (!name || !email || !phone || !password) {
    showToast('Please fill all required fields.', 'error');
    return;
  }
  if (password !== password2) {
    showToast('Passwords do not match.', 'error');
    return;
  }
  if (password.length < 6) {
    showToast('Password must be at least 6 characters.', 'error');
    return;
  }

  setLoading(btn, true, 'Sending OTP...');

  try {
    const { ok, data } = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, phone, password, role })
    });

    if (!ok) throw new Error(data.message);

    pendingRegisterEmail = email;
    document.getElementById('verifyEmailDisplay').textContent = email;

    // Show dev OTP hint if available
    if (data.devOtp) {
      const hint = document.getElementById('devOtpHint');
      hint.textContent = `🔧 Dev OTP: ${data.devOtp}`;
      hint.style.display = 'block';
    }

    document.getElementById('registerStep1').style.display = 'none';
    document.getElementById('registerStep2').style.display = 'block';
    showToast('OTP sent! Check your phone.', 'info');
  } catch (err) {
    showToast(err.message || 'Registration failed.', 'error');
  } finally {
    setLoading(btn, false, 'Create Account & Verify');
  }
}

/* ── AUTH: VERIFY OTP ── */
async function verifyOTP() {
  const otp = document.getElementById('otpInput').value.trim();
  const btn = document.querySelector('#registerStep2 .btn-success');

  if (!otp || otp.length !== 6) {
    showToast('Please enter the 6-digit OTP.', 'error');
    return;
  }

  setLoading(btn, true, 'Verifying...');

  try {
    const { ok, data } = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email: pendingRegisterEmail, otp })
    });

    if (!ok) throw new Error(data.message);

    authToken = data.token;
    currentUser = data.user;
    localStorage.setItem('hn_token', authToken);
    localStorage.setItem('hn_user', JSON.stringify(currentUser));

    showToast(`🎉 ${data.message}`, 'success');
    closeModal('authModal');
    updateNavForAuth();
    resetRegisterForm();
  } catch (err) {
    showToast(err.message || 'OTP verification failed.', 'error');
  } finally {
    setLoading(btn, false, 'Verify & Complete Registration');
  }
}

/* ── AUTH: RESEND OTP ── */
async function resendOTP() {
  if (!pendingRegisterEmail) return;
  try {
    const { ok, data } = await apiFetch('/api/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email: pendingRegisterEmail })
    });
    if (data.devOtp) {
      const hint = document.getElementById('devOtpHint');
      hint.textContent = `🔧 Dev OTP: ${data.devOtp}`;
      hint.style.display = 'block';
    }
    showToast(ok ? 'OTP resent!' : data.message, ok ? 'success' : 'error');
  } catch {
    showToast('Failed to resend OTP.', 'error');
  }
}

/* ── LOGOUT ── */
function logout() {
  authToken = null;
  currentUser = null;
  localStorage.removeItem('hn_token');
  localStorage.removeItem('hn_user');
  updateNavForAuth();
  showToast('Logged out successfully.', 'info');
}

/* ── UPDATE NAV ── */
function updateNavForAuth() {
  const navActions = document.getElementById('navActions');
  if (currentUser) {
    navActions.innerHTML = `
      <div class="user-info">
        <span>👤 ${escHtml(currentUser.name)}</span>
        <button class="logout-btn" onclick="logout()">Logout</button>
      </div>
    `;
  } else {
    navActions.innerHTML = `
      <button class="btn btn-outline" onclick="openAuth('login')">Log In</button>
      <button class="btn btn-primary" onclick="openAuth('register')">Sign Up</button>
    `;
  }
}

/* ── MODAL HELPERS ── */
function openModal(id) {
  document.getElementById(id).classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  document.body.style.overflow = '';
}
function closeIfBg(event, id) {
  if (event.target === document.getElementById(id)) closeModal(id);
}
function openAuth(tab) {
  switchAuth(tab);
  openModal('authModal');
}
function switchAuth(tab) {
  document.getElementById('loginPanel').classList.toggle('active', tab === 'login');
  document.getElementById('registerPanel').classList.toggle('active', tab === 'register');
  document.getElementById('loginTab').classList.toggle('active', tab === 'login');
  document.getElementById('registerTab').classList.toggle('active', tab === 'register');
}

function resetRegisterForm() {
  document.getElementById('registerStep1').style.display = 'block';
  document.getElementById('registerStep2').style.display = 'none';
  document.getElementById('otpInput').value = '';
  ['regName','regEmail','regPhone','regPass','regPass2'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
}

/* ── TOAST NOTIFICATIONS ── */
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(100%)'; toast.style.transition = 'all 0.3s'; setTimeout(() => toast.remove(), 300); }, 3000);
}

/* ── LOADING STATE ── */
function setLoading(btn, loading, text) {
  btn.disabled = loading;
  btn.innerHTML = loading ? `<span class="loading-spinner"></span>${text}` : text;
}

/* ── SANITIZE ── */
function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}