(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const staff = StaffStore.me();
  if (!staff) {
    window.location.replace('index.html');
    return;
  }

  const supportList = $('supportList');
  const STATUS = { new: 'В обработке', closed: 'Закрыто' };

  const notice = document.createElement('div');
  notice.className = 'notice-slot';
  notice.setAttribute('role', 'alert');
  notice.setAttribute('aria-live', 'polite');
  supportList.before(notice);

  function showNotice(text) {
    notice.replaceChildren();
    if (text) notice.appendChild(el('div', 'notice notice-danger', text));
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function formatDateTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  function formatPhoneDisplay(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (digits.length === 11 && digits[0] === '7') {
      return '+7 (' + digits.slice(1, 4) + ') ' + digits.slice(4, 7) + '-' + digits.slice(7, 9) + '-' + digits.slice(9, 11);
    }
    return String(value || '');
  }

  function humanSize(bytes) {
    const size = Number(bytes) || 0;
    if (size >= 1024 * 1024) return (size / 1024 / 1024).toFixed(1).replace('.', ',') + ' МБ';
    if (size >= 1024) return Math.round(size / 1024) + ' КБ';
    return size + ' Б';
  }

  function infoRow(dl, label, value) {
    dl.appendChild(el('dt', '', label));
    dl.appendChild(el('dd', '', value));
  }

  function statusGroup(ticket) {
    const group = el('div', 'segmented');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Статус обращения ' + ticket.number);

    StaffStore.supportStatuses.forEach((value) => {
      const active = ticket.status === value;
      const button = el('button', 'segmented-btn', STATUS[value]);
      button.type = 'button';
      button.dataset.ticketId = ticket.id;
      button.dataset.status = value;
      button.setAttribute('aria-pressed', String(active));
      if (active) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => changeStatus(ticket, value));
      group.appendChild(button);
    });
    return group;
  }

  function updateNavCount() {
    const count = StaffStore.supportRequests().filter((ticket) => ticket.status === 'new').length;
    $('supportNavCount').textContent = count || '';
  }

  function changeStatus(ticket, status) {
    if (ticket.status === status) return;
    showNotice('');
    const result = StaffStore.setSupportStatus(ticket.id, status);
    if (!result.ok) {
      showNotice(result.error);
      return;
    }
    render();
    updateNavCount();
    const next = supportList.querySelector('[data-ticket-id="' + ticket.id + '"][data-status="' + status + '"]');
    if (next) next.focus();
  }

  function renderTicket(ticket) {
    const card = el('article', 'support ' + ticket.status);
    card.dataset.status = ticket.status;

    const head = el('div', 'support-head');
    const headText = el('div');
    headText.appendChild(el('div', 'order-number', 'Обращение ' + ticket.number));
    headText.appendChild(el('div', 'order-date', 'Поступило ' + formatDateTime(ticket.createdAt)));
    head.appendChild(headText);

    const side = el('div', 'order-side');
    side.appendChild(el('span', 'status-pill ' + ticket.status, STATUS[ticket.status] || ticket.status));
    side.appendChild(statusGroup(ticket));
    head.appendChild(side);
    card.appendChild(head);

    card.appendChild(el('h2', 'support-subject', ticket.subject));

    const message = el('p', 'support-message', ticket.message);
    card.appendChild(message);

    const customer = ticket.customer || {};
    const dl = el('dl', 'kv support-meta');
    if (customer.name) infoRow(dl, 'Организация', customer.name);
    if (customer.inn) infoRow(dl, 'ИНН', customer.inn);
    if (ticket.contactName) infoRow(dl, 'Контакт', ticket.contactName);
    if (ticket.contactPhone) infoRow(dl, 'Телефон', formatPhoneDisplay(ticket.contactPhone));
    if (ticket.contactEmail) infoRow(dl, 'Почта', ticket.contactEmail);
    card.appendChild(dl);

    if (ticket.files && ticket.files.length) {
      const files = el('ul', 'support-files');
      ticket.files.forEach((file) => {
        files.appendChild(el('li', 'support-file', file.name + ' · ' + humanSize(file.size)));
      });
      card.appendChild(files);
    }

    if (ticket.statusAt) {
      card.appendChild(el('div', 'order-updated', 'Статус обновлён ' + formatDateTime(ticket.statusAt)));
    }

    return card;
  }

  function render() {
    const tickets = StaffStore.supportRequests();
    supportList.replaceChildren();

    if (!tickets.length) {
      supportList.appendChild(el('div', 'empty', 'Обращений пока нет.'));
      return;
    }
    tickets.forEach((ticket) => supportList.appendChild(renderTicket(ticket)));
  }

  $('staffName').textContent = staff.name;
  updateNavCount();

  $('logoutBtn').addEventListener('click', () => {
    StaffStore.logout();
    window.location.replace('index.html');
  });

  render();
})();
