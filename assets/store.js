window.StaffStore = (function () {
  'use strict';

  const KEYS = {
    session: 'vniim.work.session',
    statuses: 'vniim.work.statuses',
    supportStatuses: 'vniim.work.supportStatuses'
  };
  const ATTEMPTS_KEY = 'vniim.work.loginAttempts';
  const SESSION_TTL = 12 * 60 * 60 * 1000;
  const STATUSES = ['received', 'in_progress', 'done'];
  const SUPPORT_STATUSES = ['new', 'closed'];
  const ACCOUNT = STAFF_ACCOUNT;

  const LOGIN_MAX_ATTEMPTS = 5;
  const LOGIN_LOCK_MS = 60 * 1000;

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  // пароль

  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  // сравнение без раннего выхода, чтобы не подсказывать хэш по времени ответа
  function timingSafeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  async function deriveHash(password, salt, iterations) {
    const key = await window.crypto.subtle.importKey(
      'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']
    );
    const bits = await window.crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(salt), iterations }, key, 256
    );
    return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function verifyPassword(password) {
    const record = ACCOUNT.password;
    if (!record || record.alg !== 'pbkdf2-sha256') return false;
    const hash = await deriveHash(password, record.salt, record.iterations);
    return timingSafeEqual(hash, record.hash);
  }

  // защита входа

  function readAttempts() {
    try {
      return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  function writeAttempts(value) {
    try { localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(value)); } catch { /* необязательное */ }
  }

  function lockLeft(login) {
    const rec = readAttempts()[login];
    if (!rec || !rec.until) return 0;
    const left = Number(rec.until) - Date.now();
    return left > 0 ? left : 0;
  }

  function noteFailure(login) {
    const all = readAttempts();
    const rec = all[login] || { count: 0, until: 0 };
    rec.count = Number(rec.count || 0) + 1;
    if (rec.count >= LOGIN_MAX_ATTEMPTS) {
      rec.until = Date.now() + LOGIN_LOCK_MS;
      rec.count = 0;
    }
    all[login] = rec;
    const now = Date.now();
    Object.keys(all).forEach((key) => {
      if (all[key].until && all[key].until < now - 24 * 60 * 60 * 1000) delete all[key];
    });
    writeAttempts(all);
  }

  function clearFailures(login) {
    const all = readAttempts();
    if (all[login]) {
      delete all[login];
      writeAttempts(all);
    }
  }

  async function login(loginValue, password) {
    const login = String(loginValue || '').trim().toLowerCase();
    if (!login || !password) return { ok: false, error: 'Укажите логин и пароль.' };

    const locked = lockLeft(login);
    if (locked > 0) {
      return { ok: false, error: 'Слишком много попыток входа. Повторите через ' + Math.ceil(locked / 1000) + ' с.' };
    }
    if (!window.crypto || !window.crypto.subtle) {
      return { ok: false, error: 'Браузер не поддерживает защищённую проверку пароля. Обновите браузер.' };
    }

    const passwordOk = login === ACCOUNT.login && await verifyPassword(String(password));
    if (!passwordOk) {
      noteFailure(login);
      return { ok: false, error: 'Неверный логин или пароль.' };
    }
    clearFailures(login);

    const session = { login: ACCOUNT.login, until: Date.now() + SESSION_TTL };
    if (!write(KEYS.session, session)) {
      return { ok: false, error: 'Не удалось сохранить сессию: браузер запретил localStorage.' };
    }
    return { ok: true };
  }

  function logout() {
    localStorage.removeItem(KEYS.session);
  }

  function me() {
    const session = read(KEYS.session, null);
    if (!session || !session.until || session.until < Date.now()) {
      if (session) localStorage.removeItem(KEYS.session);
      return null;
    }
    if (session.login !== ACCOUNT.login) return null;
    return { login: ACCOUNT.login, name: ACCOUNT.name, role: ACCOUNT.role };
  }

  // заявки и статус

  function overrides() {
    const map = read(KEYS.statuses, {});
    return map && typeof map === 'object' ? map : {};
  }

  function orders() {
    const map = overrides();
    return INCOMING_ORDERS
      .map((order) => {
        const override = map[order.id];
        const status = override && STATUSES.includes(override.status) ? override.status : order.status;
        const siCount = order.items.reduce((sum, item) => sum + item.serials.length, 0);
        const total = order.items.reduce((sum, item) => sum + item.serials.length * item.unitPrice, 0);
        return Object.assign({}, order, {
          status,
          statusAt: override && STATUSES.includes(override.status) ? override.at : null,
          siCount,
          total
        });
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  function setStatus(orderId, status) {
    if (!STATUSES.includes(status)) return { ok: false, error: 'Неизвестный статус заявки.' };
    if (!INCOMING_ORDERS.some((order) => order.id === orderId)) {
      return { ok: false, error: 'Заявка не найдена.' };
    }
    const map = overrides();
    map[orderId] = { status, at: new Date().toISOString() };
    if (!write(KEYS.statuses, map)) {
      return { ok: false, error: 'Не удалось сохранить статус: браузер запретил localStorage.' };
    }
    return { ok: true };
  }

  function supportRequests() {
    const map = read(KEYS.supportStatuses, {});
    const overrides = map && typeof map === 'object' ? map : {};
    return INCOMING_SUPPORT
      .map((ticket) => {
        const override = overrides[ticket.id];
        const status = override && SUPPORT_STATUSES.includes(override.status) ? override.status : ticket.status;
        return Object.assign({}, ticket, {
          status,
          statusAt: override && SUPPORT_STATUSES.includes(override.status) ? override.at : null
        });
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  function setSupportStatus(ticketId, status) {
    if (!SUPPORT_STATUSES.includes(status)) return { ok: false, error: 'Неизвестный статус обращения.' };
    if (!INCOMING_SUPPORT.some((ticket) => ticket.id === ticketId)) {
      return { ok: false, error: 'Обращение не найдено.' };
    }
    const map = read(KEYS.supportStatuses, {});
    const overrides = map && typeof map === 'object' ? map : {};
    overrides[ticketId] = { status, at: new Date().toISOString() };
    if (!write(KEYS.supportStatuses, overrides)) {
      return { ok: false, error: 'Не удалось сохранить статус: браузер запретил localStorage.' };
    }
    return { ok: true };
  }

  function stats(list) {
    const counts = { total: list.length, received: 0, in_progress: 0, done: 0 };
    list.forEach((order) => { if (counts[order.status] != null) counts[order.status] += 1; });
    return counts;
  }

  return {
    statuses: STATUSES,
    supportStatuses: SUPPORT_STATUSES,
    login,
    logout,
    me,
    orders,
    setStatus,
    supportRequests,
    setSupportStatus,
    stats
  };
})();
