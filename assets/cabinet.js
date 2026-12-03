(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const staff = StaffStore.me();
  if (!staff) {
    window.location.replace('index.html');
    return;
  }

  const ordersList = $('ordersList');

  const WORK_TYPES = { poverka: 'Поверка', kalibrovka: 'Калибровка' };
  const REQUEST_TYPES = { once: 'Разовые работы', contract: 'Договор', offer: 'Коммерческое предложение' };
  const TRANSFER_TYPES = { pickup: 'В филиалах', transport: 'На территория ВНИИМ', onsite: 'Выезд исполнителя' };
  const URGENCY = { normal: 'обычная', 1: '1 день', 2: '2 дня', 4: '4 дня', 10: '10 дней' };
  const STATUS = { received: 'Получена', in_progress: 'В процессе', done: 'Готово' };

  // сообщения о смене статуса — отдельно от списка, чтобы не перечитывать его целиком
  const notice = document.createElement('div');
  notice.className = 'notice-slot';
  notice.setAttribute('role', 'alert');
  notice.setAttribute('aria-live', 'polite');
  ordersList.before(notice);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function showNotice(text, type) {
    notice.innerHTML = '';
    if (!text) return;
    notice.appendChild(el('div', 'notice notice-' + type, text));
  }

  const money = (value) => Number(value || 0).toLocaleString('ru-RU') + ' ₽';

  function formatDateTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  function formatDate(isoDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
    return match ? match[3] + '.' + match[2] + '.' + match[1] : String(isoDate || '');
  }

  function formatPhoneDisplay(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (digits.length === 11 && digits[0] === '7') {
      return '+7 (' + digits.slice(1, 4) + ') ' + digits.slice(4, 7) + '-' + digits.slice(7, 9) + '-' + digits.slice(9, 11);
    }
    return String(value || '');
  }

  function itemServices(item) {
    const list = [];
    if (item.verificationType === 'primary') list.push('первичная');
    if (item.etalon) list.push('эталон + протокол');
    if (item.attested) list.push('аттестована');
    if (item.transferMethod) list.push(TRANSFER_TYPES[item.transferMethod] || '');
    if (item.urgency && item.urgency !== 'normal') list.push('срочно: ' + URGENCY[item.urgency]);
    return list.filter(Boolean);
  }

  function statusBadge(status) {
    return el('span', 'status-pill ' + status, STATUS[status] || status);
  }

  // приложение к договору

  function saveBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function downloadAnnex(order) {
    const blob = Docx.contractAnnex(order, EXECUTOR);
    saveBlob(blob, 'Приложение к договору ' + order.number + '.docx');
  }

  function statusGroup(order) {
    const group = el('div', 'segmented');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Статус заявки ' + order.number);

    StaffStore.statuses.forEach((value) => {
      const active = order.status === value;
      const button = el('button', 'segmented-btn', STATUS[value]);
      button.type = 'button';
      button.dataset.orderId = order.id;
      button.dataset.status = value;
      button.setAttribute('aria-pressed', String(active));
      if (active) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => changeStatus(order, value));
      group.appendChild(button);
    });
    return group;
  }

  function changeStatus(order, status) {
    if (order.status === status) return;
    const result = StaffStore.setStatus(order.id, status);
    if (!result.ok) {
      showNotice(result.error, 'danger');
      return;
    }
    showNotice('Заявка ' + order.number + ': статус — «' + STATUS[status] + '».', 'success');
    render();
    const next = ordersList.querySelector('[data-order-id="' + order.id + '"][data-status="' + status + '"]');
    if (next) next.focus();
  }

  function infoRow(dl, label, value) {
    dl.appendChild(el('dt', '', label));
    dl.appendChild(el('dd', '', value));
  }

  function renderCustomer(order) {
    const customer = order.customer || {};
    const box = el('section', 'order-party');
    box.appendChild(el('h3', 'block-label', 'Заказчик'));
    box.appendChild(el('p', 'customer-name', customer.name || '—'));

    const dl = el('dl', 'kv');
    if (customer.inn) infoRow(dl, 'ИНН', customer.inn);
    if (customer.kpp) infoRow(dl, 'КПП', customer.kpp);
    if (customer.ogrn) infoRow(dl, 'ОГРН', customer.ogrn);
    if (customer.address) infoRow(dl, 'Адрес', customer.address);
    if (customer.personName) infoRow(dl, 'Представитель', customer.personName);
    if (customer.position) infoRow(dl, 'Должность', customer.position);
    if (customer.mchdNumber) infoRow(dl, 'МЧД', customer.mchdNumber);
    box.appendChild(dl);

    const contact = el('div', 'contact');
    contact.appendChild(el('h3', 'block-label', 'Контактное лицо'));
    contact.appendChild(el('p', 'contact-name', order.contactName || '—'));

    const links = el('div', 'contact-links');
    if (order.contactPhone) {
      const phone = el('a', 'contact-link', formatPhoneDisplay(order.contactPhone));
      phone.href = 'tel:' + order.contactPhone.replace(/[^\d+]/g, '');
      links.appendChild(phone);
    }
    if (order.contactEmail) {
      const email = el('a', 'contact-link', order.contactEmail);
      email.href = 'mailto:' + order.contactEmail;
      links.appendChild(email);
    }
    contact.appendChild(links);
    box.appendChild(contact);
    return box;
  }

  function renderItems(order) {
    const box = el('section', 'order-items');
    box.appendChild(el('h3', 'block-label', 'Состав заявки'));
    box.appendChild(el('p', 'order-kind',
      (WORK_TYPES[order.workType] || 'Поверка') + ' · ' + (REQUEST_TYPES[order.requestType] || 'Разовые работы')));

    order.items.forEach((item, index) => {
      const block = el('div', 'item');
      block.appendChild(el('p', 'item-title',
        (index + 1) + '. ' + item.name + (item.type ? ' ' + item.type : '')));

      const details = [];
      if (item.regNumber) details.push('рег. № ' + item.regNumber);
      if (item.manufacturer) details.push('изготовитель: ' + item.manufacturer);
      if (details.length) block.appendChild(el('p', 'item-meta', details.join(' · ')));

      if (item.serials.length) {
        block.appendChild(el('p', 'item-meta', 'Зав. №: ' + item.serials.join(', ')));
      }

      block.appendChild(el('p', 'item-price',
        (WORK_TYPES[item.service] || 'Поверка') + ' · ' + item.serials.length + ' СИ × ' +
        money(item.unitPrice) + ' = ' + money(item.serials.length * item.unitPrice)));

      const services = itemServices(item);
      if (services.length) block.appendChild(el('p', 'item-meta', services.join(' · ')));

      if (item.transport && (item.transport.company || item.transport.deliveryDate || item.transport.pickupDate || item.transport.edoId)) {
        const parts = [item.transport.company || 'не указана'];
        if (item.transport.deliveryDate) parts.push('доставка ' + formatDate(item.transport.deliveryDate));
        if (item.transport.pickupDate) parts.push('вывоз ' + formatDate(item.transport.pickupDate));
        if (item.transport.edoId) parts.push('ЭДО: ' + item.transport.edoId);
        block.appendChild(el('p', 'item-meta', 'Транспорт: ' + parts.join(' · ')));
      }
      box.appendChild(block);
    });

    return box;
  }

  function renderOrder(order) {
    const card = el('article', 'order');
    card.dataset.status = order.status;

    const head = el('div', 'order-head');
    const headText = el('div', 'order-head-text');
    headText.appendChild(el('div', 'order-number', 'Заявка ' + order.number));
    headText.appendChild(el('div', 'order-date', 'Поступила ' + formatDateTime(order.createdAt)));
    head.appendChild(headText);

    const side = el('div', 'order-side');
    side.appendChild(statusBadge(order.status));
    side.appendChild(statusGroup(order));
    head.appendChild(side);
    card.appendChild(head);

    const body = el('div', 'order-body');
    body.appendChild(renderCustomer(order));
    body.appendChild(renderItems(order));
    card.appendChild(body);

    if (order.comment) {
      card.appendChild(el('p', 'order-comment', 'Комментарий заказчика: ' + order.comment));
    }

    const foot = el('div', 'order-foot');
    const total = el('p', 'order-total');
    total.appendChild(el('span', '', 'Итого'));
    total.appendChild(document.createTextNode(order.siCount + ' СИ · ' + money(order.total)));
    foot.appendChild(total);

    const actions = el('div', 'order-actions');
    if (order.statusAt) {
      actions.appendChild(el('span', 'order-updated', 'Обновлено ' + formatDateTime(order.statusAt)));
    }
    const annex = el('button', 'btn-outline', 'Приложение к договору (Word)');
    annex.type = 'button';
    annex.addEventListener('click', () => downloadAnnex(order));
    actions.appendChild(annex);
    foot.appendChild(actions);
    card.appendChild(foot);

    return card;
  }

  function render() {
    const list = StaffStore.orders();
    const counts = StaffStore.stats(list);

    $('statTotal').textContent = counts.total;
    $('statReceived').textContent = counts.received;
    $('statInProgress').textContent = counts.in_progress;
    $('statDone').textContent = counts.done;

    ordersList.innerHTML = '';
    if (!list.length) {
      ordersList.appendChild(el('div', 'empty', 'Заявок пока нет.'));
      return;
    }
    list.forEach((order) => ordersList.appendChild(renderOrder(order)));
  }

  $('staffName').textContent = staff.name;

  const newSupport = StaffStore.supportRequests().filter((ticket) => ticket.status === 'new').length;
  const supportCount = $('supportNavCount');
  if (supportCount) supportCount.textContent = newSupport || '';

  $('logoutBtn').addEventListener('click', () => {
    StaffStore.logout();
    window.location.replace('index.html');
  });

  render();
})();
