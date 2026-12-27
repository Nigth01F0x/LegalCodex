/* ==========================================================================
   LegalCodex — Release-Grade Interactive Landing & Live Legal Match Client
   1. Light / Dark Theme + Session-Aware Header
   2. Full-Screen Hero Slider (rAF-synced, zero freeze) + Scroll Reveal
   3. Live PostgreSQL 16 Legal Match Engine (POST /api/v1/match/search)
      with graceful 14-branch offline fallback for GitHub Pages
   4. XSS-Hardened Legal ID Public Cards, Profile Dossier Modal & Inquiry API
   ========================================================================== */

(function () {
  'use strict';

  const IS_STATIC_GHPAGES = window.location.hostname.endsWith('.github.io') || window.location.protocol === 'file:';
  const IS_LOCAL_API = !IS_STATIC_GHPAGES;
  const API_BASE = (['127.0.0.1', 'localhost'].includes(window.location.hostname) && window.location.port !== '8000')
    ? 'http://127.0.0.1:8000'
    : '';

  /* Strict HTML escaping helper (BUG-06 fix: prevents Stored XSS on public directory) */
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(name) {
    return (name || 'LC').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'LC';
  }

  /* ------------------------------------------------------------------------
     0. DARK / LIGHT THEME TOGGLE (Persisted in localStorage)
     ------------------------------------------------------------------------ */
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const mobileThemeToggleBtn = document.getElementById('mobileThemeToggleBtn');
  const mobileThemeLabel = document.getElementById('mobileThemeLabel');
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  const rootEl = document.documentElement;
  const savedTheme = localStorage.getItem('legalcodex-theme');

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    if (isDark) rootEl.setAttribute('data-theme', 'dark');
    else rootEl.removeAttribute('data-theme');
    if (mobileThemeLabel) mobileThemeLabel.textContent = isDark ? 'Светлая тема' : 'Тёмная тема';
    if (metaThemeColor) metaThemeColor.setAttribute('content', isDark ? '#07090D' : '#0B1D36');
    localStorage.setItem('legalcodex-theme', isDark ? 'dark' : 'light');
  }

  applyTheme(savedTheme === 'dark' ? 'dark' : 'light');

  function toggleTheme() {
    applyTheme(rootEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  }

  if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggleTheme);
  if (mobileThemeToggleBtn) mobileThemeToggleBtn.addEventListener('click', toggleTheme);

  try {
    const savedUserRaw = localStorage.getItem('legalcodex-user');
    const savedToken = localStorage.getItem('legalcodex-jwt');
    if (savedUserRaw && savedToken) {
      const u = JSON.parse(savedUserRaw);
      const shortName = (u.full_name || 'Кабинет').split(/\s+/)[0];
      const headerAuthBtn = document.getElementById('headerAuthBtn');
      const mobileAuthBtn = document.getElementById('mobileAuthBtn');
      if (headerAuthBtn) headerAuthBtn.textContent = `Кабинет · ${shortName}`;
      if (mobileAuthBtn) mobileAuthBtn.textContent = `Личный кабинет (${shortName})`;
    }
  } catch { /* ignore */ }

  /* ------------------------------------------------------------------------
     1. MINIMALIST HEADER (Transparent on Scroll) + STICKY MOBILE BOTTOM BAR
     ------------------------------------------------------------------------ */
  const header = document.getElementById('siteHeader');
  const mobileBottomBar = document.getElementById('mobileBottomBar');
  const handleScroll = () => {
    const y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 36);
    if (mobileBottomBar) mobileBottomBar.classList.toggle('is-visible', y > 320);
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  /* ------------------------------------------------------------------------
     2. FULL-BLEED HERO SLIDER (Single rAF clock — never freezes or desyncs)
     ------------------------------------------------------------------------ */
  const heroSection = document.getElementById('heroSection');
  const slides = Array.from(document.querySelectorAll('.hero-slide'));
  const tabs = Array.from(document.querySelectorAll('.slider-tab'));
  const tabFills = tabs.map((tab) => tab.querySelector('.slider-tab-fill'));

  let currentSlide = 0;
  let slideStartTime = performance.now();
  const SLIDE_DURATION = 6500;

  function goToSlide(index) {
    const total = slides.length;
    if (!total) return;
    currentSlide = (index + total) % total;
    slideStartTime = performance.now();

    slides.forEach((slide, idx) => slide.classList.toggle('is-active', idx === currentSlide));
    tabs.forEach((tab, idx) => {
      const isActive = idx === currentSlide;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      if (tabFills[idx]) tabFills[idx].style.transform = 'scaleX(0)';
    });
  }

  function tickSlider(now) {
    const elapsed = now - slideStartTime;
    const progress = Math.min(Math.max(elapsed / SLIDE_DURATION, 0), 1);
    if (tabFills[currentSlide]) tabFills[currentSlide].style.transform = `scaleX(${progress})`;
    if (progress >= 1) goToSlide(currentSlide + 1);
    requestAnimationFrame(tickSlider);
  }

  tabs.forEach((tab) => tab.addEventListener('click', () => goToSlide(Number(tab.dataset.target))));

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) slideStartTime = performance.now();
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight') goToSlide(currentSlide + 1);
    if (e.key === 'ArrowLeft') goToSlide(currentSlide - 1);
  });

  let touchStartX = 0;
  if (heroSection) {
    heroSection.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
    heroSection.addEventListener('touchend', (e) => {
      const diff = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(diff) > 50) goToSlide(diff < 0 ? currentSlide + 1 : currentSlide - 1);
    }, { passive: true });
  }

  goToSlide(0);
  requestAnimationFrame(tickSlider);

  /* ------------------------------------------------------------------------
     2.5. SCROLL-REVEAL ENGINE (Initialized BEFORE lawyer cards render)
     ------------------------------------------------------------------------ */
  let revealObserver = null;

  function observeScrollRevealElements(nodeList, instantCascade) {
    const items = Array.from(nodeList);
    items.forEach((el, idx) => {
      el.classList.add('reveal-on-scroll');
      el.classList.remove('is-visible');
      el.style.setProperty('--reveal-delay', `${Math.min(idx % 4, 3) * 70}ms`);

      if (instantCascade || !revealObserver) {
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-visible')));
      } else {
        revealObserver.observe(el);
      }
    });
  }

  function initScrollReveal() {
    if (!('IntersectionObserver' in window)) return;
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });

    document.querySelectorAll('.section-header, .match-card, .all-branches-bar, .b2b-banner, .footer-bottom').forEach((el) => {
      el.classList.add('reveal-on-scroll');
      el.style.setProperty('--reveal-delay', '0ms');
      revealObserver.observe(el);
    });

    [
      '.metrics-grid .metric-item',
      '.practices-grid .practice-panel',
      '.steps-grid .step-card',
      '.security-grid .security-card',
      '.faq-list .faq-item',
      '.footer-grid > div'
    ].forEach((sel) => observeScrollRevealElements(document.querySelectorAll(sel), false));
  }

  initScrollReveal();

  /* ------------------------------------------------------------------------
     3. ALL 14 RUSSIAN BRANCHES OF LAW + LIVE POSTGRESQL LEGAL MATCH ENGINE
     ------------------------------------------------------------------------ */
  const SUBCATEGORIES = {
    family: ['Расторжение брака', 'Раздел имущества', 'Алиментные обязательства', 'Определение места жительства детей', 'Определение порядка общения с детьми', 'Установление и оспаривание отцовства', 'Брачные договоры'],
    civil: ['Договорные споры', 'Взыскание задолженности', 'Наследственные споры', 'Жилищные споры', 'Имущественные споры', 'Защита прав потребителей', 'Возмещение ущерба', 'Сделки с недвижимостью'],
    criminal: ['Экономические преступления', 'Защита на следствии и в суде', 'Защита прав потерпевших', 'Уголовные дела по ДТП'],
    labor: ['Незаконное увольнение и восстановление', 'Взыскание заработной платы и компенсаций', 'Трудовые договоры и споры с работодателем'],
    tax: ['Налоговые проверки и споры с ФНС', 'Налоговое консультирование и вычеты', 'Оспаривание доначислений и штрафов'],
    administrative: ['Споры по ДТП, ОСАГО и КАСКО', 'Защита от лишения водительских прав', 'Обжалование постановлений и штрафов госорганов'],
    corporate: ['Арбитражные споры между юрлицами', 'Корпоративные конфликты и доли в ООО', 'Регистрация, реорганизация и сопровождение бизнеса'],
    bankruptcy: ['Банкротство физических лиц', 'Банкротство юридических лиц и субсидиарная ответственность', 'Споры с банками, МФО и приставами (ФССП)'],
    land: ['Споры о границах и праве на земельные участки', 'Споры с застройщиками и ДДУ', 'Оспаривание кадастровой стоимости'],
    ip_it: ['Авторское право, товарные знаки и патенты', 'IT-договоры, SaaS и комплаенс 152-ФЗ', 'Защита чести, достоинства и деловой репутации в сети'],
    migration: ['РВП, ВНЖ и гражданство РФ', 'Снятие запрета на въезд и обжалование выдворения'],
    military: ['Споры военнослужащих, выплаты и льготы', 'Правовое сопровождение призывников'],
    customs: ['Таможенные споры и корректировка стоимости', 'Внешнеэкономические контракты и валютный контроль'],
    social_med: ['Споры с клиниками и врачебные ошибки', 'Пенсионные споры, пособия и льготы', 'Жалобы в Конституционный и Верховный суды РФ']
  };

  const STATUS_LABEL_RU = {
    advocate: 'Адвокат',
    lawyer: 'Юрист',
    ip_lawyer: 'Частнопрактикующий юрист · ИП',
    law_firm_rep: 'Юридическая компания',
    other: 'Специалист права'
  };

  const BADGE_LABEL_RU = {
    identity: 'Личность',
    education: 'Образование',
    advocate_status: 'Статус адвоката',
    work_experience: 'Опыт работы',
    practical_experience: 'Практический опыт'
  };

  // Static fallback dataset covering all 14 branches (used ONLY when API is unavailable, e.g. GitHub Pages)
  const FALLBACK_LAWYERS = [
    { slug: 'sokolov-aleksey-dmitrievich', name: 'Соколов Алексей Дмитриевич', status: 'Адвокат · Реестр г. Москвы', region: 'Москва', remote: true, office: true, experienceYears: 14, categories: ['family', 'civil'], subcategories: ['Раздел имущества', 'Брачные договоры', 'Сделки с недвижимостью'], verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'], caseHighlight: 'Подтверждённая практика по разделу ипотечной недвижимости и долей в бизнесе.', available: true },
    { slug: 'morozova-elena-viktorovna', name: 'Морозова Елена Викторовна', status: 'Адвокат · АП Санкт-Петербурга', region: 'Санкт-Петербург', remote: true, office: true, experienceYears: 11, categories: ['family'], subcategories: ['Расторжение брака', 'Алиментные обязательства', 'Определение места жительства детей'], verifications: ['Личность', 'Образование', 'Статус адвоката', 'Опыт работы'], caseHighlight: 'Сложные семейные споры с несовершеннолетними и взыскание алиментов.', available: true },
    { slug: 'gromov-dmitriy-sergeevich', name: 'Громов Дмитрий Сергеевич', status: 'Частнопрактикующий юрист · ИП', region: 'Москва', remote: true, office: true, experienceYears: 9, categories: ['civil'], subcategories: ['Договорные споры', 'Взыскание задолженности', 'Защита прав потребителей', 'Возмещение ущерба'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Взыскание задолженностей по договорам займа и защита прав потребителей.', available: true },
    { slug: 'kovaleva-natalya-andreevna', name: 'Ковалёва Наталья Андреевна', status: 'Адвокат · АП Краснодарского края', region: 'Краснодарский край', remote: true, office: true, experienceYears: 12, categories: ['civil'], subcategories: ['Наследственные споры', 'Жилищные споры', 'Имущественные споры'], verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'], caseHighlight: 'Наследственные споры, оспаривание завещаний и признание права собственности.', available: true },
    { slug: 'belov-viktor-nikolaevich', name: 'Белов Виктор Николаевич', status: 'Адвокат · Реестр г. Москвы', region: 'Москва', remote: true, office: true, experienceYears: 16, categories: ['criminal'], subcategories: ['Экономические преступления', 'Защита на следствии и в суде'], verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'], caseHighlight: 'Защита предпринимателей и руководителей на стадии доследственной проверки и в суде.', available: true },
    { slug: 'zaharova-irina-pavlovna', name: 'Захарова Ирина Павловна', status: 'Адвокат · Свердловская область', region: 'Свердловская область', remote: true, office: true, experienceYears: 13, categories: ['criminal'], subcategories: ['Защита прав потерпевших', 'Уголовные дела по ДТП', 'Защита на следствии и в суде'], verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'], caseHighlight: 'Представление потерпевших и защита по делам о ДТП с тяжкими последствиями.', available: true },
    { slug: 'tihonova-olga-mihaylovna', name: 'Тихонова Ольга Михайловна', status: 'Юрист · Трудовое право', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 10, categories: ['labor'], subcategories: ['Незаконное увольнение и восстановление', 'Взыскание заработной платы и компенсаций'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Восстановление на работе и взыскание среднего заработка за вынужденный прогул.', available: true },
    { slug: 'safonov-artem-igorevich', name: 'Сафонов Артём Игоревич', status: 'Юридическая компания', region: 'Новосибирская область', remote: true, office: true, experienceYears: 8, categories: ['labor'], subcategories: ['Трудовые договоры и споры с работодателем', 'Взыскание заработной платы и компенсаций'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Кадровый аудит, споры по ГПХ и защита в ГИТ.', available: true },
    { slug: 'kravcov-roman-vladimirovich', name: 'Кравцов Роман Владимирович', status: 'Юридическая компания', region: 'Москва', remote: true, office: true, experienceYears: 15, categories: ['tax'], subcategories: ['Налоговые проверки и споры с ФНС', 'Оспаривание доначислений и штрафов'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Сопровождение выездных проверок ФНС и оспаривание доначислений в арбитраже.', available: true },
    { slug: 'nikitina-marina-olegovna', name: 'Никитина Марина Олеговна', status: 'Частнопрактикующий юрист · ИП', region: 'Республика Татарстан', remote: true, office: false, experienceYears: 11, categories: ['tax'], subcategories: ['Налоговое консультирование и вычеты', 'Налоговые проверки и споры с ФНС'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Налоговое планирование для ИП, самозанятых и малого бизнеса.', available: true },
    { slug: 'kuznecov-pavel-evgenevich', name: 'Кузнецов Павел Евгеньевич', status: 'Юрист · Автоправо', region: 'Московская область', remote: true, office: true, experienceYears: 9, categories: ['administrative'], subcategories: ['Споры по ДТП, ОСАГО и КАСКО', 'Защита от лишения водительских прав'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Взыскание выплат по ОСАГО/КАСКО и защита водительских прав в суде.', available: true },
    { slug: 'fedorova-svetlana-yurevna', name: 'Фёдорова Светлана Юрьевна', status: 'Частнопрактикующий юрист · ИП', region: 'Нижегородская область', remote: true, office: false, experienceYears: 7, categories: ['administrative'], subcategories: ['Обжалование постановлений и штрафов госорганов', 'Защита от лишения водительских прав'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Обжалование постановлений по КоАП РФ, ГИБДД и Роспотребнадзора.', available: true },
    { slug: 'orlov-konstantin-aleksandrovich', name: 'Орлов Константин Александрович', status: 'Юридическая компания', region: 'Москва', remote: true, office: true, experienceYears: 14, categories: ['corporate'], subcategories: ['Арбитражные споры между юрлицами', 'Корпоративные конфликты и доли в ООО'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Уставы, корпоративные договоры ООО, защита долей и арбитражные споры.', available: true },
    { slug: 'vetrova-anna-dmitrievna', name: 'Ветрова Анна Дмитриевна', status: 'Адвокат · АП Санкт-Петербурга', region: 'Санкт-Петербург', remote: true, office: true, experienceYears: 12, categories: ['corporate'], subcategories: ['Арбитражные споры между юрлицами', 'Регистрация, реорганизация и сопровождение бизнеса'], verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'], caseHighlight: 'Оспаривание крупных сделок, инвестиционные раунды и дебиторка.', available: true },
    { slug: 'egorov-sergey-anatolevich', name: 'Егоров Сергей Анатольевич', status: 'Частнопрактикующий юрист · ИП', region: 'Самарская область', remote: true, office: false, experienceYears: 10, categories: ['bankruptcy'], subcategories: ['Банкротство физических лиц', 'Споры с банками, МФО и приставами (ФССП)'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Законное списание долгов по 127-ФЗ и снятие арестов ФССП.', available: true },
    { slug: 'lebedeva-tatyana-sergeevna', name: 'Лебедева Татьяна Сергеевна', status: 'Юрист · Банкротство', region: 'Ростовская область', remote: true, office: true, experienceYears: 8, categories: ['bankruptcy'], subcategories: ['Банкротство юридических лиц и субсидиарная ответственность', 'Споры с банками, МФО и приставами (ФССП)'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Защита руководителей и учредителей от субсидиарной ответственности.', available: true },
    { slug: 'volkov-igor-olegovich', name: 'Волков Игорь Олегович', status: 'Юридическая компания', region: 'Свердловская область', remote: true, office: true, experienceYears: 11, categories: ['land'], subcategories: ['Споры с застройщиками и ДДУ', 'Споры о границах и праве на земельные участки', 'Оспаривание кадастровой стоимости'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Споры по ДДУ (214-ФЗ), межевание и снижение кадастровой стоимости.', available: true },
    { slug: 'polyakova-ekaterina-vasilevna', name: 'Полякова Екатерина Васильевна', status: 'Юрист · Земельное право', region: 'Краснодарский край', remote: true, office: true, experienceYears: 9, categories: ['land'], subcategories: ['Споры о границах и праве на земельные участки', 'Оспаривание кадастровой стоимости'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Устранение реестровых ошибок ЕГРН и оформление земельных участков.', available: true },
    { slug: 'smirnov-denis-alekseevich', name: 'Смирнов Денис Алексеевич', status: 'Юридическая компания', region: 'Москва', remote: true, office: false, experienceYears: 9, categories: ['ip_it'], subcategories: ['IT-договоры, SaaS и комплаенс 152-ФЗ', 'Авторское право, товарные знаки и патенты'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Передача прав на ПО, комплаенс 152-ФЗ (РКН) и регистрация товарных знаков.', available: true },
    { slug: 'romanova-darya-andreevna', name: 'Романова Дарья Андреевна', status: 'Частнопрактикующий юрист · ИП', region: 'Республика Татарстан', remote: true, office: false, experienceYears: 7, categories: ['ip_it'], subcategories: ['Авторское право, товарные знаки и патенты', 'Защита чести, достоинства и деловой репутации в сети'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Защита авторских прав на код и контент, споры в СИП.', available: true },
    { slug: 'vasilev-andrey-petrovich', name: 'Васильев Андрей Петрович', status: 'Юрист · Миграционное право', region: 'Москва', remote: true, office: true, experienceYears: 10, categories: ['migration'], subcategories: ['РВП, ВНЖ и гражданство РФ', 'Снятие запрета на въезд и обжалование выдворения'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Оформление РВП, ВНЖ, гражданства РФ и обжалование отказов МВД.', available: true },
    { slug: 'soloveva-yuliya-nikolaevna', name: 'Соловьёва Юлия Николаевна', status: 'Частнопрактикующий юрист · ИП', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 8, categories: ['migration'], subcategories: ['Снятие запрета на въезд и обжалование выдворения', 'РВП, ВНЖ и гражданство РФ'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Снятие запретов на въезд и отмена административного выдворения.', available: true },
    { slug: 'medvedev-oleg-viktorovich', name: 'Медведев Олег Викторович', status: 'Адвокат · Брянская область', region: 'Брянская область', remote: true, office: true, experienceYears: 15, categories: ['military'], subcategories: ['Споры военнослужащих, выплаты и льготы', 'Правовое сопровождение призывников'], verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'], caseHighlight: 'Защита прав военнослужащих, жилищные субсидии (НИС) и выплаты.', available: true },
    { slug: 'komarov-ilya-romanovich', name: 'Комаров Илья Романович', status: 'Юрист · Военное право', region: 'Воронежская область', remote: true, office: false, experienceYears: 9, categories: ['military'], subcategories: ['Правовое сопровождение призывников', 'Споры военнослужащих, выплаты и льготы'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Правовая помощь по категориям годности, отсрочкам и ВВК.', available: true },
    { slug: 'chernov-maksim-valerevich', name: 'Чернов Максим Валерьевич', status: 'Юридическая компания', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 13, categories: ['customs'], subcategories: ['Таможенные споры и корректировка стоимости', 'Внешнеэкономические контракты и валютный контроль'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Оспаривание КТС, классификации ТН ВЭД и возврат пошлин.', available: true },
    { slug: 'vlasova-kseniya-igorevna', name: 'Власова Ксения Игоревна', status: 'Юрист · ВЭД и таможня', region: 'Приморский край', remote: true, office: false, experienceYears: 10, categories: ['customs'], subcategories: ['Внешнеэкономические контракты и валютный контроль', 'Таможенные споры и корректировка стоимости'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'ВЭД-контракты с Азией/ЕАЭС и защита по валютному контролю.', available: true },
    { slug: 'orlova-marina-pavlovna', name: 'Орлова Марина Павловна', status: 'Адвокат · Реестр г. Москвы', region: 'Москва', remote: true, office: false, experienceYears: 11, categories: ['social_med'], subcategories: ['Споры с клиниками и врачебные ошибки', 'Жалобы в Конституционный и Верховный суды РФ'], verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'], caseHighlight: 'Защита прав пациентов, экспертизы СМЭ и жалобы в ВС/КС РФ.', available: true },
    { slug: 'gusev-nikolay-fedorovich', name: 'Гусев Николай Фёдорович', status: 'Юрист · Социальное право', region: 'Челябинская область', remote: true, office: true, experienceYears: 12, categories: ['social_med'], subcategories: ['Пенсионные споры, пособия и льготы', 'Споры с клиниками и врачебные ошибки'], verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'], caseHighlight: 'Включение льготного стажа, споры с СФР и досрочные пенсии.', available: true }
  ];

  const categorySelect = document.getElementById('categorySelect');
  const subcategorySelect = document.getElementById('subcategorySelect');
  const regionSelect = document.getElementById('regionSelect');
  const formatSelect = document.getElementById('formatSelect');
  const problemInput = document.getElementById('problemInput');
  const matchForm = document.getElementById('legalMatchForm');
  const lawyersGrid = document.getElementById('lawyersGrid');
  const matchSummaryText = document.getElementById('matchSummaryText');
  const resetFilterBtn = document.getElementById('resetFilterBtn');
  const matchLivePill = document.getElementById('matchLivePill');
  const matchLiveText = document.getElementById('matchLiveText');
  const matchCounterPill = document.getElementById('matchCounterPill');
  const lawyersMoreWrap = document.getElementById('lawyersMoreWrap');
  const showAllLawyersBtn = document.getElementById('showAllLawyersBtn');

  let liveApiOnline = false;
  let showAllUnfiltered = false;
  let lastRankedItems = [];
  let searchDebounceTimer = null;
  let activeInquiryLawyer = null;

  function syncBranchChips() {
    const selected = categorySelect.value;
    document.querySelectorAll('[data-pick-branch]').forEach((chip) => {
      chip.classList.toggle('is-selected', chip.dataset.pickBranch === selected);
    });
  }

  function populateSubcategories() {
    const cat = categorySelect.value;
    subcategorySelect.innerHTML = '<option value="all">Любая подкатегория</option>';
    const items = cat === 'all' ? Object.values(SUBCATEGORIES).flat() : (SUBCATEGORIES[cat] || []);
    items.forEach((sub) => {
      const opt = document.createElement('option');
      opt.value = sub;
      opt.textContent = sub;
      subcategorySelect.appendChild(opt);
    });
    syncBranchChips();
  }

  document.querySelectorAll('[data-pick-branch]').forEach((chip) => {
    chip.addEventListener('click', () => {
      categorySelect.value = chip.dataset.pickBranch;
      populateSubcategories();
      showAllUnfiltered = true;
      renderLawyers(true);
      const matchEl = document.getElementById('match');
      if (matchEl) matchEl.scrollIntoView({ behavior: 'smooth' });
    });
  });

  function mapServerMatchToCard(m) {
    const statusBase = STATUS_LABEL_RU[m.professional_status] || 'Юрист';
    const statusLine = m.advocate_registry_num
      ? `${statusBase} · Реестр ${m.advocate_registry_num}`
      : statusBase;
    const badges = (m.approved_items && m.approved_items.length)
      ? m.approved_items.map((b) => BADGE_LABEL_RU[b] || b)
      : ['Личность', 'Образование', 'Практический опыт'];
    return {
      lawyer: {
        id: m.lawyer_profile_id,
        slug: m.slug,
        initials: getInitials(m.full_name),
        name: m.full_name,
        status: statusLine,
        region: m.region_name || m.city || 'РФ',
        remote: m.work_format === 'remote' || m.work_format === 'both',
        office: m.work_format === 'office' || m.work_format === 'both',
        experienceYears: Number(m.total_experience_years || 0),
        subcategories: m.specializations || [],
        verifications: badges,
        caseHighlight: m.bio || '',
        isTester: Boolean(m.is_tester),
        testerLabel: m.tester_label || 'QA'
      },
      score: Math.round(Number(m.total_score || 0)),
      reasonText: m.explanation_ru || 'профильная отрасль права'
    };
  }

  function scoreFallbackLawyer(lawyer, filters) {
    const catMatch = filters.category === 'all' || lawyer.categories.includes(filters.category);
    const subMatch = filters.subcategory === 'all' || lawyer.subcategories.includes(filters.subcategory);
    if (!catMatch) return null;
    if (filters.subcategory !== 'all' && !subMatch) return null;
    if (filters.format === 'office' && !lawyer.office) return null;
    if (filters.format === 'remote' && !lawyer.remote) return null;
    if (filters.region !== 'all' && lawyer.region !== filters.region && filters.format === 'office') return null;

    const textLower = filters.problemText.toLowerCase();
    const keywordHit = textLower.length > 3 && (
      lawyer.caseHighlight.toLowerCase().includes(textLower.slice(0, 6)) ||
      lawyer.subcategories.some((s) => textLower.includes(s.toLowerCase().split(' ')[0]))
    );

    let score = 0;
    const reasons = [];
    score += (filters.subcategory !== 'all' || keywordHit) ? 35 : 28;
    reasons.push(filters.subcategory !== 'all' ? `точная специализация: «${filters.subcategory}»` : (keywordHit ? 'совпадение по сути ситуации' : 'профильная отрасль права'));
    score += lawyer.verifications.includes('Практический опыт') ? 30 : 24;
    reasons.push(`стаж ${lawyer.experienceYears} лет`);
    score += lawyer.verifications.includes('Статус адвоката') ? 20 : 17;
    if (filters.region === 'all' || lawyer.region === filters.region) {
      score += 10;
      reasons.push(lawyer.region);
    } else if (lawyer.remote) {
      score += 7;
      reasons.push('дистанционно по всей РФ');
    }
    if (lawyer.available) score += 5;

    return {
      lawyer: { ...lawyer, initials: getInitials(lawyer.name), isTester: false },
      score: Math.min(100, score),
      reasonText: reasons.join(' · ')
    };
  }

  function paintLawyersGrid(ranked, hasActiveFilters, isFiltered) {
    lastRankedItems = ranked;
    if (matchCounterPill) {
      matchCounterPill.textContent = `Найдено: ${ranked.length} спец. · 14 отраслей`;
    }

    if (ranked.length === 0) {
      if (lawyersMoreWrap) lawyersMoreWrap.style.display = 'none';
      matchSummaryText.textContent = 'По строго заданным параметрам совпадений не найдено.';
      lawyersGrid.innerHTML = `
        <div class="empty-match-state">
          <h3 class="empty-match-title">Подходящих специалистов по точному фильтру пока нет</h3>
          <p class="empty-match-desc">
            В соответствии с принципом честной выдачи LegalCodex мы не показываем нерелевантных юристов. Попробуйте выбрать «Дистанционно (вся РФ)» или расширить регион.
          </p>
          <button type="button" class="btn btn-navy" id="inlineResetBtn">Показать всех проверенных юристов</button>
        </div>
      `;
      document.getElementById('inlineResetBtn').addEventListener('click', resetFilters);
      return;
    }

    const visibleList = (!hasActiveFilters && !showAllUnfiltered) ? ranked.slice(0, 6) : ranked;

    if (lawyersMoreWrap && showAllLawyersBtn) {
      if (!hasActiveFilters && ranked.length > 6) {
        lawyersMoreWrap.style.display = 'flex';
        showAllLawyersBtn.textContent = showAllUnfiltered
          ? 'Свернуть до топ-6 специалистов'
          : `Показать всех проверенных специалистов (${ranked.length})`;
      } else {
        lawyersMoreWrap.style.display = 'none';
      }
    }

    matchSummaryText.textContent = hasActiveFilters
      ? `Найдено ${ranked.length} проверенных специалистов (${liveApiOnline ? 'PostgreSQL 16 Live' : 'демо-реестр'}). Отсортировано по прозрачному рейтингу 0–100.`
      : `Показано ${visibleList.length} из ${ranked.length} верифицированных специалистов по всем 14 отраслям права РФ.`;

    lawyersGrid.innerHTML = visibleList.map(({ lawyer, score, reasonText }) => `
      <article class="lawyer-card">
        <div>
          <div class="lawyer-card-top">
            <div class="lawyer-identity">
              <div class="lawyer-avatar">${escapeHtml(lawyer.initials)}</div>
              <div>
                <h3 class="lawyer-name">${escapeHtml(lawyer.name)}</h3>
                <div class="lawyer-meta">
                  ${escapeHtml(lawyer.status)} · ${escapeHtml(lawyer.region)}
                  ${lawyer.isTester ? ` · <strong>[QA]</strong>` : ''}
                </div>
              </div>
            </div>
            <div class="match-score-badge" title="Прозрачный балл соответствия Legal Match">
              <span class="match-score-num">${Number(score)}/100</span>
              <span class="match-score-lbl">Match</span>
            </div>
          </div>

          <ul class="verification-list" aria-label="Отметки подтверждения">
            ${lawyer.verifications.map((v) => `<li class="verification-badge">✓ ${escapeHtml(v)}</li>`).join('')}
          </ul>

          <div class="lawyer-specs">
            ${lawyer.subcategories.slice(0, 4).map((s) => `<span class="spec-tag">${escapeHtml(s)}</span>`).join('')}
          </div>

          <div class="match-reason-box">
            <strong>Почему подходит:</strong> ${escapeHtml(reasonText)}. ${escapeHtml(lawyer.caseHighlight)}
          </div>
        </div>

        <div class="lawyer-card-footer">
          <div class="lawyer-exp">Стаж: <strong>${Number(lawyer.experienceYears)} лет</strong> · ${lawyer.remote ? 'Онлайн / РФ' : 'Очно'}</div>
          <div class="lawyer-card-actions">
            <button type="button" class="btn btn-outline-navy btn-sm" data-view-profile="${escapeHtml(lawyer.slug || '')}">Legal ID</button>
            <button type="button" class="btn btn-navy btn-sm" data-contact-lawyer="${escapeHtml(lawyer.name)}" data-contact-id="${escapeHtml(lawyer.id || '')}">Обратиться</button>
          </div>
        </div>
      </article>
    `).join('');

    lawyersGrid.querySelectorAll('[data-contact-lawyer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openModal('client', btn.dataset.contactLawyer, btn.dataset.contactId || null);
      });
    });

    lawyersGrid.querySelectorAll('[data-view-profile]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openProfileModal(btn.dataset.viewProfile);
      });
    });

    if (typeof observeScrollRevealElements === 'function') {
      // Always reveal dynamically rendered lawyer cards immediately to prevent blank gaps
      observeScrollRevealElements(lawyersGrid.querySelectorAll('.lawyer-card'), true);
    }
  }

  async function renderLawyers(isFiltered) {
    const filters = {
      category: categorySelect.value,
      subcategory: subcategorySelect.value,
      region: regionSelect.value,
      format: formatSelect.value,
      problemText: problemInput.value.trim()
    };

    const hasActiveFilters = filters.category !== 'all' || filters.subcategory !== 'all' ||
      filters.region !== 'all' || filters.format !== 'all' || filters.problemText.length > 0;

    resetFilterBtn.style.display = hasActiveFilters ? 'inline-flex' : 'none';
    syncBranchChips();

    if (liveApiOnline) {
      try {
        // Public landing showcase intentionally queries anonymously so all visitors
        // see the clean 28-lawyer production catalog (QA testers stay isolated in cabinet.html)
        const res = await fetch(`${API_BASE}/api/v1/match/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category_code: filters.category,
            specialization: filters.subcategory === 'all' ? null : filters.subcategory,
            region_name: filters.region === 'all' ? null : filters.region,
            preferred_format: filters.format,
            problem_summary: filters.problemText,
            limit: 60
          })
        });
        if (res.ok) {
          const data = await res.json();
          const ranked = (data.matches || []).map(mapServerMatchToCard);
          paintLawyersGrid(ranked, hasActiveFilters, isFiltered);
          return;
        }
      } catch {
        liveApiOnline = false;
      }
    }

    const ranked = FALLBACK_LAWYERS
      .map((l) => scoreFallbackLawyer(l, filters))
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || b.lawyer.experienceYears - a.lawyer.experienceYears);

    paintLawyersGrid(ranked, hasActiveFilters, isFiltered);
  }

  async function initLiveBackendCatalog() {
    if (!IS_LOCAL_API) {
      if (matchLiveText) matchLiveText.textContent = 'Демо-реестр LegalCodex · 14 отраслей · 28 профилей';
      populateSubcategories();
      renderLawyers(false);
      return;
    }
    try {
      const [hRes, catRes] = await Promise.all([
        fetch(`${API_BASE}/api/v1/health`),
        fetch(`${API_BASE}/api/v1/catalog/branches`)
      ]);
      if (hRes.ok && catRes.ok) {
        const health = await hRes.json();
        const cat = await catRes.json();
        liveApiOnline = true;
        if (matchLivePill) matchLivePill.classList.add('is-live');
        if (matchLiveText) {
          matchLiveText.textContent = `PostgreSQL 16 Live · ${health.tables} табл. · ${cat.branches_count} отраслей (${cat.specializations_count} спец.)`;
        }
        // Populate live regions from PostgreSQL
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
      if (matchLiveText) matchLiveText.textContent = 'Демо-реестр LegalCodex · 14 отраслей · 28 профилей';
    }
    populateSubcategories();
    await renderLawyers(false);
  }

  function resetFilters() {
    categorySelect.value = 'all';
    populateSubcategories();
    regionSelect.value = 'all';
    formatSelect.value = 'all';
    problemInput.value = '';
    showAllUnfiltered = false;
    renderLawyers(false);
  }

  categorySelect.addEventListener('change', () => {
    populateSubcategories();
    renderLawyers(true);
  });

  [subcategorySelect, regionSelect, formatSelect].forEach((el) => {
    el.addEventListener('change', () => renderLawyers(true));
  });

  problemInput.addEventListener('input', () => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => renderLawyers(true), 240);
  });

  resetFilterBtn.addEventListener('click', resetFilters);

  if (showAllLawyersBtn) {
    showAllLawyersBtn.addEventListener('click', () => {
      showAllUnfiltered = !showAllUnfiltered;
      paintLawyersGrid(lastRankedItems, false, true);
    });
  }

  matchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    renderLawyers(true);
    document.getElementById('experts').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  initLiveBackendCatalog();

  /* ------------------------------------------------------------------------
     3.5. PUBLIC LEGAL ID PROFILE DOSSIER MODAL (GET /api/v1/lawyers/{slug})
     ------------------------------------------------------------------------ */
  const profileModal = document.getElementById('profileModal');
  const closeProfileModalBtn = document.getElementById('closeProfileModalBtn');
  const profileModalBody = document.getElementById('profileModalBody');

  function closeProfileModal() {
    if (!profileModal) return;
    profileModal.classList.remove('is-open');
    profileModal.setAttribute('aria-hidden', 'true');
  }

  if (closeProfileModalBtn) closeProfileModalBtn.addEventListener('click', closeProfileModal);
  if (profileModal) {
    profileModal.addEventListener('click', (e) => { if (e.target === profileModal) closeProfileModal(); });
  }

  async function openProfileModal(slug) {
    if (!profileModal || !profileModalBody || !slug) return;
    profileModal.classList.add('is-open');
    profileModal.setAttribute('aria-hidden', 'false');
    profileModalBody.innerHTML = '<p style="color:var(--text-muted);">Загрузка верифицированного профиля Legal ID...</p>';

    if (liveApiOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/lawyers/${encodeURIComponent(slug)}`);
        if (res.ok) {
          const d = await res.json();
          const p = d.profile;
          const stLabel = STATUS_LABEL_RU[p.professional_status] || 'Юрист';
          profileModalBody.innerHTML = `
            <h3 class="modal-title" id="profileModalTitle">${escapeHtml(p.full_name)}</h3>
            <p class="modal-subtitle">${escapeHtml(stLabel)}${p.advocate_registry_num ? ` · Реестр ${escapeHtml(p.advocate_registry_num)}` : ''} · ${escapeHtml(p.region_name || p.city || 'РФ')} · Стаж ${Number(p.total_experience_years)} лет</p>
            <ul class="verification-list" style="margin-bottom:14px;">
              ${(d.approved_badges || []).map((b) => `<li class="verification-badge">✓ ${escapeHtml(BADGE_LABEL_RU[b.item_type] || b.item_type)}</li>`).join('')}
            </ul>
            <p style="font-size:0.9rem;line-height:1.6;">${escapeHtml(p.bio || '')}</p>
            ${(d.qualifications || []).length ? `
              <div class="dossier-section">
                <h4>Подтверждённое образование</h4>
                <ul class="dossier-list">
                  ${d.qualifications.map((q) => `<li><strong>${escapeHtml(q.institution_name)}</strong> (${Number(q.graduation_year)}) — ${escapeHtml(q.specialty)}, ${escapeHtml(q.qualification)}</li>`).join('')}
                </ul>
              </div>` : ''}
            ${(d.experience || []).length ? `
              <div class="dossier-section">
                <h4>Подтверждённый опыт работы</h4>
                <ul class="dossier-list">
                  ${d.experience.map((e) => `<li><strong>${escapeHtml(e.organization_name)}</strong> — ${escapeHtml(e.position_title)}</li>`).join('')}
                </ul>
              </div>` : ''}
            ${(d.practice_records || []).length ? `
              <div class="dossier-section">
                <h4>Обезличенные кейсы практики</h4>
                <ul class="dossier-list">
                  ${d.practice_records.map((pr) => `<li><strong>${escapeHtml(pr.lawyer_role)} · ${escapeHtml(pr.period_label)}</strong> (${escapeHtml(pr.stage)}): ${escapeHtml(pr.work_summary)}${pr.disclosable_result ? ` <em>Итог: ${escapeHtml(pr.disclosable_result)}</em>` : ''}</li>`).join('')}
                </ul>
              </div>` : ''}
            <div class="dossier-section" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
              <div style="font-size:0.84rem;color:var(--text-muted);">
                ${p.public_email ? `E-mail: <strong>${escapeHtml(p.public_email)}</strong>` : 'Контакты передаются после вашего согласия в обращении'}
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <a href="/lawyer/${encodeURIComponent(p.slug)}" class="btn btn-outline-navy btn-sm" target="_blank" rel="noopener">SEO-профиль ↗</a>
                <button type="button" class="btn btn-navy btn-sm" id="dossierContactBtn">Обратиться к специалисту</button>
              </div>
            </div>
          `;
          document.getElementById('dossierContactBtn').addEventListener('click', () => {
            closeProfileModal();
            openModal('client', p.full_name, p.id);
          });
          return;
        }
      } catch { /* fallback below */ }
    }

    const fb = FALLBACK_LAWYERS.find((l) => l.slug === slug);
    if (!fb) {
      profileModalBody.innerHTML = '<p>Профиль не найден.</p>';
      return;
    }
    profileModalBody.innerHTML = `
      <h3 class="modal-title" id="profileModalTitle">${escapeHtml(fb.name)}</h3>
      <p class="modal-subtitle">${escapeHtml(fb.status)} · ${escapeHtml(fb.region)} · Стаж ${Number(fb.experienceYears)} лет</p>
      <ul class="verification-list" style="margin-bottom:14px;">
        ${fb.verifications.map((v) => `<li class="verification-badge">✓ ${escapeHtml(v)}</li>`).join('')}
      </ul>
      <p style="font-size:0.9rem;line-height:1.6;">${escapeHtml(fb.caseHighlight)}</p>
      <div class="dossier-section" style="text-align:right;">
        <button type="button" class="btn btn-navy" id="dossierContactBtn">Обратиться к специалисту</button>
      </div>
    `;
    document.getElementById('dossierContactBtn').addEventListener('click', () => {
      closeProfileModal();
      openModal('client', fb.name, null);
    });
  }

  /* ------------------------------------------------------------------------
     4. FAQ ACCORDION
     ------------------------------------------------------------------------ */
  document.querySelectorAll('.faq-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.faq-item');
      const body = item.querySelector('.faq-body');
      const isOpen = item.classList.contains('is-open');

      document.querySelectorAll('.faq-item').forEach((other) => {
        other.classList.remove('is-open');
        other.querySelector('.faq-trigger').setAttribute('aria-expanded', 'false');
        other.querySelector('.faq-body').style.maxHeight = null;
      });

      if (!isOpen) {
        item.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        body.style.maxHeight = body.scrollHeight + 'px';
      }
    });
  });

  /* ------------------------------------------------------------------------
     5. INTERACTIVE MODALS (Real PostgreSQL Public Inquiry + Legal ID CTA)
     ------------------------------------------------------------------------ */
  const modal = document.getElementById('actionModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const modalTitle = document.getElementById('modalTitle');
  const modalSubtitle = document.getElementById('modalSubtitle');
  const modalNoteLabel = document.getElementById('modalNoteLabel');
  const modalSecondConsentText = document.getElementById('modalSecondConsentText');
  const modalSubmitBtn = document.getElementById('modalSubmitBtn');
  const modalForm = document.getElementById('modalForm');
  const modalSuccess = document.getElementById('modalSuccess');
  const modalSuccessText = document.getElementById('modalSuccessText');
  const modalTypeInput = document.getElementById('modalTypeInput');

  function openModal(mode, lawyerName, lawyerId) {
    modalForm.reset();
    modalForm.style.display = 'flex';
    modalSuccess.style.display = 'none';
    modalTypeInput.value = mode;
    activeInquiryLawyer = lawyerId || null;

    if (mode === 'lawyer') {
      modalTitle.textContent = 'Заявка в закрытый пилот Legal ID';
      modalSubtitle.textContent = 'Создайте верифицированный профиль юриста или адвоката. Проверка занимает до 2 рабочих дней.';
      modalNoteLabel.textContent = 'Ваш регион, статус (адвокат / юрист) и основная специализация';
      modalSecondConsentText.textContent = 'Принимаю Пользовательское соглашение и правила независимой верификации Legal ID.';
      modalSubmitBtn.textContent = 'Подать заявку на проверку';
    } else {
      modalTitle.textContent = lawyerName ? `Обращение: ${lawyerName}` : 'Обращение к специалисту';
      modalSubtitle.textContent = 'Прямой контакт без посредников. Укажите удобный способ связи.';
      modalNoteLabel.textContent = 'Кратко о задаче (без паспортных данных и ФИО третьих лиц)';
      modalSecondConsentText.textContent = 'Принимаю Пользовательское соглашение и даю согласие на передачу обращения выбранному специалисту.';
      modalSubmitBtn.textContent = 'Отправить обращение';
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
  }

  document.querySelectorAll('[data-open-modal]').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn.dataset.openModal));
  });

  closeModalBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modal.classList.contains('is-open')) closeModal();
      if (profileModal && profileModal.classList.contains('is-open')) closeProfileModal();
    }
  });

  modalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('modalName').value.trim();
    const contact = document.getElementById('modalContact').value.trim();
    const note = document.getElementById('modalNote').value.trim() || 'Запрос консультации с главной страницы';
    const checkboxes = modalForm.querySelectorAll('input[type="checkbox"]');
    const c1 = checkboxes[0] ? checkboxes[0].checked : false;
    const c2 = checkboxes[1] ? checkboxes[1].checked : false;

    if (liveApiOnline && modalTypeInput.value === 'client') {
      try {
        const headers = { 'Content-Type': 'application/json' };
        const jwt = localStorage.getItem('legalcodex-jwt');
        if (jwt) headers['Authorization'] = `Bearer ${jwt}`;
        const res = await fetch(`${API_BASE}/api/v1/match/public-inquiry`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            category_code: categorySelect.value === 'all' ? 'civil' : categorySelect.value,
            target_lawyer_id: activeInquiryLawyer,
            contact_name: name,
            contact_value: contact,
            problem_summary: note,
            preferred_format: formatSelect.value === 'all' ? 'both' : formatSelect.value,
            consent_pdn_152fz: c1,
            consent_transfer: c2
          })
        });
        if (res.ok) {
          const out = await res.json();
          if (modalSuccessText) {
            modalSuccessText.textContent = `Обращение #${String(out.request_id).slice(0, 8)} записано в PostgreSQL 16 (с журналом аудита и согласием 152-ФЗ).`;
          }
        } else {
          const errBody = await res.json().catch(() => ({}));
          window.alert(errBody.detail || `Не удалось отправить обращение (${res.status}). Проверьте заполнение полей.`);
          return;
        }
      } catch { /* graceful fallback */ }
    }

    modalForm.style.display = 'none';
    modalSuccess.style.display = 'block';
  });

  /* ------------------------------------------------------------------------
     6. MOBILE SLIDE-OUT NAVIGATION DRAWER
     ------------------------------------------------------------------------ */
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const closeMobileDrawerBtn = document.getElementById('closeMobileDrawerBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const mobileDrawerBackdrop = document.getElementById('mobileDrawerBackdrop');
  const mobileLawyerCta = document.getElementById('mobileLawyerCta');

  function setDrawerOpen(open) {
    if (!mobileDrawer || !mobileMenuBtn) return;
    mobileDrawer.classList.toggle('is-open', open);
    mobileDrawerBackdrop.classList.toggle('is-open', open);
    mobileMenuBtn.classList.toggle('is-open', open);
    mobileMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    mobileDrawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    document.body.style.overflow = open ? 'hidden' : '';
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => setDrawerOpen(!mobileDrawer.classList.contains('is-open')));
  }
  if (mobileDrawerBackdrop) mobileDrawerBackdrop.addEventListener('click', () => setDrawerOpen(false));
  if (closeMobileDrawerBtn) closeMobileDrawerBtn.addEventListener('click', () => setDrawerOpen(false));
  document.querySelectorAll('.mobile-drawer-link').forEach((link) => link.addEventListener('click', () => setDrawerOpen(false)));
  if (mobileLawyerCta) {
    mobileLawyerCta.addEventListener('click', () => {
      setDrawerOpen(false);
      openModal('lawyer');
    });
  }
  // On static GitHub Pages (where cabinet.html is intentionally excluded for security),
  // redirect "Войти / Кабинет" clicks to the closed-pilot request modal instead of 404.
  if (!IS_LOCAL_API) {
    ['headerAuthBtn', 'mobileAuthBtn'].forEach((id) => {
      const link = document.getElementById(id);
      if (!link) return;
      link.addEventListener('click', (e) => {
        e.preventDefault();
        setDrawerOpen(false);
        openModal('lawyer');
        if (modalTitle) modalTitle.textContent = 'Доступ в закрытый пилот LegalCodex';
        if (modalSubtitle) {
          modalSubtitle.textContent = 'Личные кабинеты и реестр PostgreSQL 16 работают в изолированном пилотном контуре РФ. Оставьте заявку на подключение.';
        }
      });
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileDrawer && mobileDrawer.classList.contains('is-open')) setDrawerOpen(false);
  });
})();
