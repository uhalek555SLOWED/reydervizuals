import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";

// Firebase configuration for ReyderVizuals.
const firebaseConfig = {
  apiKey: "AIzaSyCNCEm1YaNbwiFZpJ2tXHACcQ4mR6gAgX0",
  authDomain: "reydercompany.firebaseapp.com",
  projectId: "reydercompany",
  storageBucket: "reydercompany.firebasestorage.app",
  messagingSenderId: "3545310937",
  appId: "1:3545310937:web:ec1b0cc6f345b4318600c8",
  measurementId: "G-7HSD0H0PP0"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("nav");
menuToggle?.addEventListener("click", () => nav?.classList.toggle("open"));
nav?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => nav.classList.remove("open")));

const modal = document.getElementById("loginModal");
const loginTab = document.getElementById("showLogin");
const registerTab = document.getElementById("showRegister");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const authMessage = document.getElementById("authMessage");
const authProfile = document.getElementById("authProfile");
const accountDashboard = document.getElementById("accountDashboard");
const loginOpen = document.getElementById("loginOpen");

const openModal = () => {
  modal?.classList.add("open");
  modal?.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
};
const closeModal = () => {
  modal?.classList.remove("open");
  modal?.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
};

loginOpen?.addEventListener("click", () => {
  openModal();
  if (auth.currentUser) renderUser(auth.currentUser);
  else setMode("login");
});
document.getElementById("loginClose")?.addEventListener("click", closeModal);
modal?.addEventListener("click", event => {
  if (event.target === modal) closeModal();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

function setMode(mode) {
  const isRegister = mode === "register";
  if (loginForm) loginForm.hidden = isRegister;
  if (registerForm) registerForm.hidden = !isRegister;
  loginTab?.classList.toggle("active", !isRegister);
  registerTab?.classList.toggle("active", isRegister);
  if (authTitle) authTitle.textContent = isRegister ? "Создай аккаунт" : "С возвращением";
  if (authSubtitle) {
    authSubtitle.textContent = isRegister
      ? "Зарегистрируйся, чтобы получить личный кабинет."
      : "Войди в свой аккаунт ReyderVizuals.";
  }
  if (authMessage) {
    authMessage.textContent = "";
    authMessage.className = "auth-message";
  }
}

loginTab?.addEventListener("click", () => setMode("login"));
registerTab?.addEventListener("click", () => setMode("register"));

function showMessage(message, type = "error") {
  if (!authMessage) return;
  authMessage.textContent = message;
  authMessage.className = "auth-message" + (type === "success" ? " success" : "");
}

function readableAuthError(error) {
  const messages = {
    "auth/email-already-in-use": "Этот email уже зарегистрирован. Попробуй войти.",
    "auth/invalid-email": "Проверь правильность email.",
    "auth/weak-password": "Пароль слишком простой. Используй не менее 10 символов.",
    "auth/user-not-found": "Аккаунт с таким email не найден.",
    "auth/wrong-password": "Неверный email или пароль.",
    "auth/invalid-credential": "Неверный email или пароль.",
    "auth/too-many-requests": "Слишком много попыток. Попробуй немного позже.",
    "auth/network-request-failed": "Нет соединения с Firebase. Проверь интернет.",
    "auth/operation-not-allowed": "В Firebase ещё не включён вход по Email/Password."
  };
  return messages[error?.code] || "Не удалось выполнить действие. Проверь данные и попробуй снова.";
}

function renderUser(user) {
  if (user) {
    const nickname = user.displayName || (user.email ? user.email.split("@")[0] : "Пользователь");
    if (loginForm) loginForm.hidden = true;
    if (registerForm) registerForm.hidden = true;
    if (loginTab) loginTab.hidden = true;
    if (registerTab) registerTab.hidden = true;
    if (authTitle) authTitle.textContent = "Твой аккаунт";
    if (authSubtitle) authSubtitle.textContent = "Добро пожаловать в ReyderVizuals.";
    const profileNickname = document.getElementById("profileNickname");
    const profileEmail = document.getElementById("profileEmail");
    if (profileNickname) profileNickname.textContent = nickname;
    if (profileEmail) profileEmail.textContent = user.email || "";
    if (authProfile) authProfile.hidden = true;
    if (accountDashboard) accountDashboard.hidden = false;
    const nicknameEdit = document.getElementById("nicknameEdit");
    if (nicknameEdit && document.activeElement !== nicknameEdit) nicknameEdit.value = nickname;
    if (loginOpen) loginOpen.textContent = "Мой аккаунт";
  } else {
    if (authProfile) authProfile.hidden = true;
    if (accountDashboard) accountDashboard.hidden = true;
    if (loginTab) loginTab.hidden = false;
    if (registerTab) registerTab.hidden = false;
    if (loginOpen) loginOpen.textContent = "Войти";
    setMode("login");
  }
}

loginForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type="submit"]');
  if (button) button.disabled = true;

  try {
    const form = new FormData(loginForm);
    await signInWithEmailAndPassword(
      auth,
      String(form.get("email")).trim(),
      String(form.get("password"))
    );
    showMessage("Ты успешно вошёл в аккаунт.", "success");
  } catch (error) {
    showMessage(readableAuthError(error));
  } finally {
    if (button) button.disabled = false;
  }
});

registerForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = new FormData(registerForm);
  const nickname = String(form.get("nickname")).trim();
  const email = String(form.get("email")).trim();
  const password = String(form.get("password"));
  const confirmPassword = String(form.get("confirmPassword"));

  if (nickname.length < 3 || nickname.length > 20) {
    showMessage("Никнейм должен содержать от 3 до 20 символов.");
    return;
  }
  if (password !== confirmPassword) {
    showMessage("Пароли не совпадают.");
    return;
  }
  if (password.length < 10) {
    showMessage("Пароль должен содержать не менее 10 символов.");
    return;
  }

  const button = registerForm.querySelector('button[type="submit"]');
  if (button) button.disabled = true;

  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: nickname });
    renderUser(credential.user);
    registerForm.reset();
    showMessage("Аккаунт ReyderVizuals успешно создан.", "success");
  } catch (error) {
    showMessage(readableAuthError(error));
  } finally {
    if (button) button.disabled = false;
  }
});

document.getElementById("logoutButton")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    showMessage("Ты вышел из аккаунта.", "success");
  } catch (error) {
    showMessage(readableAuthError(error));
  }
});

// Firebase restores the signed-in user automatically when the page is reopened.
onAuthStateChanged(auth, user => renderUser(user));

const toast = document.getElementById("toast");
let toastTimer;
function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}
document.getElementById("downloadButton")?.addEventListener("click", () => {
  showToast("Установщик пока готовится к публикации.");
});

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!reduceMotion && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".feature-card, .version-card, .price-card, .download-card").forEach(el => {
    el.classList.add("reveal");
    observer.observe(el);
  });
}


// Account profile editing.
document.getElementById("profileEditForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const nickname = String(new FormData(event.currentTarget).get("nickname") || "").trim();
  if (nickname.length < 3 || nickname.length > 20) {
    showMessage("Никнейм должен содержать от 3 до 20 символов.");
    return;
  }
  try {
    if (!auth.currentUser) throw new Error("no-user");
    await updateProfile(auth.currentUser, { displayName: nickname });
    renderUser(auth.currentUser);
    showMessage("Никнейм успешно обновлён.", "success");
  } catch (error) {
    showMessage("Не удалось обновить никнейм. Попробуй войти снова.");
  }
});

// Appearance preferences are saved locally in this browser.
const themeSetting = document.getElementById("themeSetting");
const fontSizeSetting = document.getElementById("fontSizeSetting");
const fontSizeValue = document.getElementById("fontSizeValue");
function applyAppearance() {
  const theme = localStorage.getItem("rv-theme") || "dark";
  const scale = Number(localStorage.getItem("rv-font-scale") || 100);
  const resolvedTheme = theme === "system"
    ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
    : theme;
  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.style.setProperty("--rv-text-scale", String(scale / 100));
  if (themeSetting) themeSetting.value = theme;
  if (fontSizeSetting) fontSizeSetting.value = String(scale);
  if (fontSizeValue) fontSizeValue.textContent = scale + "%";
}
themeSetting?.addEventListener("change", () => {
  localStorage.setItem("rv-theme", themeSetting.value);
  applyAppearance();
});
fontSizeSetting?.addEventListener("input", () => {
  localStorage.setItem("rv-font-scale", fontSizeSetting.value);
  applyAppearance();
});
applyAppearance();
