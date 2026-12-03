// демо-данные
const STAFF_ACCOUNT = {
  login: 'operator',
  name: 'Оператор приёмной',
  role: 'Приём и обработка заявок',
  password: {
    alg: 'pbkdf2-sha256',
    iterations: 600000,
    salt: '286441223b942baac6711c64c8b4b80e',
    hash: 'eb00d2f164349b83daf646b721e61ba7ad9c6518147cd6365a50236d31816d7c'
  }
};

const INCOMING_ORDERS = [
  {
    id: 'o1',
    number: 'ЗВ-2026-0001',
    createdAt: '2026-12-02T09:12:00+03:00',
    status: 'received',
    workType: 'poverka',
    requestType: 'contract',
    contactName: 'Иванов Сергей Петрович',
    contactPhone: '+78125550123',
    contactEmail: 'ivanov@sevmet.ru',
    comment: 'Просим поверку до 20 декабря, приборы уже упакованы.',
    customer: {
      name: 'ООО «Северная метрология»',
      fullName: 'Общество с ограниченной ответственностью «Северная метрология»',
      kind: 'legal',
      inn: '7801234564',
      kpp: '780101001',
      ogrn: '1157847123456',
      address: '190005, Санкт-Петербург, Московский пр., 19, лит. А',
      personName: 'Иванов Сергей Петрович',
      position: 'Главный метролог',
      mchdNumber: '',
      mchdDate: '',
      mchdCenter: ''
    },
    items: [
      {
        name: 'Манометр',
        type: '760B',
        modification: '',
        regNumber: '30053-05',
        manufacturer: 'Фирма «H.O.TRERICE Co.», СОЕДИНЕННЫЕ ШТАТЫ',
        areaId: 'pressure',
        service: 'poverka',
        unitPrice: 10000,
        serials: ['1845201', '1845202', '1845203'],
        qtySets: 0,
        year: '2021',
        accuracyClass: '1,0',
        range: '0–10 МПа',
        verificationType: 'periodic',
        transferMethod: 'transport',
        transport: {
          company: 'ООО «Деловые Линии»',
          deliveryDate: '2026-12-05',
          pickupDate: '2026-12-15',
          edoId: '2BM-7801234564-2026120112'
        },
        urgency: '4',
        etalon: false,
        attested: false
      },
      {
        name: 'Нивелиры с компенсатором',
        type: 'DSZ3',
        modification: '',
        regNumber: '20437-00',
        manufacturer: 'Фирма «Tianjin Setl Survey Equipment Co., Ltd.», КИТАЙ',
        areaId: 'geometry',
        service: 'poverka',
        unitPrice: 10000,
        serials: ['745118'],
        qtySets: 0,
        year: '2022',
        accuracyClass: '',
        range: '',
        verificationType: 'periodic',
        transferMethod: 'transport',
        transport: {
          company: 'ООО «Деловые Линии»',
          deliveryDate: '2026-12-05',
          pickupDate: '2026-12-15',
          edoId: ''
        },
        urgency: 'normal',
        etalon: false,
        attested: false
      }
    ]
  },
  {
    id: 'o2',
    number: 'ЗВ-2026-0002',
    createdAt: '2026-11-28T14:05:00+03:00',
    status: 'received',
    workType: 'poverka',
    requestType: 'once',
    contactName: 'Ковалёв Дмитрий Андреевич',
    contactPhone: '+78125550812',
    contactEmail: 'kovalev@teplouchet.ru',
    comment: 'Счётчики сняты с узлов учёта, пломбы демонтированы.',
    customer: {
      name: 'ООО «ТеплоУчёт СПб»',
      fullName: 'Общество с ограниченной ответственностью «ТеплоУчёт СПб»',
      kind: 'legal',
      inn: '7802345676',
      kpp: '780201001',
      ogrn: '1177847234567',
      address: '196084, Санкт-Петербург, ул. Заозёрная, 8, лит. Б',
      personName: 'Ковалёв Дмитрий Андреевич',
      position: 'Инженер-метролог',
      mchdNumber: '8d3f5a2c-1b4e-4c7a-9f21-6e0d2b7a4c11',
      mchdDate: '2026-01-20',
      mchdCenter: 'АО «ПФ «СКБ Контур»'
    },
    items: [
      {
        name: 'Счётчики воды крыльчатые',
        type: 'ВС-15',
        modification: '',
        regNumber: '32994-11',
        manufacturer: 'ООО «Теплоприбор», РОССИЯ',
        areaId: 'flow',
        service: 'poverka',
        unitPrice: 10000,
        serials: ['1204517', '1204518', '1204519', '1204520', '1204521', '1204522'],
        qtySets: 0,
        year: '2020',
        accuracyClass: '2',
        range: '0,03–5 м³/ч',
        verificationType: 'periodic',
        transferMethod: 'transport',
        transport: {
          company: 'ООО «Балтийская логистика»',
          deliveryDate: '2026-12-03',
          pickupDate: '2026-12-11',
          edoId: ''
        },
        urgency: '10',
        etalon: false,
        attested: false
      }
    ]
  },
  {
    id: 'o3',
    number: 'ЗВ-2026-0003',
    createdAt: '2026-11-26T11:40:00+03:00',
    status: 'in_progress',
    workType: 'kalibrovka',
    requestType: 'offer',
    contactName: 'Морозова Елена Викторовна',
    contactPhone: '+78125550456',
    contactEmail: 'morozova@pribor-service.ru',
    comment: 'Калибровка для внутреннего аудита, протоколы нужны в бумажном виде.',
    customer: {
      name: 'АО «Прибор-Сервис»',
      fullName: 'Акционерное общество «Прибор-Сервис»',
      kind: 'legal',
      inn: '7812345675',
      kpp: '781201001',
      ogrn: '1027801234567',
      address: '197342, Санкт-Петербург, ул. Белоостровская, 17, корп. 2',
      personName: 'Морозова Елена Викторовна',
      position: 'Начальник метрологической службы',
      mchdNumber: '',
      mchdDate: '',
      mchdCenter: ''
    },
    items: [
      {
        name: 'Ваттметры проходящей мощности',
        type: 'М2-35',
        modification: '',
        regNumber: '67124-17',
        manufacturer: 'ФГУП «ВНИИФТРИ», РОССИЯ, р.п. Менделеево, Московская обл.',
        areaId: 'electrical',
        service: 'kalibrovka',
        unitPrice: 10000,
        serials: ['М235-1187', 'М235-1188'],
        qtySets: 0,
        year: '2019',
        accuracyClass: '',
        range: '0,1–1000 Вт',
        verificationType: 'periodic',
        transferMethod: 'pickup',
        transport: null,
        urgency: '2',
        etalon: false,
        attested: false
      }
    ]
  },
  {
    id: 'o4',
    number: 'ЗВ-2026-0004',
    createdAt: '2026-11-18T10:30:00+03:00',
    status: 'done',
    workType: 'poverka',
    requestType: 'once',
    contactName: 'Белов Артём Николаевич',
    contactPhone: '+78125550789',
    contactEmail: 'belov@energonaladka.ru',
    comment: '',
    customer: {
      name: 'ПАО «ЭнергоНаладка»',
      fullName: 'Публичное акционерное общество «ЭнергоНаладка»',
      kind: 'legal',
      inn: '7813456787',
      kpp: '781301001',
      ogrn: '1027802345678',
      address: '191119, Санкт-Петербург, ул. Правды, 10',
      personName: 'Белов Артём Николаевич',
      position: 'Технический директор',
      mchdNumber: '',
      mchdDate: '',
      mchdCenter: ''
    },
    items: [
      {
        name: 'Фотометр пламенный аэрозольный',
        type: 'SFP 1150',
        modification: '',
        regNumber: '99960-26',
        manufacturer: 'SFP Services Ltd, СОЕДИНЕННОЕ КОРОЛЕВСТВО',
        areaId: 'physicochemical',
        service: 'poverka',
        unitPrice: 10000,
        serials: ['SFP-2631'],
        qtySets: 0,
        year: '2023',
        accuracyClass: '',
        range: '',
        verificationType: 'primary',
        transferMethod: 'pickup',
        transport: null,
        urgency: 'normal',
        etalon: true,
        attested: false
      }
    ]
  }
];
// Исполнитель — реквизиты ВНИИМа 
const EXECUTOR = {
  name: 'ФГУП «ВНИИМ им. Д.И. Менделеева»',
  fullName: 'Федеральное государственное унитарное предприятие «Всероссийский научно-исследовательский институт метрологии им. Д.И. Менделеева»',
  inn: '7809022120',
  kpp: '783901001',
  ogrn: '1027810219007',
  address: '190005, г. Санкт-Петербург, Московский пр., д. 19',
  phone: '+7 (812) 251-76-01',
  bank: '',
  account: '',
  corrAccount: '',
  bik: '',
  signerPosition: '',
  signerName: ''
};

// Обращения в поддержку
const INCOMING_SUPPORT = [
  {
    id: 's1',
    number: 'ОБР-2026-0001',
    createdAt: '2026-12-01T10:24:00+03:00',
    status: 'new',
    subject: 'Не подтягивается тип СИ по номеру реестра',
    message: 'В заявке ЗВ-2026-0001 при вводе номера 30053-05 наименование появилось, а тип СИ остался пустым. Прикладываю скриншот.',
    customer: {
      name: 'ООО «Северная метрология»',
      inn: '7801234564',
      kpp: '780101001',
      ogrn: '1157847123456',
      address: '190005, Санкт-Петербург, Московский пр., 19, лит. А',
      personName: 'Иванов Сергей Петрович',
      position: 'Главный метролог'
    },
    contactName: 'Иванов Сергей Петрович',
    contactPhone: '+78125550123',
    contactEmail: 'ivanov@sevmet.ru',
    files: [
      { name: 'skrin-30053-05.png', type: 'image/png', size: 184320 }
    ]
  },
  {
    id: 's2',
    number: 'ОБР-2026-0002',
    createdAt: '2026-11-27T16:05:00+03:00',
    status: 'closed',
    subject: 'Не приходит письмо о статусе заявки',
    message: 'Отправили заявку ЗВ-2026-0002, но уведомление на почту не пришло. Проверьте, пожалуйста, адрес в заявке.',
    customer: {
      name: 'ООО «ТеплоУчёт СПб»',
      inn: '7802345676',
      kpp: '780201001',
      ogrn: '1177847234567',
      address: '196084, Санкт-Петербург, ул. Заозёрная, 8, лит. Б',
      personName: 'Ковалёв Дмитрий Андреевич',
      position: 'Инженер-метролог'
    },
    contactName: 'Ковалёв Дмитрий Андреевич',
    contactPhone: '+78125550812',
    contactEmail: 'kovalev@teplouchet.ru',
    files: []
  },
  {
    id: 's3',
    number: 'ОБР-2026-0003',
    createdAt: '2026-11-25T09:40:00+03:00',
    status: 'new',
    subject: 'Вопрос по приложению к договору',
    message: 'В приложении к договору по заявке ЗВ-2026-0003 не указан номер договора. Подскажите, как его добавить до подписания.',
    customer: {
      name: 'АО «Прибор-Сервис»',
      inn: '7812345675',
      kpp: '781201001',
      ogrn: '1027801234567',
      address: '197342, Санкт-Петербург, ул. Белоостровская, 17, корп. 2',
      personName: 'Морозова Елена Викторовна',
      position: 'Начальник метрологической службы'
    },
    contactName: 'Морозова Елена Викторовна',
    contactPhone: '+78125550456',
    contactEmail: 'morozova@pribor-service.ru',
    files: [
      { name: 'prilozhenie-dogovora.pdf', type: 'application/pdf', size: 482133 }
    ]
  }
];
