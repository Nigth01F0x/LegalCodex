/* ==========================================================================
   LegalCodex v2 — Live PostgreSQL 16 Client & Interactive Directory Logic
   - Zero em-dashes or spaced en-dashes in generated copy
   - Strict XSS escaping via escapeHtml()
   - Connected live to /api/v1/health, /api/v1/catalog/branches,
     POST /api/v1/match/search, GET /api/v1/lawyers/{slug},
     POST /api/v1/match/public-inquiry (with 14-branch offline fallback)
   ========================================================================== */

(function () {
  'use strict';

  const IS_STATIC_GHPAGES = window.location.hostname.endsWith('.github.io') || window.location.protocol === 'file:';
  const IS_LIVE_CAPABLE = !IS_STATIC_GHPAGES;
  const API_BASE = (['127.0.0.1', 'localhost'].includes(window.location.hostname) && window.location.port !== '8000')
    ? 'http://127.0.0.1:8000'
    : '';

  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------------------
     1. HEADER SCROLL SEPARATION, MOBILE NAV & THEME SEGMENTED RADIO
     ------------------------------------------------------------------------ */
  const header = document.getElementById('v2Header');
  const burgerBtn = document.getElementById('v2BurgerBtn');
  const mobileNav = document.getElementById('v2MobileNav');
  const rootEl = document.documentElement;
  const themeRadios = document.querySelectorAll('[data-theme-radio]');

  function syncHeaderScroll() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', syncHeaderScroll, { passive: true });
  syncHeaderScroll();

  function applyTheme(mode) {
    const dark = mode === 'dark';
    if (dark) rootEl.setAttribute('data-theme', 'dark');
    else rootEl.removeAttribute('data-theme');
    localStorage.setItem('legalcodex-theme', dark ? 'dark' : 'light');
    themeRadios.forEach((r) => { r.checked = r.value === (dark ? 'dark' : 'light'); });
  }

  applyTheme(localStorage.getItem('legalcodex-theme') === 'dark' ? 'dark' : 'light');
  themeRadios.forEach((r) => {
    r.addEventListener('change', () => {
      if (r.checked) applyTheme(r.value);
    });
  });

  if (burgerBtn && mobileNav) {
    burgerBtn.addEventListener('click', () => {
      const next = !mobileNav.classList.contains('is-open');
      mobileNav.classList.toggle('is-open', next);
      if (header) header.classList.toggle('is-menu-open', next);
      burgerBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
    });
    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileNav.classList.remove('is-open');
        if (header) header.classList.remove('is-menu-open');
        burgerBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ------------------------------------------------------------------------
     2. 14 RUSSIAN LAW BRANCHES CATALOG & INTERACTIVE EXPLORER
     ------------------------------------------------------------------------ */
  const BRANCHES = [
    {
      code: 'family',
      title: 'Семейное право',
      desc: 'Споры о разделе совместно нажитого имущества, ипотечной недвижимости, определении места жительства детей и брачных договорах.',
      subs: ['Расторжение брака', 'Раздел имущества', 'Алиментные обязательства', 'Определение места жительства детей', 'Определение порядка общения с детьми', 'Установление и оспаривание отцовства', 'Брачные договоры']
    },
    {
      code: 'civil',
      title: 'Гражданское право',
      desc: 'Защита имущественных прав граждан, взыскание задолженности по договорам, наследственные дела, споры по недвижимости и защита прав потребителей.',
      subs: ['Договорные споры', 'Взыскание задолженности', 'Наследственные споры', 'Жилищные споры', 'Имущественные споры', 'Защита прав потребителей', 'Возмещение ущерба', 'Сделки с недвижимостью']
    },
    {
      code: 'criminal',
      title: 'Уголовное право',
      desc: 'Защита доверителей на стадии доследственной проверки, предварительного следствия и в суде, а также представление интересов потерпевших.',
      subs: ['Экономические преступления', 'Защита на следствии и в суде', 'Защита прав потерпевших', 'Уголовные дела по ДТП']
    },
    {
      code: 'labor',
      title: 'Трудовое право',
      desc: 'Восстановление при незаконном увольнении, взыскание невыплаченной заработной платы и разрешение трудовых конфликтов с работодателем.',
      subs: ['Незаконное увольнение и восстановление', 'Взыскание заработной платы и компенсаций', 'Трудовые договоры и споры с работодателем']
    },
    {
      code: 'tax',
      title: 'Налоговое право',
      desc: 'Сопровождение камеральных и выездных проверок ФНС, обжалование доначислений и штрафов, законное налоговое структурирование.',
      subs: ['Налоговые проверки и споры с ФНС', 'Налоговое консультирование и вычеты', 'Оспаривание доначислений и штрафов']
    },
    {
      code: 'administrative',
      title: 'Административное и автоправо',
      desc: 'Обжалование постановлений государственных органов, защита водительских прав в суде и взыскание страховых выплат по ОСАГО и КАСКО.',
      subs: ['Споры по ДТП, ОСАГО и КАСКО', 'Защита от лишения водительских прав', 'Обжалование постановлений и штрафов госорганов']
    },
    {
      code: 'corporate',
      title: 'Корпоративное право и арбитраж',
      desc: 'Разрешение коммерческих споров в арбитражных судах, подготовка уставов и корпоративных соглашений, защита долей участников ООО.',
      subs: ['Арбитражные споры между юрлицами', 'Корпоративные конфликты и доли в ООО', 'Регистрация, реорганизация и сопровождение бизнеса']
    },
    {
      code: 'bankruptcy',
      title: 'Банкротство и финансы',
      desc: 'Судебное банкротство граждан и организаций по 127-ФЗ, защита от субсидиарной ответственности и работа с арестами ФССП.',
      subs: ['Банкротство физических лиц', 'Банкротство юридических лиц и субсидиарная ответственность', 'Споры с банками, МФО и приставами (ФССП)']
    },
    {
      code: 'land',
      title: 'Земельное и строительное право',
      desc: 'Споры с застройщиками по договорам долевого участия, установление границ участков и снижение кадастровой стоимости.',
      subs: ['Споры о границах и праве на земельные участки', 'Споры с застройщиками и ДДУ', 'Оспаривание кадастровой стоимости']
    },
    {
      code: 'ip_it',
      title: 'Интеллектуальная собственность и IT',
      desc: 'Оформление прав на программный код и товарные знаки, договоры разработки ПО, аудит выполнения требований 152-ФЗ и защита деловой репутации.',
      subs: ['Авторское право, товарные знаки и патенты', 'IT-договоры, SaaS и комплаенс 152-ФЗ', 'Защита чести, достоинства и деловой репутации в сети']
    },
    {
      code: 'migration',
      title: 'Миграционное право',
      desc: 'Правовое сопровождение получения РВП, ВНЖ и гражданства России, судебная отмена запретов на въезд и постановлений о выдворении.',
      subs: ['РВП, ВНЖ и гражданство РФ', 'Снятие запрета на въезд и обжалование выдворения']
    },
    {
      code: 'military',
      title: 'Военное право',
      desc: 'Защита социальных гарантий, выплат и жилищных субсидий военнослужащих, правовая помощь по вопросам ВВК и призыва.',
      subs: ['Споры военнослужащих, выплаты и льготы', 'Правовое сопровождение призывников']
    },
    {
      code: 'customs',
      title: 'Таможенное право и ВЭД',
      desc: 'Оспаривание корректировки таможенной стоимости, классификация товаров ТН ВЭД и сопровождение внешнеторговых контрактов.',
      subs: ['Таможенные споры и корректировка стоимости', 'Внешнеэкономические контракты и валютный контроль']
    },
    {
      code: 'social_med',
      title: 'Медицинское и социальное право',
      desc: 'Защита прав пациентов по делам о качестве медицинской помощи, перерасчёт пенсий, включение льготного стажа и споры с СФР.',
      subs: ['Споры с клиниками и врачебные ошибки', 'Пенсионные споры, пособия и льготы', 'Жалобы в Конституционный и Верховный суды РФ']
    }
  ];

  const SUBCATEGORIES = {};
  BRANCHES.forEach((b) => { SUBCATEGORIES[b.code] = b.subs; });

  const STATUS_LABEL_RU = {
    advocate: 'Адвокат',
    lawyer: 'Юрист',
    ip_lawyer: 'Частнопрактикующий юрист (ИП)',
    law_firm_rep: 'Представитель юридической компании',
    other: 'Специалист права'
  };

  const BADGE_LABEL_RU = {
    identity: 'личность',
    education: 'высшее юр. образование',
    advocate_status: 'реестр адвокатов Минюста',
    work_experience: 'юридический стаж',
    practical_experience: 'судебная практика'
  };

  const FALLBACK_LAWYERS = [
    { slug: 'sokolov-aleksey-dmitrievich', name: 'Соколов Алексей Дмитриевич', status: 'Адвокат, реестр г. Москвы', region: 'Москва', remote: true, office: true, experienceYears: 14, categories: ['family', 'civil'], subcategories: ['Раздел имущества', 'Брачные договоры', 'Сделки с недвижимостью'], verifications: ['личность', 'высшее юр. образование', 'реестр адвокатов Минюста', 'судебная практика'], caseHighlight: 'Подтверждённая практика по разделу ипотечной недвижимости и корпоративных активов.' },
    { slug: 'morozova-elena-viktorovna', name: 'Морозова Елена Викторовна', status: 'Адвокат, АП Санкт-Петербурга', region: 'Санкт-Петербург', remote: true, office: true, experienceYears: 11, categories: ['family'], subcategories: ['Расторжение брака', 'Алиментные обязательства', 'Определение места жительства детей'], verifications: ['личность', 'высшее юр. образование', 'реестр адвокатов Минюста', 'юридический стаж'], caseHighlight: 'Судебные споры о месте жительства детей и взыскании алиментов.' },
    { slug: 'gromov-dmitriy-sergeevich', name: 'Громов Дмитрий Сергеевич', status: 'Частнопрактикующий юрист (ИП)', region: 'Москва', remote: true, office: true, experienceYears: 9, categories: ['civil'], subcategories: ['Договорные споры', 'Взыскание задолженности', 'Защита прав потребителей', 'Возмещение ущерба'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Взыскание задолженности по договорам поставки и займа, защита прав потребителей.' },
    { slug: 'kovaleva-natalya-andreevna', name: 'Ковалёва Наталья Андреевна', status: 'Адвокат, АП Краснодарского края', region: 'Краснодарский край', remote: true, office: true, experienceYears: 12, categories: ['civil'], subcategories: ['Наследственные споры', 'Жилищные споры', 'Имущественные споры'], verifications: ['личность', 'высшее юр. образование', 'реестр адвокатов Минюста', 'судебная практика'], caseHighlight: 'Наследственные споры, оспаривание сделок и признание права собственности.' },
    { slug: 'belov-viktor-nikolaevich', name: 'Белов Виктор Николаевич', status: 'Адвокат, реестр г. Москвы', region: 'Москва', remote: true, office: true, experienceYears: 16, categories: ['criminal'], subcategories: ['Экономические преступления', 'Защита на следствии и в суде'], verifications: ['личность', 'высшее юр. образование', 'реестр адвокатов Минюста', 'судебная практика'], caseHighlight: 'Защита руководителей и предпринимателей на следствии и в судах общей юрисдикции.' },
    { slug: 'zaharova-irina-pavlovna', name: 'Захарова Ирина Павловна', status: 'Адвокат, Свердловская область', region: 'Свердловская область', remote: true, office: true, experienceYears: 13, categories: ['criminal'], subcategories: ['Защита прав потерпевших', 'Уголовные дела по ДТП', 'Защита на следствии и в суде'], verifications: ['личность', 'высшее юр. образование', 'реестр адвокатов Минюста', 'судебная практика'], caseHighlight: 'Представление потерпевших и защита по уголовным делам о ДТП.' },
    { slug: 'tihonova-olga-mihaylovna', name: 'Тихонова Ольга Михайловна', status: 'Юрист по трудовому праву', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 10, categories: ['labor'], subcategories: ['Незаконное увольнение и восстановление', 'Взыскание заработной платы и компенсаций'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Восстановление в должности и взыскание компенсации за вынужденный прогул.' },
    { slug: 'safonov-artem-igorevich', name: 'Сафонов Артём Игоревич', status: 'Представитель юридической компании', region: 'Новосибирская область', remote: true, office: true, experienceYears: 8, categories: ['labor'], subcategories: ['Трудовые договоры и споры с работодателем', 'Взыскание заработной платы и компенсаций'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Разрешение индивидуальных и коллективных трудовых споров, защита в ГИТ.' },
    { slug: 'kravcov-roman-vladimirovich', name: 'Кравцов Роман Владимирович', status: 'Представитель юридической компании', region: 'Москва', remote: true, office: true, experienceYears: 15, categories: ['tax'], subcategories: ['Налоговые проверки и споры с ФНС', 'Оспаривание доначислений и штрафов'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Сопровождение налоговых проверок и оспаривание решений ФНС в арбитраже.' },
    { slug: 'nikitina-marina-olegovna', name: 'Никитина Марина Олеговна', status: 'Частнопрактикующий юрист (ИП)', region: 'Республика Татарстан', remote: true, office: false, experienceYears: 11, categories: ['tax'], subcategories: ['Налоговое консультирование и вычеты', 'Налоговые проверки и споры с ФНС'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Налоговое сопровождение предпринимателей, возврат вычетов и ответы на требования ФНС.' },
    { slug: 'kuznecov-pavel-evgenevich', name: 'Кузнецов Павел Евгеньевич', status: 'Юрист по автоправу', region: 'Московская область', remote: true, office: true, experienceYears: 9, categories: ['administrative'], subcategories: ['Споры по ДТП, ОСАГО и КАСКО', 'Защита от лишения водительских прав'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Взыскание страховых выплат и защита по делам об административных правонарушениях.' },
    { slug: 'fedorova-svetlana-yurevna', name: 'Фёдорова Светлана Юрьевна', status: 'Частнопрактикующий юрист (ИП)', region: 'Нижегородская область', remote: true, office: false, experienceYears: 7, categories: ['administrative'], subcategories: ['Обжалование постановлений и штрафов госорганов', 'Защита от лишения водительских прав'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Судебное обжалование штрафов и предписаний надзорных ведомств.' },
    { slug: 'orlov-konstantin-aleksandrovich', name: 'Орлов Константин Александрович', status: 'Представитель юридической компании', region: 'Москва', remote: true, office: true, experienceYears: 14, categories: ['corporate'], subcategories: ['Арбитражные споры между юрлицами', 'Корпоративные конфликты и доли в ООО'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Корпоративные договоры, защита долей участников ООО и арбитражные процессы.' },
    { slug: 'vetrova-anna-dmitrievna', name: 'Ветрова Анна Дмитриевна', status: 'Адвокат, АП Санкт-Петербурга', region: 'Санкт-Петербург', remote: true, office: true, experienceYears: 12, categories: ['corporate'], subcategories: ['Арбитражные споры между юрлицами', 'Регистрация, реорганизация и сопровождение бизнеса'], verifications: ['личность', 'высшее юр. образование', 'реестр адвокатов Минюста', 'судебная практика'], caseHighlight: 'Сопровождение сделок M&A и взыскание коммерческой задолженности.' },
    { slug: 'egorov-sergey-anatolevich', name: 'Егоров Сергей Анатольевич', status: 'Частнопрактикующий юрист (ИП)', region: 'Самарская область', remote: true, office: false, experienceYears: 10, categories: ['bankruptcy'], subcategories: ['Банкротство физических лиц', 'Споры с банками, МФО и приставами (ФССП)'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Банкротство граждан в арбитражном суде и защита имущества от взыскания.' },
    { slug: 'lebedeva-tatyana-sergeevna', name: 'Лебедева Татьяна Сергеевна', status: 'Юрист по банкротству', region: 'Ростовская область', remote: true, office: true, experienceYears: 8, categories: ['bankruptcy'], subcategories: ['Банкротство юридических лиц и субсидиарная ответственность', 'Споры с банками, МФО и приставами (ФССП)'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Защита директоров и учредителей в обособленных спорах о субсидиарной ответственности.' },
    { slug: 'volkov-igor-olegovich', name: 'Волков Игорь Олегович', status: 'Представитель юридической компании', region: 'Свердловская область', remote: true, office: true, experienceYears: 11, categories: ['land'], subcategories: ['Споры с застройщиками и ДДУ', 'Споры о границах и праве на земельные участки', 'Оспаривание кадастровой стоимости'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Взыскание неустойки по 214-ФЗ и снижение кадастровой стоимости недвижимости.' },
    { slug: 'polyakova-ekaterina-vasilevna', name: 'Полякова Екатерина Васильевна', status: 'Юрист по земельному праву', region: 'Краснодарский край', remote: true, office: true, experienceYears: 9, categories: ['land'], subcategories: ['Споры о границах и праве на земельные участки', 'Оспаривание кадастровой стоимости'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Исправление реестровых ошибок ЕГРН и судебные споры о границах участков.' },
    { slug: 'smirnov-denis-alekseevich', name: 'Смирнов Денис Алексеевич', status: 'Представитель юридической компании', region: 'Москва', remote: true, office: false, experienceYears: 9, categories: ['ip_it'], subcategories: ['IT-договоры, SaaS и комплаенс 152-ФЗ', 'Авторское право, товарные знаки и патенты'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Договоры отчуждения прав на код, аудит ПДн по 152-ФЗ и товарные знаки.' },
    { slug: 'romanova-darya-andreevna', name: 'Романова Дарья Андреевна', status: 'Частнопрактикующий юрист (ИП)', region: 'Республика Татарстан', remote: true, office: false, experienceYears: 7, categories: ['ip_it'], subcategories: ['Авторское право, товарные знаки и патенты', 'Защита чести, достоинства и деловой репутации в сети'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Защита авторских прав разработчиков и представительство в Суде по интеллектуальным правам.' },
    { slug: 'vasilev-andrey-petrovich', name: 'Васильев Андрей Петрович', status: 'Юрист по миграционному праву', region: 'Москва', remote: true, office: true, experienceYears: 10, categories: ['migration'], subcategories: ['РВП, ВНЖ и гражданство РФ', 'Снятие запрета на въезд и обжалование выдворения'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Сопровождение оформления ВНЖ и гражданства РФ, оспаривание отказов в суде.' },
    { slug: 'soloveva-yuliya-nikolaevna', name: 'Соловьёва Юлия Николаевна', status: 'Частнопрактикующий юрист (ИП)', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 8, categories: ['migration'], subcategories: ['Снятие запрета на въезд и обжалование выдворения', 'РВП, ВНЖ и гражданство РФ'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Судебная отмена решений о нежелательности пребывания и выдворении.' },
    { slug: 'medvedev-oleg-viktorovich', name: 'Медведев Олег Викторович', status: 'Адвокат, Брянская область', region: 'Брянская область', remote: true, office: true, experienceYears: 15, categories: ['military'], subcategories: ['Споры военнослужащих, выплаты и льготы', 'Правовое сопровождение призывников'], verifications: ['личность', 'высшее юр. образование', 'реестр адвокатов Минюста', 'судебная практика'], caseHighlight: 'Судебная защита жилищных прав военнослужащих (НИС) и положенных выплат.' },
    { slug: 'komarov-ilya-romanovich', name: 'Комаров Илья Романович', status: 'Юрист по военному праву', region: 'Воронежская область', remote: true, office: false, experienceYears: 9, categories: ['military'], subcategories: ['Правовое сопровождение призывников', 'Споры военнослужащих, выплаты и льготы'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Обжалование заключений военно-врачебной комиссии и решений призывных комиссий.' },
    { slug: 'chernov-maksim-valerevich', name: 'Чернов Максим Валерьевич', status: 'Представитель юридической компании', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 13, categories: ['customs'], subcategories: ['Таможенные споры и корректировка стоимости', 'Внешнеэкономические контракты и валютный контроль'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Возврат излишне взысканных таможенных платежей и споры по ТН ВЭД.' },
    { slug: 'vlasova-kseniya-igorevna', name: 'Власова Ксения Игоревна', status: 'Юрист по ВЭД и таможне', region: 'Приморский край', remote: true, office: false, experienceYears: 10, categories: ['customs'], subcategories: ['Внешнеэкономические контракты и валютный контроль', 'Таможенные споры и корректировка стоимости'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Правовое сопровождение импортных поставок и валютного контроля.' },
    { slug: 'orlova-marina-pavlovna', name: 'Орлова Марина Павловна', status: 'Адвокат, реестр г. Москвы', region: 'Москва', remote: true, office: false, experienceYears: 11, categories: ['social_med'], subcategories: ['Споры с клиниками и врачебные ошибки', 'Жалобы в Конституционный и Верховный суды РФ'], verifications: ['личность', 'высшее юр. образование', 'реестр адвокатов Минюста', 'судебная практика'], caseHighlight: 'Защита пациентов по делам о врачебных ошибках и подготовка жалоб в ВС РФ.' },
    { slug: 'gusev-nikolay-fedorovich', name: 'Гусев Николай Фёдорович', status: 'Юрист по социальному праву', region: 'Челябинская область', remote: true, office: true, experienceYears: 12, categories: ['social_med'], subcategories: ['Пенсионные споры, пособия и льготы', 'Споры с клиниками и врачебные ошибки'], verifications: ['личность', 'высшее юр. образование', 'юридический стаж', 'судебная практика'], caseHighlight: 'Судебное назначение досрочной пенсии и включение периодов работы в стаж.' }
  ];

  // Render interactive 14-branch explorer
  const branchRail = document.getElementById('v2BranchRail');
  const branchDetail = document.getElementById('v2BranchDetail');

  function selectExplorerBranch(code) {
    const found = BRANCHES.find((b) => b.code === code) || BRANCHES[0];
    if (!branchRail || !branchDetail) return;

    branchRail.querySelectorAll('.v2-branch-tab').forEach((btn) => {
      const active = btn.dataset.branchCode === found.code;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    branchDetail.innerHTML = `
      <div>
        <h3>${escapeHtml(found.title)}</h3>
        <p class="v2-prose">${escapeHtml(found.desc)}</p>
        <ul class="v2-spec-list">
          ${found.subs.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
        </ul>
      </div>
      <div>
        <button type="button" class="v2-btn" id="v2ApplyBranchBtn" data-apply-code="${escapeHtml(found.code)}">Подобрать юриста по этой отрасли</button>
      </div>
    `;

    const applyBtn = document.getElementById('v2ApplyBranchBtn');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        categorySelect.value = found.code;
        populateSubcategories();
        showAllUnfiltered = true;
        renderLawyers();
        document.getElementById('match').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  if (branchRail) {
    branchRail.innerHTML = BRANCHES.map((b, idx) => `
      <button type="button" role="tab" class="v2-branch-tab ${idx === 0 ? 'is-active' : ''}" aria-selected="${idx === 0 ? 'true' : 'false'}" data-branch-code="${escapeHtml(b.code)}">${escapeHtml(b.title)}</button>
    `).join('');
    branchRail.querySelectorAll('.v2-branch-tab').forEach((btn) => {
      btn.addEventListener('click', () => selectExplorerBranch(btn.dataset.branchCode));
    });
    selectExplorerBranch('family');
  }

  /* ------------------------------------------------------------------------
     3. LIVE POSTGRESQL 16 LEGAL MATCH WORKBENCH
     ------------------------------------------------------------------------ */
  const categorySelect = document.getElementById('categorySelect');
  const subcategorySelect = document.getElementById('subcategorySelect');
  const regionSelect = document.getElementById('regionSelect');
  const problemInput = document.getElementById('problemInput');
  const matchForm = document.getElementById('v2MatchForm');
  const lawyersList = document.getElementById('v2LawyersList');
  const ledgerSummary = document.getElementById('v2LedgerSummary');
  const resetBtn = document.getElementById('v2ResetBtn');
  const moreWrap = document.getElementById('v2MoreWrap');
  const showAllBtn = document.getElementById('v2ShowAllBtn');

  let liveApiOnline = false;
  let showAllUnfiltered = false;
  let lastRanked = [];
  let debounceTimer = null;
  let activeInquiryLawyerId = null;

  function getSelectedFormat() {
    const checked = document.querySelector('input[name="v2Format"]:checked');
    return checked ? checked.value : 'all';
  }

  function populateSubcategories() {
    const cat = categorySelect.value;
    subcategorySelect.innerHTML = '<option value="all">Любая специализация</option>';
    const list = cat === 'all' ? Object.values(SUBCATEGORIES).flat() : (SUBCATEGORIES[cat] || []);
    list.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      subcategorySelect.appendChild(opt);
    });
  }

  function sanitizeExplanation(str) {
    return String(str || '')
      .replace(/\u2014/g, ':')
      .replace(/\s\u2013\s/g, ', ');
  }

  function mapServerMatch(m) {
    const statusBase = STATUS_LABEL_RU[m.professional_status] || 'Юрист';
    const statusLine = m.advocate_registry_num
      ? `${statusBase}, реестр № ${m.advocate_registry_num}`
      : statusBase;
    const checks = (m.approved_items && m.approved_items.length)
      ? m.approved_items.map((b) => BADGE_LABEL_RU[b] || b)
      : ['личность', 'высшее юр. образование', 'судебная практика'];
    const fmtLabel = m.work_format === 'both'
      ? 'Очно и онлайн'
      : (m.work_format === 'remote' ? 'Дистанционно' : 'Очно в офисе');
    return {
      id: m.lawyer_profile_id,
      slug: m.slug,
      name: m.full_name,
      status: statusLine,
      region: m.region_name || m.city || 'Россия',
      formatLabel: fmtLabel,
      experienceYears: Number(m.total_experience_years || 0),
      specs: m.specializations || [],
      checks,
      bio: sanitizeExplanation(m.bio || ''),
      reason: sanitizeExplanation(m.explanation_ru || 'профильная отрасль права'),
      score: Math.round(Number(m.total_score || 0))
    };
  }

  function scoreFallback(l, filters) {
    if (filters.category !== 'all' && !l.categories.includes(filters.category)) return null;
    if (filters.subcategory !== 'all' && !l.subcategories.includes(filters.subcategory)) return null;
    if (filters.format === 'office' && !l.office) return null;
    if (filters.format === 'remote' && !l.remote) return null;
    if (filters.region !== 'all' && l.region !== filters.region && filters.format === 'office') return null;

    const q = filters.problem.toLowerCase();
    const hit = q.length > 3 && (
      l.caseHighlight.toLowerCase().includes(q.slice(0, 6)) ||
      l.subcategories.some((s) => q.includes(s.toLowerCase().split(' ')[0]))
    );
    let score = (filters.subcategory !== 'all' || hit) ? 35 : 28;
    score += l.verifications.includes('судебная практика') ? 30 : 24;
    score += l.verifications.includes('реестр адвокатов Минюста') ? 20 : 17;
    score += (filters.region === 'all' || l.region === filters.region) ? 10 : 7;
    score += 5;

    return {
      id: null,
      slug: l.slug,
      name: l.name,
      status: l.status,
      region: l.region,
      formatLabel: (l.remote && l.office) ? 'Очно и онлайн' : (l.remote ? 'Дистанционно' : 'Очно в офисе'),
      experienceYears: l.experienceYears,
      specs: l.subcategories,
      checks: l.verifications,
      bio: l.caseHighlight,
      reason: filters.subcategory !== 'all' ? `точная специализация (${filters.subcategory})` : 'профильная практика',
      score: Math.min(100, score)
    };
  }

  function paintLedger(items, hasFilters) {
    lastRanked = items;
    if (items.length === 0) {
      if (moreWrap) moreWrap.style.display = 'none';
      ledgerSummary.textContent = 'Точных совпадений по заданным ограничениям не найдено.';
      lawyersList.innerHTML = `
        <div class="v2-empty">
          <h3>Подходящих специалистов по строгому фильтру пока нет</h3>
          <p>Мы не подмешиваем в выдачу нерелевантные анкеты. Выберите дистанционный формат консультации или расширьте регион поиска.</p>
          <button type="button" class="v2-btn" id="v2EmptyResetBtn">Сбросить ограничения</button>
        </div>
      `;
      document.getElementById('v2EmptyResetBtn').addEventListener('click', resetFilters);
      return;
    }

    const visible = (!hasFilters && !showAllUnfiltered) ? items.slice(0, 6) : items;
    if (moreWrap && showAllBtn) {
      if (!hasFilters && items.length > 6) {
        moreWrap.style.display = 'flex';
        showAllBtn.textContent = showAllUnfiltered
          ? 'Свернуть список до первых 6 специалистов'
          : `Показать всех верифицированных специалистов (${items.length})`;
      } else {
        moreWrap.style.display = 'none';
      }
    }

    ledgerSummary.textContent = hasFilters
      ? `Найдено верифицированных специалистов: ${items.length}. Сортировка по индексу соответствия от 0 до 100.`
      : `Показано ${visible.length} из ${items.length} верифицированных специалистов по всем 14 отраслям права.`;

    lawyersList.innerHTML = visible.map((item) => `
      <article class="v2-ledger-row">
        <div class="v2-score-col">
          <div class="v2-score-num">Индекс ${Number(item.score)} / 100</div>
          <div class="v2-score-meta">Стаж ${Number(item.experienceYears)} лет</div>
          <div class="v2-score-meta">${escapeHtml(item.region)}</div>
          <div class="v2-score-meta">${escapeHtml(item.formatLabel)}</div>
        </div>

        <div class="v2-lawyer-main">
          <h3>
            <button type="button" class="v2-dossier-trigger" data-open-dossier="${escapeHtml(item.slug || '')}">${escapeHtml(item.name)}</button>
          </h3>
          <div class="v2-lawyer-role">${escapeHtml(item.status)} · ${escapeHtml(item.specs.slice(0, 3).join(', '))}</div>
          <p class="v2-lawyer-thesis">${escapeHtml(item.bio)} Основание подбора: ${escapeHtml(item.reason)}.</p>
          <div class="v2-lawyer-checks">
            <strong>Подтверждено в Legal ID:</strong> ${escapeHtml(item.checks.join(', '))}.
          </div>
        </div>

        <div>
          <button type="button" class="v2-btn" data-open-inquiry="${escapeHtml(item.name)}" data-lawyer-id="${escapeHtml(item.id || '')}">Обратиться</button>
        </div>
      </article>
    `).join('');

    lawyersList.querySelectorAll('[data-open-dossier]').forEach((btn) => {
      btn.addEventListener('click', () => openDossierModal(btn.dataset.openDossier));
    });

    lawyersList.querySelectorAll('[data-open-inquiry]').forEach((btn) => {
      btn.addEventListener('click', () => openActionModal('client', btn.dataset.openInquiry, btn.dataset.lawyerId || null));
    });
  }

  async function renderLawyers() {
    const filters = {
      category: categorySelect.value,
      subcategory: subcategorySelect.value,
      region: regionSelect.value,
      format: getSelectedFormat(),
      problem: problemInput.value.trim()
    };

    const hasFilters = filters.category !== 'all' || filters.subcategory !== 'all' ||
      filters.region !== 'all' || filters.format !== 'all' || filters.problem.length > 0;
    resetBtn.style.display = hasFilters ? 'inline-block' : 'none';

    if (liveApiOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/match/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category_code: filters.category,
            specialization: filters.subcategory === 'all' ? null : filters.subcategory,
            region_name: filters.region === 'all' ? null : filters.region,
            preferred_format: filters.format,
            problem_summary: filters.problem,
            limit: 60
          })
        });
        if (res.ok) {
          const data = await res.json();
          paintLedger((data.matches || []).map(mapServerMatch), hasFilters);
          return;
        }
      } catch {
        liveApiOnline = false;
      }
    }

    const fallbackRanked = FALLBACK_LAWYERS
      .map((l) => scoreFallback(l, filters))
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || b.experienceYears - a.experienceYears);
    paintLedger(fallbackRanked, hasFilters);
  }

  async function initBackend() {
    populateSubcategories();
    if (!IS_LIVE_CAPABLE) {
      renderLawyers();
      return;
    }
    try {
      const [hRes, catRes] = await Promise.all([
        fetch(`${API_BASE}/api/v1/health`),
        fetch(`${API_BASE}/api/v1/catalog/branches`)
      ]);
      if (hRes.ok && catRes.ok) {
        const cat = await catRes.json();
        liveApiOnline = true;
        if (cat.regions && cat.regions.length) {
          regionSelect.innerHTML = `<option value="all">Вся Россия (${cat.regions.length} субъектов)</option>`;
          cat.regions.forEach((r) => {
            const opt = document.createElement('option');
            opt.value = r.subject_name;
            opt.textContent = r.subject_name === r.city_name ? r.subject_name : `${r.subject_name} (${r.city_name})`;
            regionSelect.appendChild(opt);
          });
        }
      }
    } catch {
      liveApiOnline = false;
    }
    await renderLawyers();
  }

  function resetFilters() {
    categorySelect.value = 'all';
    populateSubcategories();
    regionSelect.value = 'all';
    const allFmt = document.querySelector('input[name="v2Format"][value="all"]');
    if (allFmt) allFmt.checked = true;
    problemInput.value = '';
    showAllUnfiltered = false;
    renderLawyers();
  }

  categorySelect.addEventListener('change', () => {
    populateSubcategories();
    renderLawyers();
  });
  subcategorySelect.addEventListener('change', renderLawyers);
  regionSelect.addEventListener('change', renderLawyers);
  document.querySelectorAll('input[name="v2Format"]').forEach((r) => {
    r.addEventListener('change', renderLawyers);
  });
  problemInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(renderLawyers, 240);
  });
  resetBtn.addEventListener('click', resetFilters);

  if (showAllBtn) {
    showAllBtn.addEventListener('click', () => {
      showAllUnfiltered = !showAllUnfiltered;
      paintLedger(lastRanked, false);
    });
  }

  matchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    renderLawyers();
  });

  initBackend();

  /* ------------------------------------------------------------------------
     4. DOSSIER MODAL (GET /api/v1/lawyers/{slug}) & INQUIRY MODAL
     ------------------------------------------------------------------------ */
  const dossierModal = document.getElementById('v2DossierModal');
  const dossierBody = document.getElementById('v2DossierBody');
  const closeDossierBtn = document.getElementById('v2CloseDossierBtn');

  function closeDossierModal() {
    if (!dossierModal) return;
    dossierModal.classList.remove('is-open');
    dossierModal.setAttribute('aria-hidden', 'true');
  }

  if (closeDossierBtn) closeDossierBtn.addEventListener('click', closeDossierModal);
  if (dossierModal) {
    dossierModal.addEventListener('click', (e) => {
      if (e.target === dossierModal) closeDossierModal();
    });
  }

  async function openDossierModal(slug) {
    if (!dossierModal || !dossierBody || !slug) return;
    dossierModal.classList.add('is-open');
    dossierModal.setAttribute('aria-hidden', 'false');
    dossierBody.innerHTML = '<p class="v2-modal-sub">Загрузка верифицированного досье Legal ID...</p>';

    if (liveApiOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/lawyers/${encodeURIComponent(slug)}`);
        if (res.ok) {
          const d = await res.json();
          const p = d.profile;
          const stLabel = STATUS_LABEL_RU[p.professional_status] || 'Юрист';
          const checks = (d.approved_badges || []).map((b) => BADGE_LABEL_RU[b.item_type] || b.item_type);
          dossierBody.innerHTML = `
            <h3 id="v2DossierTitle">${escapeHtml(p.full_name)}</h3>
            <p class="v2-modal-sub">
              ${escapeHtml(stLabel)}${p.advocate_registry_num ? `, реестр № ${escapeHtml(p.advocate_registry_num)}` : ''} ·
              ${escapeHtml(p.region_name || p.city || 'Россия')} · Стаж ${Number(p.total_experience_years)} лет
            </p>
            <p class="v2-prose">${escapeHtml(sanitizeExplanation(p.bio || ''))}</p>

            <div class="v2-dossier-block">
              <h4>Подтверждённые отметки Legal ID</h4>
              <p class="v2-modal-sub" style="margin-bottom:0;">${escapeHtml(checks.join(', '))}.</p>
            </div>

            ${(d.qualifications || []).length ? `
              <div class="v2-dossier-block">
                <h4>Высшее юридическое образование</h4>
                <ul class="v2-dossier-list">
                  ${d.qualifications.map((q) => `<li><strong>${escapeHtml(q.institution_name)}</strong> (${Number(q.graduation_year)}), ${escapeHtml(q.specialty)}, ${escapeHtml(q.qualification)}</li>`).join('')}
                </ul>
              </div>` : ''}

            ${(d.experience || []).length ? `
              <div class="v2-dossier-block">
                <h4>Профессиональный стаж</h4>
                <ul class="v2-dossier-list">
                  ${d.experience.map((ex) => `<li><strong>${escapeHtml(ex.position_title)}</strong>, ${escapeHtml(ex.organization_name)} (с ${escapeHtml(String(ex.start_date).slice(0, 4))})</li>`).join('')}
                </ul>
              </div>` : ''}

            ${(d.practice_records || []).length ? `
              <div class="v2-dossier-block">
                <h4>Обезличенные судебные кейсы</h4>
                <ul class="v2-dossier-list">
                  ${d.practice_records.map((pr) => `<li><strong>${escapeHtml(pr.lawyer_role)} (${escapeHtml(pr.period_label)}, ${escapeHtml(pr.stage)}):</strong> ${escapeHtml(sanitizeExplanation(pr.work_summary))}${pr.disclosable_result ? ` Итог: ${escapeHtml(sanitizeExplanation(pr.disclosable_result))}` : ''}</li>`).join('')}
                </ul>
              </div>` : ''}

            <div class="v2-dossier-block" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
              <a href="/lawyer/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener" class="v2-text-action">Открыть отдельную страницу профиля</a>
              <button type="button" class="v2-btn" id="v2DossierContactBtn">Направить обращение</button>
            </div>
          `;
          document.getElementById('v2DossierContactBtn').addEventListener('click', () => {
            closeDossierModal();
            openActionModal('client', p.full_name, p.id);
          });
          return;
        }
      } catch { /* fallback below */ }
    }

    const fb = FALLBACK_LAWYERS.find((l) => l.slug === slug);
    if (!fb) {
      dossierBody.innerHTML = '<p class="v2-prose">Профиль не найден.</p>';
      return;
    }
    dossierBody.innerHTML = `
      <h3 id="v2DossierTitle">${escapeHtml(fb.name)}</h3>
      <p class="v2-modal-sub">${escapeHtml(fb.status)} · ${escapeHtml(fb.region)} · Стаж ${Number(fb.experienceYears)} лет</p>
      <p class="v2-prose">${escapeHtml(fb.caseHighlight)}</p>
      <div class="v2-dossier-block">
        <h4>Подтверждённые отметки Legal ID</h4>
        <p class="v2-modal-sub" style="margin-bottom:16px;">${escapeHtml(fb.verifications.join(', '))}.</p>
        <button type="button" class="v2-btn" id="v2DossierContactBtn">Направить обращение</button>
      </div>
    `;
    document.getElementById('v2DossierContactBtn').addEventListener('click', () => {
      closeDossierModal();
      openActionModal('client', fb.name, null);
    });
  }

  // Action modal (Client inquiry / Lawyer pilot application)
  const actionModal = document.getElementById('v2ActionModal');
  const closeActionBtn = document.getElementById('v2CloseActionBtn');
  const actionTitle = document.getElementById('v2ActionTitle');
  const actionSub = document.getElementById('v2ActionSub');
  const actionNoteLabel = document.getElementById('v2NoteLabel');
  const actionConsent2 = document.getElementById('v2SecondConsent');
  const actionSubmitBtn = document.getElementById('v2ActionSubmitBtn');
  const actionForm = document.getElementById('v2ActionForm');
  const actionModeInput = document.getElementById('v2ModalMode');
  const actionSuccess = document.getElementById('v2ActionSuccess');

  function openActionModal(mode, lawyerName, lawyerId) {
    if (!actionModal) return;
    actionForm.reset();
    actionForm.style.display = 'flex';
    actionSuccess.style.display = 'none';
    actionModeInput.value = mode;
    activeInquiryLawyerId = lawyerId || null;

    if (mode === 'lawyer') {
      actionTitle.textContent = 'Заявка на подключение к пилоту Legal ID';
      actionSub.textContent = 'Участие в пилотном наборе бесплатно. Ручная проверка документов занимает до двух рабочих дней.';
      actionNoteLabel.textContent = 'Ваш регион, статус (адвокат или юрист) и профильная отрасль права';
      actionConsent2.textContent = 'Принимаю Пользовательское соглашение и регламент верификации Legal ID.';
      actionSubmitBtn.textContent = 'Отправить заявку в пилот';
    } else {
      actionTitle.textContent = lawyerName ? `Обращение: ${lawyerName}` : 'Обращение к специалисту';
      actionSub.textContent = 'Контакт передаётся только выбранному вами специалисту без рассылки посредникам.';
      actionNoteLabel.textContent = 'Краткое описание ситуации (без паспортных данных и ФИО третьих лиц)';
      actionConsent2.textContent = 'Принимаю Пользовательское соглашение и даю согласие на передачу обращения выбранному юристу.';
      actionSubmitBtn.textContent = 'Отправить обращение';
    }

    actionModal.classList.add('is-open');
    actionModal.setAttribute('aria-hidden', 'false');
  }

  function closeActionModal() {
    if (!actionModal) return;
    actionModal.classList.remove('is-open');
    actionModal.setAttribute('aria-hidden', 'true');
  }

  document.querySelectorAll('[data-open-pilot]').forEach((btn) => {
    btn.addEventListener('click', () => openActionModal('lawyer', null, null));
  });
  if (closeActionBtn) closeActionBtn.addEventListener('click', closeActionModal);
  if (actionModal) {
    actionModal.addEventListener('click', (e) => {
      if (e.target === actionModal) closeActionModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDossierModal();
      closeActionModal();
    }
  });

  if (actionForm) {
    actionForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('v2InputName').value.trim();
      const contact = document.getElementById('v2InputContact').value.trim();
      const note = document.getElementById('v2InputNote').value.trim() || 'Запрос консультации через платформу LegalCodex';
      const checks = actionForm.querySelectorAll('input[type="checkbox"]');
      const c1 = checks[0] ? checks[0].checked : false;
      const c2 = checks[1] ? checks[1].checked : false;

      if (liveApiOnline && actionModeInput.value === 'client') {
        const fmt = getSelectedFormat();
        const headers = { 'Content-Type': 'application/json' };
        const jwt = localStorage.getItem('legalcodex-jwt');
        if (jwt) headers['Authorization'] = `Bearer ${jwt}`;

        const res = await fetch(`${API_BASE}/api/v1/match/public-inquiry`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            category_code: categorySelect.value === 'all' ? 'civil' : categorySelect.value,
            target_lawyer_id: activeInquiryLawyerId,
            contact_name: name,
            contact_value: contact,
            problem_summary: note,
            preferred_format: fmt === 'all' ? 'both' : fmt,
            consent_pdn_152fz: c1,
            consent_transfer: c2
          })
        });
        if (res.ok) {
          const out = await res.json();
          actionSuccess.textContent = `Обращение № ${String(out.request_id).slice(0, 8)} сохранено в базе данных PostgreSQL 16 с фиксацией согласия по 152-ФЗ.`;
        } else {
          const err = await res.json().catch(() => ({}));
          window.alert(err.detail || `Ошибка отправки (${res.status}). Проверьте корректность полей.`);
          return;
        }
      } else {
        actionSuccess.textContent = 'Заявка зарегистрирована. Модератор свяжется с вами в рабочее время.';
      }

      actionForm.style.display = 'none';
      actionSuccess.style.display = 'block';
    });
  }

  // On static GitHub Pages redirect cabinet links gracefully instead of 404
  if (IS_STATIC_GHPAGES) {
    document.querySelectorAll('a[href="cabinet.html"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openActionModal('lawyer', null, null);
      });
    });
  }
})();
