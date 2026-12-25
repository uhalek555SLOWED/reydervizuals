const menuToggle = document.getElementById('menuToggle');
const nav = document.getElementById('nav');
menuToggle?.addEventListener('click', () => nav.classList.toggle('open'));
nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => nav.classList.remove('open')));

const modal = document.getElementById('loginModal');
const loginTab = document.getElementById('showLogin');
const registerTab = document.getElementById('showRegister');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const authTitle = document.getElementById('authTitle');
const authSubtitle = document.getElementById('authSubtitle');
const authMessage = document.getElementById('authMessage');
const authProfile = document.getElementById('authProfile');
const loginOpen = document.getElementById('loginOpen');
let currentUser = null;

const openModal = () => { modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); document.body.classList.add('modal-open'); };
const closeModal = () => { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); document.body.classList.remove('modal-open'); };
loginOpen?.addEventListener('click', openModal);
document.getElementById('loginClose')?.addEventListener('click', closeModal);
modal?.addEventListener('click', event => { if (event.target === modal) closeModal(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });

function setMode(mode) {
  const isRegister = mode === 'register';
  loginForm.hidden = isRegister;
  registerForm.hidden = !isRegister;
  loginTab.classList.toggle('active', !isRegister);
  registerTab.classList.toggle('active', isRegister);
  authTitle.textContent = isRegister ? 'Создай аккаунт' : 'С возвращением';
  authSubtitle.textContent = isRegister ? 'Зарегистрируйся, чтобы получить личный кабинет.' : 'Войди в свой аккаунт ReyderVizuals.';
  authMessage.textContent = '';
  authMessage.className = 'auth-message';
}
loginTab?.addEventListener('click', () => setMode('login'));
registerTab?.addEventListener('click', () => setMode('register'));

function showMessage(message, type = 'error') {
  authMessage.textContent = message;
  authMessage.className = `auth-message ${type}`;
}
async function api(path, payload) {
  const response = await fetch(path, {
    method: payload ? 'POST' : 'GET',
    headers: payload ? { 'Content-Type': 'application/json' } : {},
    credentials: 'same-origin',
    body: payload ? JSON.stringify(payload) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос.');
  return data;
}
function renderUser(user) {
  currentUser = user;
  if (user) {
    loginForm.hidden = true;
    registerForm.hidden = true;
    loginTab.hidden = true;
    registerTab.hidden = true;
    authTitle.textContent = 'Твой аккаунт';
    authSubtitle.textContent = 'Добро пожаловать в ReyderVizuals.';
    document.getElementById('profileNickname').textContent = user.nickname;
    document.getElementById('profileEmail').textContent = user.email;
    authProfile.hidden = false;
    loginOpen.textContent = user.nickname;
    showMessage('Ты вошёл в аккаунт.', 'success');
  } else {
    authProfile.hidden = true;
    loginTab.hidden = false;
    registerTab.hidden = false;
    loginOpen.textContent = 'Войти';
    setMode('login');
  }
}

loginForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const form = new FormData(loginForm);
    const result = await api('/api/auth/login', { email: form.get('email'), password: form.get('password') });
    renderUser(result.user);
    showMessage(result.message, 'success');
  } catch (error) { showMessage(error.message); }
  finally { button.disabled = false; }
});

registerForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(registerForm);
  const password = String(form.get('password'));
  if (password !== String(form.get('confirmPassword'))) return showMessage('Пароли не совпадают.');
  const button = registerForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const result = await api('/api/auth/register', { nickname: form.get('nickname'), email: form.get('email'), password });
    renderUser(result.user);
    showMessage(result.message, 'success');
    registerForm.reset();
  } catch (error) { showMessage(error.message); }
  finally { button.disabled = false; }
});

document.getElementById('logoutButton')?.addEventListener('click', async () => {
  try { await api('/api/auth/logout', {}); renderUser(null); showMessage('Ты вышел из аккаунта.', 'success'); }
  catch (error) { showMessage(error.message); }
});

api('/api/auth/me').then(data => { if (data.user) renderUser(data.user); }).catch(() => {});

const toast = document.getElementById('toast');
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}
document.getElementById('downloadButton')?.addEventListener('click', () => showToast('Установщик пока готовится к публикации.'));

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduceMotion && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.feature-card, .version-card, .price-card, .download-card').forEach(el => {
    el.classList.add('reveal');
    observer.observe(el);
  });
}
