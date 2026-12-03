(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const form = $('loginForm');
  const loginInput = $('login');
  const passwordInput = $('password');
  const submitBtn = $('submitBtn');
  const msg = $('msg');

  function showMsg(text) {
    msg.innerHTML = '';
    if (!text) return;
    const box = document.createElement('div');
    box.className = 'form-error';
    box.textContent = text;
    msg.appendChild(box);
  }

  [loginInput, passwordInput].forEach((input) => {
    input.addEventListener('input', () => input.classList.remove('is-invalid'));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMsg('');

    const login = loginInput.value.trim();
    const password = passwordInput.value;

    if (!login) {
      loginInput.classList.add('is-invalid');
      loginInput.focus();
      return;
    }
    if (!password) {
      passwordInput.classList.add('is-invalid');
      passwordInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Проверяю…';
    const result = await StaffStore.login(login, password);
    submitBtn.disabled = false;
    submitBtn.textContent = 'Войти';

    if (!result.ok) {
      showMsg(result.error, 'danger');
      passwordInput.value = '';
      passwordInput.focus();
      return;
    }
    window.location.href = 'cabinet.html';
  });

  if (StaffStore.me()) window.location.replace('cabinet.html');
})();
