// приложение к договору

window.Docx = (function () {
  'use strict';

  const enc = new TextEncoder();
  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n';

  /* ZIP (метод store) */

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function dosStamp(date) {
    return {
      time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
      day: ((Math.max(date.getFullYear(), 1980) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
    };
  }

  function zipStore(files) {
    const stamp = dosStamp(new Date());
    const parts = [];
    const central = [];
    let offset = 0;

    files.forEach((file) => {
      const name = enc.encode(file.name);
      const data = enc.encode(file.data);
      const crc = crc32(data);

      const local = new Uint8Array(30 + name.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, stamp.time, true);
      lv.setUint16(12, stamp.day, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true);
      lv.setUint16(28, 0, true);
      local.set(name, 30);
      parts.push(local, data);

      const cd = new Uint8Array(46 + name.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, stamp.time, true);
      cv.setUint16(14, stamp.day, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      central.push(cd);

      offset += local.length + data.length;
    });

    const centralSize = central.reduce((sum, c) => sum + c.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    return new Blob(parts.concat(central, [end]), {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  // недопустимые в XML управляющие символы убираем, переводы строк — в пробел;
  // длинное тире заменяем обычным дефисом — так требует оформление договора
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
      .replace(/[\t\r\n]+/g, ' ')
      .replace(/\u2014/g, '-')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // run: rPr — b, bCs, sz, szCs (порядок по схеме)
  function run(text, o) {
    const opts = o || {};
    let rPr = '';
    if (opts.bold) rPr += '<w:b/><w:bCs/>';
    if (opts.size) rPr += '<w:sz w:val="' + opts.size + '"/><w:szCs w:val="' + opts.size + '"/>';
    return '<w:r>' + (rPr ? '<w:rPr>' + rPr + '</w:rPr>' : '') +
      '<w:t xml:space="preserve">' + esc(text) + '</w:t></w:r>';
  }

  // paragraph: pPr — keepNext, spacing, jc (порядок по схеме)
  // content: строка или массив кусков { text, bold, size }
  function para(content, o) {
    const opts = o || {};
    let pPr = '';
    if (opts.keepNext) pPr += '<w:keepNext/>';
    if (opts.before != null || opts.after != null) {
      pPr += '<w:spacing' +
        (opts.before != null ? ' w:before="' + opts.before + '"' : '') +
        (opts.after != null ? ' w:after="' + opts.after + '"' : '') + '/>';
    }
    if (opts.align) pPr += '<w:jc w:val="' + opts.align + '"/>';

    const pieces = Array.isArray(content) ? content : [{ text: content }];
    const runs = pieces
      .filter((piece) => piece && piece.text !== '' && piece.text != null)
      .map((piece) => run(piece.text, { bold: piece.bold != null ? piece.bold : opts.bold, size: piece.size || opts.size }))
      .join('');
    return '<w:p>' + (pPr ? '<w:pPr>' + pPr + '</w:pPr>' : '') + runs + '</w:p>';
  }

  // cell: tcPr — tcW, gridSpan, vAlign; внутри обязательно хотя бы один абзац
  function cell(paragraphs, width, o) {
    const opts = o || {};
    const body = Array.isArray(paragraphs) ? paragraphs.join('') : paragraphs;
    return '<w:tc><w:tcPr><w:tcW w:w="' + width + '" w:type="dxa"/>' +
      (opts.span ? '<w:gridSpan w:val="' + opts.span + '"/>' : '') +
      '<w:vAlign w:val="' + (opts.valign || 'center') + '"/></w:tcPr>' +
      (body || '<w:p/>') + '</w:tc>';
  }

  function row(cells, o) {
    const opts = o || {};
    let trPr = '';
    if (opts.cantSplit) trPr += '<w:cantSplit/>';
    if (opts.header) trPr += '<w:tblHeader/>';
    return '<w:tr>' + (trPr ? '<w:trPr>' + trPr + '</w:trPr>' : '') + cells.join('') + '</w:tr>';
  }

  // table: tblPr — tblW, tblBorders, tblLayout, tblCellMar (порядок по схеме)
  function table(widths, rows) {
    const total = widths.reduce((sum, w) => sum + w, 0);
    const border = (side) => '<w:' + side + ' w:val="single" w:sz="4" w:space="0" w:color="000000"/>';
    return '<w:tbl><w:tblPr>' +
      '<w:tblW w:w="' + total + '" w:type="dxa"/>' +
      '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(border).join('') + '</w:tblBorders>' +
      '<w:tblLayout w:type="fixed"/>' +
      '<w:tblCellMar><w:left w:w="85" w:type="dxa"/><w:right w:w="85" w:type="dxa"/></w:tblCellMar>' +
      '</w:tblPr><w:tblGrid>' +
      widths.map((w) => '<w:gridCol w:w="' + w + '"/>').join('') +
      '</w:tblGrid>' + rows.join('') + '</w:tbl>';
  }

  // форматирование

  const amount = (value) => Number(value || 0).toLocaleString('ru-RU');

  function dateRu(value) {
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (iso) return iso[3] + '.' + iso[2] + '.' + iso[1];
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return String(date.getDate()).padStart(2, '0') + '.' + String(date.getMonth() + 1).padStart(2, '0') + '.' + date.getFullYear();
  }

  function phoneRu(value) {
    const d = String(value || '').replace(/\D/g, '');
    if (d.length !== 11) return String(value || '');
    return '+7 (' + d.slice(1, 4) + ') ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9, 11);
  }

  // «Иванов Иван Иванович» → «Иванов И. И.»
  function shortName(fullName) {
    const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) return parts[0] || '';
    return parts[0] + ' ' + parts.slice(1, 3).map((p) => p[0].toUpperCase() + '.').join(' ');
  }

  const SERVICE = { poverka: 'Поверка', kalibrovka: 'Калибровка' };

  // приложение к договору

  function annexRows(order) {
    const rows = [];
    (order.items || []).forEach((item) => {
      const serials = Array.isArray(item.serials) && item.serials.length ? item.serials : [item.serial].filter(Boolean);
      serials.forEach((serial) => {
        rows.push({
          name: [item.name, item.type].filter(Boolean).join(' '),
          regNumber: item.regNumber || '',
          serial,
          service: SERVICE[item.service] || SERVICE[order.workType] || 'Поверка',
          price: Number(item.unitPrice) || 0
        });
      });
    });
    return rows;
  }

  function customerCell(order) {
    const c = order.customer || {};
    const isIp = c.kind === 'entrepreneur' || String(c.inn || '').length === 12;
    const small = { size: 22 };
    const lines = [para(c.fullName || c.name || '', { bold: true, after: 60 })];
    lines.push(para('ИНН ' + (c.inn || '') + (c.kpp ? ', КПП ' + c.kpp : ''), small));
    if (c.ogrn) lines.push(para((isIp ? 'ОГРНИП ' : 'ОГРН ') + c.ogrn, small));
    if (c.address) lines.push(para('Адрес: ' + c.address, small));
    if (order.contactName) lines.push(para('Контактное лицо: ' + order.contactName, small));
    if (order.contactPhone) lines.push(para('Тел.: ' + phoneRu(order.contactPhone), small));
    if (order.contactEmail) lines.push(para('E-mail: ' + order.contactEmail, small));

    lines.push(para('', { before: 240 }));
    if (c.position) lines.push(para(c.position, small));
    lines.push(para('____________ / ' + (shortName(c.personName) || '____________') + ' /', small));
    if (c.mchdNumber) {
      lines.push(para('Действует на основании МЧД № ' + c.mchdNumber +
        (c.mchdDate ? ' от ' + dateRu(c.mchdDate) : '') +
        (c.mchdCenter ? ', удостоверяющий центр: ' + c.mchdCenter : ''), { size: 20, before: 60 }));
    }
    return lines;
  }

  function executorCell(e) {
    const ex = e || {};
    const small = { size: 22 };
    const lines = [para(ex.name || '', { bold: true, after: 60 })];
    if (ex.inn) lines.push(para('ИНН ' + ex.inn + (ex.kpp ? ', КПП ' + ex.kpp : ''), small));
    if (ex.ogrn) lines.push(para('ОГРН ' + ex.ogrn, small));
    if (ex.address) lines.push(para('Адрес: ' + ex.address, small));
    if (ex.phone) lines.push(para('Тел.: ' + ex.phone, small));
    if (ex.bank) lines.push(para('Банк: ' + ex.bank, small));
    if (ex.account) lines.push(para('Р/с ' + ex.account, small));
    if (ex.corrAccount) lines.push(para('К/с ' + ex.corrAccount, small));
    if (ex.bik) lines.push(para('БИК ' + ex.bik, small));

    lines.push(para('', { before: 240 }));
    if (ex.signerPosition) lines.push(para(ex.signerPosition, small));
    lines.push(para('____________ / ' + (shortName(ex.signerName) || '____________') + ' /', small));
    return lines;
  }

  function transportBlock(t) {
    if (!t || !(t.company || t.deliveryDate || t.pickupDate || t.edoId)) return '';
    const dates = [];
    if (t.deliveryDate) dates.push('доставка на Предприятие — ' + dateRu(t.deliveryDate));
    if (t.pickupDate) dates.push('вывоз с Предприятия — ' + dateRu(t.pickupDate));
    return [
      para('Транспортная компания', { bold: true, before: 240, after: 60, keepNext: true }),
      para('Поверка на территории ФГУП «ВНИИМ им. Д.И. Менделеева» (далее — Предприятие).', { after: 60, keepNext: true }),
      para([{ text: 'Наименование транспортной компании: ' }, { text: t.company || '—' }], { keepNext: true }),
      para([{ text: 'Даты: ' }, { text: dates.join('; ') || '—' }], { keepNext: true }),
      para([{ text: 'Идентификатор пользователя ЭДО (ключ ЭТрН): ' }, { text: t.edoId || '—' }])
    ].join('');
  }

  // транспортные данные — по каждой позиции; старые заявки хранят транспорт на уровне заявки
  function transportSection(order) {
    const items = Array.isArray(order.items) ? order.items : [];
    const rows = items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => {
        const t = item.transport;
        return t && (t.company || t.deliveryDate || t.pickupDate || t.edoId);
      });
    if (!rows.length) return transportBlock(order.transport);

    const lines = [
      para('Транспортные данные', { bold: true, before: 240, after: 60, keepNext: true }),
      para('Поверка на территории ФГУП «ВНИИМ им. Д.И. Менделеева» (далее — Предприятие).', { after: 60, keepNext: true })
    ];
    rows.forEach(({ item, index }) => {
      const t = item.transport;
      const dates = [];
      if (t.deliveryDate) dates.push('доставка на Предприятие — ' + dateRu(t.deliveryDate));
      if (t.pickupDate) dates.push('вывоз с Предприятия — ' + dateRu(t.pickupDate));
      const title = (index + 1) + '. ' + [item.name, item.type].filter(Boolean).join(' ');
      lines.push(para(title, { keepNext: true }));
      lines.push(para([{ text: 'Транспортная компания: ' }, { text: t.company || '—' }], { size: 20, keepNext: true }));
      lines.push(para([{ text: 'Даты: ' }, { text: dates.join('; ') || '—' }], { size: 20, keepNext: true }));
      lines.push(para([{ text: 'Идентификатор пользователя ЭДО (ключ ЭТрН): ' }, { text: t.edoId || '—' }], { size: 20 }));
    });
    return lines.join('');
  }

  function documentXml(order, executor) {
    const rows = annexRows(order);
    const total = rows.reduce((sum, r) => sum + r.price, 0);
    const widths = [3655, 2000, 1800, 1900];
    const center = { align: 'center' };

    const head = row([
      cell(para('Наименование СИ', { bold: true, align: 'center' }), widths[0]),
      cell(para('Заводской номер СИ', { bold: true, align: 'center' }), widths[1]),
      cell([para('Услуга', { bold: true, align: 'center' }), para('(поверка, калибровка)', center)], widths[2]),
      cell(para('Стоимость, руб.', { bold: true, align: 'center' }), widths[3])
    ], { header: true, cantSplit: true });

    const body = rows.length
      ? rows.map((r) => row([
        cell([para(r.name)].concat(r.regNumber ? [para('рег. № ' + r.regNumber, { size: 20 })] : []), widths[0]),
        cell(para(r.serial, center), widths[1]),
        cell(para(r.service, center), widths[2]),
        cell(para(r.price ? amount(r.price) : 'по согласованию', { align: 'right' }), widths[3])
      ], { cantSplit: true }))
      : [row([cell(para('—', center), widths[0]), cell(para(''), widths[1]), cell(para(''), widths[2]), cell(para(''), widths[3])])];

    const totalRow = row([
      cell(para('Итого', { bold: true }), widths[0] + widths[1], { span: 2 }),
      cell(para(rows.length + ' шт.', { bold: true, align: 'center' }), widths[2]),
      cell(para(amount(total), { bold: true, align: 'right' }), widths[3])
    ], { cantSplit: true });

    const parties = table([4677, 4678], [
      // keepNext в шапке — «Заказчик / Исполнитель» не отрывается от реквизитов при переносе страницы
      row([
        cell(para('Заказчик', { bold: true, align: 'center', keepNext: true }), 4677),
        cell(para('Исполнитель', { bold: true, align: 'center', keepNext: true }), 4678)
      ], { cantSplit: true, header: true }),
      row([
        cell(customerCell(order), 4677, { valign: 'top' }),
        cell(executorCell(executor), 4678, { valign: 'top' })
      ], { cantSplit: true })
    ]);

    const orderDate = dateRu(order.createdAt);

    return XML_HEAD +
      '<w:document xmlns:w="' + W_NS + '"><w:body>' +
      para('Приложение № 1', { align: 'right' }) +
      para('к договору № __________ от «___» ____________ 20___ г.', { align: 'right' }) +
      para('Заявка № ' + (order.number || '') + (orderDate ? ' от ' + orderDate : ''), { align: 'right', size: 20, after: 240 }) +
      para('Перечень средств измерений и стоимость работ', { bold: true, align: 'center', after: 240 }) +
      table(widths, [head].concat(body, [totalRow])) +
      transportSection(order) +
      para('', { after: 240 }) +
      parties +
      para([
        { text: 'Примечание: ', bold: true },
        { text: 'в стоимость выездной поверки включены транспортные расходы, проживание и питание поверителей.' }
      ], { before: 240 }) +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/>' +
      '<w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>' +
      '</w:body></w:document>';
  }

  const STYLES_XML = XML_HEAD +
    '<w:styles xmlns:w="' + W_NS + '">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    '<w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>' +
    '<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="ru-RU" w:eastAsia="ru-RU" w:bidi="ar-SA"/>' +
    '</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>' +
    '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>' +
    '</w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/>' +
    '<w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/>' +
    '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/>' +
    '<w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>' +
    '</w:styles>';

  const SETTINGS_XML = XML_HEAD +
    '<w:settings xmlns:w="' + W_NS + '"><w:zoom w:percent="100"/><w:defaultTabStop w:val="708"/>' +
    '<w:characterSpacingControl w:val="doNotCompress"/><w:compat>' +
    '<w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/>' +
    '</w:compat></w:settings>';

  const CONTENT_TYPES = XML_HEAD +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>';

  const ROOT_RELS = XML_HEAD +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
    '</Relationships>';

  const DOC_RELS = XML_HEAD +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>' +
    '</Relationships>';

  function coreXml(title) {
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    return XML_HEAD +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + esc(title) + '</dc:title><dc:creator>Личный кабинет</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>' +
      '</cp:coreProperties>';
  }

  const APP_XML = XML_HEAD +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
    'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
    '<Application>Личный кабинет</Application></Properties>';

  function contractAnnex(order, executor) {
    return zipStore([
      { name: '[Content_Types].xml', data: CONTENT_TYPES },
      { name: '_rels/.rels', data: ROOT_RELS },
      { name: 'docProps/core.xml', data: coreXml('Приложение к договору. Заявка ' + (order.number || '')) },
      { name: 'docProps/app.xml', data: APP_XML },
      { name: 'word/document.xml', data: documentXml(order, executor) },
      { name: 'word/_rels/document.xml.rels', data: DOC_RELS },
      { name: 'word/styles.xml', data: STYLES_XML },
      { name: 'word/settings.xml', data: SETTINGS_XML }
    ]);
  }

  return { contractAnnex };
})();
