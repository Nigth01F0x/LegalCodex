/* ==========================================================================
   LegalCodex — Shared Luxury Core Engine (Powers both V2 Obsidian & V3 Private Banking)
   Live PostgreSQL 16 connection (/api/v1/health, /catalog/branches, /match/search,
   /lawyers/{slug}, /match/public-inquiry) + 28-lawyer 14-branch offline fallback.
   Strict XSS escaping via escapeHtml().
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

  function getInitials(name) {
    return (name || 'LC').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'LC';
  }

  /* ------------------------------------------------------------------------
     1. HEADER, THEME & MOBILE DRAWER
     ------------------------------------------------------------------------ */
  const header = document.getElementById('obsHeader');
  const themeBtn = document.getElementById('obsThemeBtn');
  const burgerBtn = document.getElementById('obsBurgerBtn');
  const mobileDrawer = document.getElementById('obsMobileDrawer');
  const rootEl = document.documentElement;
  const DEFAULT_THEME = document.body.dataset.defaultTheme || 'dark';

  window.addEventListener('scroll', () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 20);
  }, { passive: true });

  const savedTheme = localStorage.getItem('legalcodex-lux-theme-' + DEFAULT_THEME) || DEFAULT_THEME;
  if (savedTheme === 'light' && DEFAULT_THEME === 'dark') {
    rootEl.setAttribute('data-theme', 'light');
  } else if (savedTheme === 'dark' && DEFAULT_THEME === 'light') {
    rootEl.setAttribute('data-theme', 'dark');
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const curAttr = rootEl.getAttribute('data-theme');
      if (DEFAULT_THEME === 'dark') {
        const next = curAttr === 'light' ? 'dark' : 'light';
        if (next === 'light') rootEl.setAttribute('data-theme', 'light');
        else rootEl.removeAttribute('data-theme');
        localStorage.setItem('legalcodex-lux-theme-dark', next);
      } else {
        const next = curAttr === 'dark' ? 'light' : 'dark';
        if (next === 'dark') rootEl.setAttribute('data-theme', 'dark');
        else rootEl.removeAttribute('data-theme');
        localStorage.setItem('legalcodex-lux-theme-light', next);
      }
    });
  }

  if (burgerBtn && mobileDrawer) {
    burgerBtn.addEventListener('click', () => {
      const open = !mobileDrawer.classList.contains('is-open');
      mobileDrawer.classList.toggle('is-open', open);
      burgerBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    mobileDrawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        mobileDrawer.classList.remove('is-open');
        burgerBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  try {
    const savedUserRaw = localStorage.getItem('legalcodex-user');
    const savedToken = localStorage.getItem('legalcodex-jwt');
    if (savedUserRaw && savedToken) {
      const u = JSON.parse(savedUserRaw);
      const shortName = (u.full_name || 'Кабинет').split(/\s+/)[0];
      const hAuth = document.getElementById('pbHeaderAuthBtn');
      const mAuth = document.getElementById('pbMobileAuthBtn');
      if (hAuth) hAuth.textContent = `Кабинет · ${shortName}`;
      if (mAuth) mAuth.textContent = `Личный кабинет (${shortName})`;
    }
  } catch { /* ignore */ }

  /* ------------------------------------------------------------------------
     1B. FULL-BLEED HERO SLIDER (Single rAF clock — smooth progress, zero freeze)
     ------------------------------------------------------------------------ */
  const heroSection = document.getElementById('heroSection');
  const heroSlides = Array.from(document.querySelectorAll('.hero-slide'));
  const sliderTabs = Array.from(document.querySelectorAll('.slider-tab'));
  const sliderTabFills = sliderTabs.map((tab) => tab.querySelector('.slider-tab-fill'));

  if (heroSlides.length && sliderTabs.length) {
    let currentSlide = 0;
    let slideStartTime = performance.now();
    const SLIDE_DURATION = 6500;

    const goToSlide = (index) => {
      const total = heroSlides.length;
      currentSlide = (index + total) % total;
      slideStartTime = performance.now();

      heroSlides.forEach((slide, idx) => slide.classList.toggle('is-active', idx === currentSlide));
      sliderTabs.forEach((tab, idx) => {
        const active = idx === currentSlide;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        if (sliderTabFills[idx]) sliderTabFills[idx].style.transform = 'scaleX(0)';
      });
    };

    const tickSlider = (now) => {
      const elapsed = now - slideStartTime;
      const progress = Math.min(Math.max(elapsed / SLIDE_DURATION, 0), 1);
      if (sliderTabFills[currentSlide]) {
        sliderTabFills[currentSlide].style.transform = `scaleX(${progress})`;
      }
      if (progress >= 1) goToSlide(currentSlide + 1);
      requestAnimationFrame(tickSlider);
    };

    sliderTabs.forEach((tab) => {
      tab.addEventListener('click', () => goToSlide(Number(tab.dataset.target) || 0));
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) slideStartTime = performance.now();
    });

    document.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') goToSlide(currentSlide + 1);
      if (e.key === 'ArrowLeft') goToSlide(currentSlide - 1);
    });

    if (heroSection) {
      let touchStartX = 0;
      heroSection.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
      }, { passive: true });
      heroSection.addEventListener('touchend', (e) => {
        const diff = e.changedTouches[0].screenX - touchStartX;
        if (Math.abs(diff) > 50) goToSlide(diff < 0 ? currentSlide + 1 : currentSlide - 1);
      }, { passive: true });
    }

    goToSlide(0);
    requestAnimationFrame(tickSlider);
  }

  /* ------------------------------------------------------------------------
     1C. SMOOTH SCROLL-REVEAL ENGINE (For V3 .pb-reveal & rendered cards)
     ------------------------------------------------------------------------ */
  const pbRevealItems = document.querySelectorAll('.pb-reveal');
  const hasScrollRevealPage = pbRevealItems.length > 0;
  let luxRevealObserver = null;

  function observeLuxuryNodes(nodes, instant) {
    if (!hasScrollRevealPage) return;
    Array.from(nodes).forEach((el, idx) => {
      el.classList.add('reveal-on-scroll');
      el.style.setProperty('--reveal-delay', `${Math.min(idx % 4, 3) * 65}ms`);
      if (instant || !luxRevealObserver) {
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-visible')));
      } else {
        luxRevealObserver.observe(el);
      }
    });
  }

  if (hasScrollRevealPage && 'IntersectionObserver' in window) {
    luxRevealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          luxRevealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });
    observeLuxuryNodes(pbRevealItems, false);
  } else if (hasScrollRevealPage) {
    pbRevealItems.forEach((el) => el.classList.add('is-visible'));
  }

  /* ------------------------------------------------------------------------
     2. INTERACTIVE 5-CONTOUR PIPELINE TABS
     ------------------------------------------------------------------------ */
  const PIPE_CONTOURS = [
    {
      title: 'Контур 01 · Идентификация личности и защита сканов',
      body: 'Документ загружается в изолированное хранилище с проверкой бинарных сигнатур (PDF/JPG/PNG) и случайным UUID-ключом. Сразу после сверки модератором файл физически уничтожается с диска, а в профиле остаётся только отметка проверки.'
    },
    {
      title: 'Контур 02 · Высшее юридическое образование',
      body: 'Модератор сверяет реквизиты диплома государственного образца по специальности «Юриспруденция», квалификацию и год выпуска с фиксацией источника в закрытом протоколе.'
    },
    {
      title: 'Контур 03 · Реестр адвокатов Министерства юстиции РФ',
      body: 'Для адвокатов проверяется действующий реестровый номер, статус и членство в адвокатской палате субъекта РФ по официальному государственному реестру Минюста России.'
    },
    {
      title: 'Контур 04 · Подтверждённый юридический стаж',
      body: 'Верифицируются периоды реальной практики в коллегиях адвокатов, юридических департаментах и консалтинге с автоматической проверкой хронологии дат в PostgreSQL.'
    },
    {
      title: 'Контур 05 · Обезличенные судебные акты и кейсы',
      body: 'Специалист подтверждает реальный опыт обезличенными судебными актами (КАД Арбитр / ГАС Правосудие) без раскрытия персональных данных доверителей.'
    }
  ];

  const pipeTabs = document.getElementById('obsPipeTabs');
  const pipeDetail = document.getElementById('obsPipeDetail');
  if (pipeTabs && pipeDetail) {
    pipeTabs.querySelectorAll('[data-pipe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.pipe) || 0;
        pipeTabs.querySelectorAll('[data-pipe]').forEach((b) => b.classList.toggle('is-active', b === btn));
        const item = PIPE_CONTOURS[idx] || PIPE_CONTOURS[0];
        pipeDetail.innerHTML = `<strong>${escapeHtml(item.title)}</strong>${escapeHtml(item.body)}`;
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. 14 BRANCHES CATALOG & LIVE POSTGRESQL 16 LEGAL MATCH
     ------------------------------------------------------------------------ */
  const BRANCH_RIBBON = [
    { code: 'all', label: 'Все 14 отраслей' },
    { code: 'corporate', label: 'Корпоративное и арбитраж' },
    { code: 'tax', label: 'Налоговое право' },
    { code: 'criminal', label: 'Уголовное право' },
    { code: 'family', label: 'Семейное право' },
    { code: 'civil', label: 'Гражданское право' },
    { code: 'ip_it', label: 'IT и интеллект. права' },
    { code: 'bankruptcy', label: 'Банкротство' },
    { code: 'land', label: 'Недвижимость и земля' },
    { code: 'labor', label: 'Трудовое право' },
    { code: 'customs', label: 'Таможня и ВЭД' },
    { code: 'administrative', label: 'Административное' },
    { code: 'military', label: 'Военное право' },
    { code: 'migration', label: 'Миграционное' },
    { code: 'social_med', label: 'Медицинское право' }
  ];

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
    law_firm_rep: 'Партнёр юридической практики',
    other: 'Специалист права'
  };

  const BADGE_LABEL_RU = {
    identity: 'Личность',
    education: 'Диплом ВУЗа',
    advocate_status: 'Реестр Минюста',
    work_experience: 'Стаж подтверждён',
    practical_experience: 'Судебные акты'
  };

  const FALLBACK_LAWYERS = [
    { slug: 'sokolov-aleksey-dmitrievich', name: 'Соколов Алексей Дмитриевич', status: 'Адвокат · Реестр № 77/11204', region: 'Москва', remote: true, office: true, experienceYears: 14, categories: ['family', 'civil'], subcategories: ['Раздел имущества', 'Брачные договоры', 'Сделки с недвижимостью'], verifications: ['Личность', 'Диплом ВУЗа', 'Реестр Минюста', 'Судебные акты'], caseHighlight: 'Раздел сложных имущественных комплексов, ипотечной недвижимости и корпоративных активов.' },
    { slug: 'morozova-elena-viktorovna', name: 'Морозова Елена Викторовна', status: 'Адвокат · АП Санкт-Петербурга', region: 'Санкт-Петербург', remote: true, office: true, experienceYears: 11, categories: ['family'], subcategories: ['Расторжение брака', 'Алиментные обязательства', 'Определение места жительства детей'], verifications: ['Личность', 'Диплом ВУЗа', 'Реестр Минюста', 'Стаж подтверждён'], caseHighlight: 'Судебные споры о месте жительства детей, порядке общения и алиментных соглашениях.' },
    { slug: 'gromov-dmitriy-sergeevich', name: 'Громов Дмитрий Сергеевич', status: 'Частнопрактикующий юрист · ИП', region: 'Москва', remote: true, office: true, experienceYears: 9, categories: ['civil'], subcategories: ['Договорные споры', 'Взыскание задолженности', 'Защита прав потребителей', 'Возмещение ущерба'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Взыскание дебиторской и договорной задолженности, имущественные иски.' },
    { slug: 'kovaleva-natalya-andreevna', name: 'Ковалёва Наталья Андреевна', status: 'Адвокат · АП Краснодарского края', region: 'Краснодарский край', remote: true, office: true, experienceYears: 12, categories: ['civil'], subcategories: ['Наследственные споры', 'Жилищные споры', 'Имущественные споры'], verifications: ['Личность', 'Диплом ВУЗа', 'Реестр Минюста', 'Судебные акты'], caseHighlight: 'Наследственные споры высокой сложности, оспаривание сделок и защита права собственности.' },
    { slug: 'belov-viktor-nikolaevich', name: 'Белов Виктор Николаевич', status: 'Адвокат · Реестр № 77/11204', region: 'Москва', remote: true, office: true, experienceYears: 16, categories: ['criminal'], subcategories: ['Экономические преступления', 'Защита на следствии и в суде'], verifications: ['Личность', 'Диплом ВУЗа', 'Реестр Минюста', 'Судебные акты'], caseHighlight: 'Защита руководителей и собственников бизнеса по делам экономической направленности.' },
    { slug: 'zaharova-irina-pavlovna', name: 'Захарова Ирина Павловна', status: 'Адвокат · Свердловская область', region: 'Свердловская область', remote: true, office: true, experienceYears: 13, categories: ['criminal'], subcategories: ['Защита прав потерпевших', 'Уголовные дела по ДТП', 'Защита на следствии и в суде'], verifications: ['Личность', 'Диплом ВУЗа', 'Реестр Минюста', 'Судебные акты'], caseHighlight: 'Защита на предварительном следствии и в суде, представление интересов потерпевших.' },
    { slug: 'orlov-konstantin-aleksandrovich', name: 'Орлов Константин Александрович', status: 'Партнёр юридической практики', region: 'Москва', remote: true, office: true, experienceYears: 14, categories: ['corporate'], subcategories: ['Арбитражные споры между юрлицами', 'Корпоративные конфликты и доли в ООО'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Корпоративные конфликты, структурирование уставов ООО и арбитражные процессы.' },
    { slug: 'vetrova-anna-dmitrievna', name: 'Ветрова Анна Дмитриевна', status: 'Адвокат · АП Санкт-Петербурга', region: 'Санкт-Петербург', remote: true, office: true, experienceYears: 12, categories: ['corporate'], subcategories: ['Арбитражные споры между юрлицами', 'Регистрация, реорганизация и сопровождение бизнеса'], verifications: ['Личность', 'Диплом ВУЗа', 'Реестр Минюста', 'Судебные акты'], caseHighlight: 'Сопровождение коммерческих сделок, оспаривание решений собраний и взыскание убытков.' },
    { slug: 'kravcov-roman-vladimirovich', name: 'Кравцов Роман Владимирович', status: 'Партнёр юридической практики', region: 'Москва', remote: true, office: true, experienceYears: 15, categories: ['tax'], subcategories: ['Налоговые проверки и споры с ФНС', 'Оспаривание доначислений и штрафов'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Сопровождение выездных налоговых проверок и арбитражное оспаривание доначислений ФНС.' },
    { slug: 'nikitina-marina-olegovna', name: 'Никитина Марина Олеговна', status: 'Частнопрактикующий юрист · ИП', region: 'Республика Татарстан', remote: true, office: false, experienceYears: 11, categories: ['tax'], subcategories: ['Налоговое консультирование и вычеты', 'Налоговые проверки и споры с ФНС'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Налоговый аудит бизнеса, досудебные возражения по актам ФНС.' },
    { slug: 'smirnov-denis-alekseevich', name: 'Смирнов Денис Алексеевич', status: 'Партнёр юридической практики', region: 'Москва', remote: true, office: false, experienceYears: 9, categories: ['ip_it'], subcategories: ['IT-договоры, SaaS и комплаенс 152-ФЗ', 'Авторское право, товарные знаки и патенты'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Защита прав на ПО и архитектуры ИИ, лицензионные договоры и комплаенс 152-ФЗ.' },
    { slug: 'romanova-darya-andreevna', name: 'Романова Дарья Андреевна', status: 'Частнопрактикующий юрист · ИП', region: 'Республика Татарстан', remote: true, office: false, experienceYears: 7, categories: ['ip_it'], subcategories: ['Авторское право, товарные знаки и патенты', 'Защита чести, достоинства и деловой репутации в сети'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Споры в Суде по интеллектуальным правам, товарные знаки и защита репутации.' },
    { slug: 'egorov-sergey-anatolevich', name: 'Егоров Сергей Анатольевич', status: 'Частнопрактикующий юрист · ИП', region: 'Самарская область', remote: true, office: false, experienceYears: 10, categories: ['bankruptcy'], subcategories: ['Банкротство физических лиц', 'Споры с банками, МФО и приставами (ФССП)'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Арбитражные процедуры реструктуризации долгов и банкротства по 127-ФЗ.' },
    { slug: 'lebedeva-tatyana-sergeevna', name: 'Лебедева Татьяна Сергеевна', status: 'Юрист · Банкротная практика', region: 'Ростовская область', remote: true, office: true, experienceYears: 8, categories: ['bankruptcy'], subcategories: ['Банкротство юридических лиц и субсидиарная ответственность', 'Споры с банками, МФО и приставами (ФССП)'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Защита бенефициаров и директоров от привлечения к субсидиарной ответственности.' },
    { slug: 'volkov-igor-olegovich', name: 'Волков Игорь Олегович', status: 'Партнёр юридической практики', region: 'Свердловская область', remote: true, office: true, experienceYears: 11, categories: ['land'], subcategories: ['Споры с застройщиками и ДДУ', 'Споры о границах и праве на земельные участки', 'Оспаривание кадастровой стоимости'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Оспаривание кадастровой стоимости коммерческих объектов и земельные споры.' },
    { slug: 'polyakova-ekaterina-vasilevna', name: 'Полякова Екатерина Васильевна', status: 'Юрист · Недвижимость и земля', region: 'Краснодарский край', remote: true, office: true, experienceYears: 9, categories: ['land'], subcategories: ['Споры о границах и праве на земельные участки', 'Оспаривание кадастровой стоимости'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Градостроительные и земельные споры, устранение реестровых ошибок ЕГРН.' },
    { slug: 'tihonova-olga-mihaylovna', name: 'Тихонова Ольга Михайловна', status: 'Юрист · Трудовое право', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 10, categories: ['labor'], subcategories: ['Незаконное увольнение и восстановление', 'Взыскание заработной платы и компенсаций'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Трудовые споры топ-менеджмента, восстановление в должности и компенсации.' },
    { slug: 'safonov-artem-igorevich', name: 'Сафонов Артём Игоревич', status: 'Партнёр юридической практики', region: 'Новосибирская область', remote: true, office: true, experienceYears: 8, categories: ['labor'], subcategories: ['Трудовые договоры и споры с работодателем', 'Взыскание заработной платы и компенсаций'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Защита интересов работодателей и сотрудников при проверках ГИТ и в суде.' },
    { slug: 'chernov-maksim-valerevich', name: 'Чернов Максим Валерьевич', status: 'Партнёр юридической практики', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 13, categories: ['customs'], subcategories: ['Таможенные споры и корректировка стоимости', 'Внешнеэкономические контракты и валютный контроль'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Оспаривание решений ФТС по таможенной стоимости и классификации ТН ВЭД.' },
    { slug: 'vlasova-kseniya-igorevna', name: 'Власова Ксения Игоревна', status: 'Юрист · ВЭД и таможня', region: 'Приморский край', remote: true, office: false, experienceYears: 10, categories: ['customs'], subcategories: ['Внешнеэкономические контракты и валютный контроль', 'Таможенные споры и корректировка стоимости'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Правовое структурирование внешнеторговых поставок и валютный комплаенс.' },
    { slug: 'kuznecov-pavel-evgenevich', name: 'Кузнецов Павел Евгеньевич', status: 'Юрист · Административная практика', region: 'Московская область', remote: true, office: true, experienceYears: 9, categories: ['administrative'], subcategories: ['Споры по ДТП, ОСАГО и КАСКО', 'Защита от лишения водительских прав'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Страховые споры и судебная защита по делам об административных правонарушениях.' },
    { slug: 'fedorova-svetlana-yurevna', name: 'Фёдорова Светлана Юрьевна', status: 'Частнопрактикующий юрист · ИП', region: 'Нижегородская область', remote: true, office: false, experienceYears: 7, categories: ['administrative'], subcategories: ['Обжалование постановлений и штрафов госорганов', 'Защита от лишения водительских прав'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Оспаривание административных штрафов и предписаний надзорных органов.' },
    { slug: 'medvedev-oleg-viktorovich', name: 'Медведев Олег Викторович', status: 'Адвокат · Брянская область', region: 'Брянская область', remote: true, office: true, experienceYears: 15, categories: ['military'], subcategories: ['Споры военнослужащих, выплаты и льготы', 'Правовое сопровождение призывников'], verifications: ['Личность', 'Диплом ВУЗа', 'Реестр Минюста', 'Судебные акты'], caseHighlight: 'Судебная защита жилищных субсидий (НИС), выплат и социальных гарантий.' },
    { slug: 'komarov-ilya-romanovich', name: 'Комаров Илья Романович', status: 'Юрист · Военное право', region: 'Воронежская область', remote: true, office: false, experienceYears: 9, categories: ['military'], subcategories: ['Правовое сопровождение призывников', 'Споры военнослужащих, выплаты и льготы'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Обжалование решений ВВК и правовое сопровождение призывников.' },
    { slug: 'vasilev-andrey-petrovich', name: 'Васильев Андрей Петрович', status: 'Юрист · Миграционная практика', region: 'Москва', remote: true, office: true, experienceYears: 10, categories: ['migration'], subcategories: ['РВП, ВНЖ и гражданство РФ', 'Снятие запрета на въезд и обжалование выдворения'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Правовое сопровождение ВКС, оформление ВНЖ и судебное обжалование решений МВД.' },
    { slug: 'soloveva-yuliya-nikolaevna', name: 'Соловьёва Юлия Николаевна', status: 'Частнопрактикующий юрист · ИП', region: 'Санкт-Петербург', remote: true, office: false, experienceYears: 8, categories: ['migration'], subcategories: ['Снятие запрета на въезд и обжалование выдворения', 'РВП, ВНЖ и гражданство РФ'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Судебное снятие запретов на въезд в РФ и отмена административного выдворения.' },
    { slug: 'orlova-marina-pavlovna', name: 'Орлова Марина Павловна', status: 'Адвокат · Реестр г. Москвы', region: 'Москва', remote: true, office: false, experienceYears: 11, categories: ['social_med'], subcategories: ['Споры с клиниками и врачебные ошибки', 'Жалобы в Конституционный и Верховный суды РФ'], verifications: ['Личность', 'Диплом ВУЗа', 'Реестр Минюста', 'Судебные акты'], caseHighlight: 'Медицинские споры, сопровождение судебно-медицинских экспертиз и жалобы в ВС РФ.' },
    { slug: 'gusev-nikolay-fedorovich', name: 'Гусев Николай Фёдорович', status: 'Юрист · Социальное право', region: 'Челябинская область', remote: true, office: true, experienceYears: 12, categories: ['social_med'], subcategories: ['Пенсионные споры, пособия и льготы', 'Споры с клиниками и врачебные ошибки'], verifications: ['Личность', 'Диплом ВУЗа', 'Стаж подтверждён', 'Судебные акты'], caseHighlight: 'Судебные споры с СФР о включении специального стажа и назначении пенсий.' }
  ];

  const categorySelect = document.getElementById('categorySelect');
  const subcategorySelect = document.getElementById('subcategorySelect');
  const regionSelect = document.getElementById('regionSelect');
  const formatSelect = document.getElementById('formatSelect');
  const problemInput = document.getElementById('problemInput');
  const matchForm = document.getElementById('obsMatchForm');
  const cardsGrid = document.getElementById('obsCardsGrid');
  const summaryText = document.getElementById('obsSummaryText');
  const resetBtn = document.getElementById('obsResetBtn');
  const moreWrap = document.getElementById('obsMoreWrap');
  const showAllBtn = document.getElementById('obsShowAllBtn');
  const branchRibbon = document.getElementById('obsBranchRibbon');
  const dbText = document.getElementById('obsDbText');
  const consoleStatus = document.getElementById('obsConsoleStatus');
  const consoleCount = document.getElementById('obsConsoleCount');

  let liveApiOnline = false;
  let showAllUnfiltered = false;
  let lastRanked = [];
  let debounceTimer = null;
  let activeInquiryLawyerId = null;

  function renderRibbon() {
    if (!branchRibbon) return;
    const cur = categorySelect.value;
    branchRibbon.innerHTML = BRANCH_RIBBON.map((b) => `
      <button type="button" class="obs-ribbon-tab ${b.code === cur ? 'is-active' : ''}" data-ribbon-code="${escapeHtml(b.code)}">${escapeHtml(b.label)}</button>
    `).join('');
    branchRibbon.querySelectorAll('[data-ribbon-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        categorySelect.value = btn.dataset.ribbonCode;
        populateSubcategories();
        showAllUnfiltered = btn.dataset.ribbonCode !== 'all';
        renderLawyers();
      });
    });
  }

  function populateSubcategories() {
    const cat = categorySelect.value;
    subcategorySelect.innerHTML = '<option value="all">Все специализации</option>';
    const items = cat === 'all' ? Object.values(SUBCATEGORIES).flat() : (SUBCATEGORIES[cat] || []);
    items.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      subcategorySelect.appendChild(opt);
    });
    renderRibbon();
  }

  function mapServerMatch(m) {
    const base = STATUS_LABEL_RU[m.professional_status] || 'Юрист';
    const status = m.advocate_registry_num ? `${base} · Реестр № ${m.advocate_registry_num}` : base;
    const checks = (m.approved_items && m.approved_items.length)
      ? m.approved_items.map((b) => BADGE_LABEL_RU[b] || b)
      : ['Личность', 'Диплом ВУЗа', 'Судебные акты'];
    const fmt = m.work_format === 'both' ? 'Очно и онлайн' : (m.work_format === 'remote' ? 'Дистанционно · РФ' : 'Очный приём');
    return {
      id: m.lawyer_profile_id,
      slug: m.slug,
      initials: getInitials(m.full_name),
      name: m.full_name,
      status,
      region: m.region_name || m.city || 'Россия',
      formatLabel: fmt,
      experienceYears: Number(m.total_experience_years || 0),
      specs: m.specializations || [],
      checks,
      bio: m.bio || '',
      reason: m.explanation_ru || 'профильная отрасль права',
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
    score += l.verifications.includes('Судебные акты') ? 30 : 24;
    score += l.verifications.includes('Реестр Минюста') ? 20 : 17;
    score += (filters.region === 'all' || l.region === filters.region) ? 10 : 7;
    score += 5;

    return {
      id: null,
      slug: l.slug,
      initials: getInitials(l.name),
      name: l.name,
      status: l.status,
      region: l.region,
      formatLabel: (l.remote && l.office) ? 'Очно и онлайн' : (l.remote ? 'Дистанционно · РФ' : 'Очный приём'),
      experienceYears: l.experienceYears,
      specs: l.subcategories,
      checks: l.verifications,
      bio: l.caseHighlight,
      reason: filters.subcategory !== 'all' ? `точная специализация «${filters.subcategory}»` : 'профильная судебная практика',
      score: Math.min(100, score)
    };
  }

  function renderScoreGauge(score) {
    const circ = 169.6;
    const clamped = Math.max(0, Math.min(100, Number(score) || 0));
    const offset = (circ - (circ * clamped) / 100).toFixed(1);
    return `
      <div class="obs-ring-wrap" title="Индекс соответствия ${clamped} из 100">
        <svg viewBox="0 0 64 64">
          <circle class="obs-ring-bg" cx="32" cy="32" r="27"></circle>
          <circle class="obs-ring-fg" cx="32" cy="32" r="27" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"></circle>
        </svg>
        <div class="obs-ring-label">
          <span class="obs-ring-num">${clamped}</span>
          <span class="obs-ring-sub">INDEX</span>
        </div>
      </div>
    `;
  }

  function paintCards(items, hasFilters) {
    lastRanked = items;
    if (consoleCount) {
      consoleCount.textContent = `Найдено в реестре: ${items.length} верифицированных спец.`;
    }

    if (items.length === 0) {
      if (moreWrap) moreWrap.style.display = 'none';
      summaryText.textContent = 'По заданным строгим параметрам точных совпадений не обнаружено.';
      cardsGrid.innerHTML = `
        <div class="obs-tile" style="grid-column:1 / -1;text-align:center;padding:44px 24px;">
          <h3>По строгому региональному фильтру совпадений нет</h3>
          <p style="max-width:52ch;margin:8px auto 20px;">Алгоритм LegalCodex не подмешивает нерелевантные анкеты. Выберите дистанционный формат работы или расширьте субъект РФ.</p>
          <button type="button" class="obs-btn-gold" id="obsEmptyResetBtn">Сбросить ограничения</button>
        </div>
      `;
      document.getElementById('obsEmptyResetBtn').addEventListener('click', resetFilters);
      return;
    }

    const visible = (!hasFilters && !showAllUnfiltered) ? items.slice(0, 6) : items;
    if (moreWrap && showAllBtn) {
      if (!hasFilters && items.length > 6) {
        moreWrap.style.display = 'flex';
        showAllBtn.textContent = showAllUnfiltered
          ? 'Свернуть до топ-6 специалистов'
          : `Открыть полный реестр верифицированных специалистов (${items.length})`;
      } else {
        moreWrap.style.display = 'none';
      }
    }

    summaryText.textContent = hasFilters
      ? `Отобрано специалистов: ${items.length} (${liveApiOnline ? 'PostgreSQL 16 Live' : 'резервный реестр'}). Ранжирование по индексу соответствия 0–100.`
      : `Показано ${visible.length} из ${items.length} верифицированных правовых советников по 14 отраслям права РФ.`;

    cardsGrid.innerHTML = visible.map((it) => `
      <article class="obs-lawyer-card">
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div class="obs-card-head">
            <div class="obs-card-person">
              <div class="obs-monogram">${escapeHtml(it.initials)}</div>
              <div>
                <h3 class="obs-card-name">${escapeHtml(it.name)}</h3>
                <div class="obs-card-role">${escapeHtml(it.status)} · ${escapeHtml(it.region)}</div>
              </div>
            </div>
            ${renderScoreGauge(it.score)}
          </div>

          <div class="obs-checks-row">
            ${it.checks.map((c) => `<span class="obs-check-tag">✓ ${escapeHtml(c)}</span>`).join('')}
          </div>

          <div class="obs-specs-line">
            ${escapeHtml(it.specs.slice(0, 4).join(' · '))}
          </div>

          <div class="obs-rationale">
            <strong>Заключение алгоритма:</strong> ${escapeHtml(it.reason)}. ${escapeHtml(it.bio)}
          </div>
        </div>

        <div class="obs-card-foot">
          <div class="obs-card-tenure">Практика: <strong>${Number(it.experienceYears)} лет</strong> · ${escapeHtml(it.formatLabel)}</div>
          <div class="obs-card-btns">
            <button type="button" class="obs-btn-glass obs-btn-sm" data-open-dossier="${escapeHtml(it.slug || '')}">Досье Legal ID</button>
            <button type="button" class="obs-btn-gold obs-btn-sm" data-open-inquiry="${escapeHtml(it.name)}" data-lawyer-id="${escapeHtml(it.id || '')}">Обратиться</button>
          </div>
        </div>
      </article>
    `).join('');

    cardsGrid.querySelectorAll('[data-open-dossier]').forEach((btn) => {
      btn.addEventListener('click', () => openDossierModal(btn.dataset.openDossier));
    });
    cardsGrid.querySelectorAll('[data-open-inquiry]').forEach((btn) => {
      btn.addEventListener('click', () => openActionModal('client', btn.dataset.openInquiry, btn.dataset.lawyerId || null));
    });
    observeLuxuryNodes(cardsGrid.querySelectorAll('.obs-lawyer-card'), hasFilters || showAllUnfiltered);
  }

  async function renderLawyers() {
    const filters = {
      category: categorySelect.value,
      subcategory: subcategorySelect.value,
      region: regionSelect.value,
      format: formatSelect.value,
      problem: problemInput.value.trim()
    };

    const hasFilters = filters.category !== 'all' || filters.subcategory !== 'all' ||
      filters.region !== 'all' || filters.format !== 'all' || filters.problem.length > 0;
    resetBtn.style.display = hasFilters ? 'inline-flex' : 'none';
    renderRibbon();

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
          paintCards((data.matches || []).map(mapServerMatch), hasFilters);
          return;
        }
      } catch {
        liveApiOnline = false;
      }
    }

    const ranked = FALLBACK_LAWYERS
      .map((l) => scoreFallback(l, filters))
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || b.experienceYears - a.experienceYears);
    paintCards(ranked, hasFilters);
  }

  async function initBackend() {
    populateSubcategories();
    if (!IS_LIVE_CAPABLE) {
      if (dbText) dbText.textContent = 'Демо-реестр · 14 отраслей';
      renderLawyers();
      return;
    }
    try {
      const [hRes, catRes] = await Promise.all([
        fetch(`${API_BASE}/api/v1/health`),
        fetch(`${API_BASE}/api/v1/catalog/branches`)
      ]);
      if (hRes.ok && catRes.ok) {
        const h = await hRes.json();
        const cat = await catRes.json();
        liveApiOnline = true;
        if (dbText) dbText.textContent = `PostgreSQL 16 Live · ${h.tables} табл.`;
        if (consoleStatus) {
          consoleStatus.textContent = `PostgreSQL 16 Live · Пул соединений активен · ${cat.branches_count} отраслей (${cat.specializations_count} спец.)`;
        }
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
    formatSelect.value = 'all';
    problemInput.value = '';
    showAllUnfiltered = false;
    renderLawyers();
  }

  categorySelect.addEventListener('change', () => {
    populateSubcategories();
    renderLawyers();
  });
  [subcategorySelect, regionSelect, formatSelect].forEach((el) => {
    el.addEventListener('change', renderLawyers);
  });
  problemInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(renderLawyers, 240);
  });
  resetBtn.addEventListener('click', resetFilters);

  if (showAllBtn) {
    showAllBtn.addEventListener('click', () => {
      showAllUnfiltered = !showAllUnfiltered;
      paintCards(lastRanked, false);
    });
  }

  matchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    renderLawyers();
  });

  document.querySelectorAll('[data-hero-dossier]').forEach((btn) => {
    btn.addEventListener('click', () => openDossierModal(btn.dataset.heroDossier));
  });

  document.querySelectorAll('[data-preset-cat]').forEach((chip) => {
    chip.addEventListener('click', () => {
      categorySelect.value = chip.dataset.presetCat || 'all';
      populateSubcategories();
      problemInput.value = chip.dataset.presetQ || '';
      showAllUnfiltered = true;
      renderLawyers();
    });
  });

  initBackend();

  /* ------------------------------------------------------------------------
     4. DOSSIER & INQUIRY MODALS
     ------------------------------------------------------------------------ */
  const dossierModal = document.getElementById('obsDossierModal');
  const dossierBody = document.getElementById('obsDossierBody');
  const closeDossierBtn = document.getElementById('obsCloseDossierBtn');

  function closeDossierModal() {
    if (!dossierModal) return;
    dossierModal.classList.remove('is-open');
    dossierModal.setAttribute('aria-hidden', 'true');
  }
  if (closeDossierBtn) closeDossierBtn.addEventListener('click', closeDossierModal);
  if (dossierModal) dossierModal.addEventListener('click', (e) => { if (e.target === dossierModal) closeDossierModal(); });

  async function openDossierModal(slug) {
    if (!dossierModal || !dossierBody || !slug) return;
    dossierModal.classList.add('is-open');
    dossierModal.setAttribute('aria-hidden', 'false');
    dossierBody.innerHTML = '<p class="obs-modal-sub">Запрос верифицированного паспорта Legal ID из PostgreSQL 16...</p>';

    if (liveApiOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/lawyers/${encodeURIComponent(slug)}`);
        if (res.ok) {
          const d = await res.json();
          const p = d.profile;
          const stLabel = STATUS_LABEL_RU[p.professional_status] || 'Юрист';
          dossierBody.innerHTML = `
            <h3 id="obsDossierTitle">${escapeHtml(p.full_name)}</h3>
            <p class="obs-modal-sub">
              ${escapeHtml(stLabel)}${p.advocate_registry_num ? ` · Реестр № ${escapeHtml(p.advocate_registry_num)}` : ''} ·
              ${escapeHtml(p.region_name || p.city || 'РФ')} · Практика ${Number(p.total_experience_years)} лет
            </p>
            <div class="obs-checks-row" style="margin-bottom:14px;">
              ${(d.approved_badges || []).map((b) => `<span class="obs-check-tag">✓ ${escapeHtml(BADGE_LABEL_RU[b.item_type] || b.item_type)}</span>`).join('')}
            </div>
            <p style="font-size:0.92rem;line-height:1.65;">${escapeHtml(p.bio || '')}</p>

            ${(d.qualifications || []).length ? `
              <div class="obs-dossier-sec">
                <h4>Высшее юридическое образование</h4>
                <ul>
                  ${d.qualifications.map((q) => `<li><strong>${escapeHtml(q.institution_name)}</strong> (${Number(q.graduation_year)}) — ${escapeHtml(q.specialty)}, ${escapeHtml(q.qualification)}</li>`).join('')}
                </ul>
              </div>` : ''}

            ${(d.experience || []).length ? `
              <div class="obs-dossier-sec">
                <h4>Юридическая практика и должности</h4>
                <ul>
                  ${d.experience.map((ex) => `<li><strong>${escapeHtml(ex.position_title)}</strong> · ${escapeHtml(ex.organization_name)} (с ${escapeHtml(String(ex.start_date).slice(0, 4))})</li>`).join('')}
                </ul>
              </div>` : ''}

            ${(d.practice_records || []).length ? `
              <div class="obs-dossier-sec">
                <h4>Подтверждённые обезличенные судебные кейсы</h4>
                <ul>
                  ${d.practice_records.map((pr) => `<li><strong>${escapeHtml(pr.lawyer_role)} · ${escapeHtml(pr.period_label)}</strong> (${escapeHtml(pr.stage)}): ${escapeHtml(pr.work_summary)}${pr.disclosable_result ? ` <em>Итог: ${escapeHtml(pr.disclosable_result)}</em>` : ''}</li>`).join('')}
                </ul>
              </div>` : ''}

            <div class="obs-dossier-sec" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
              <a href="/lawyer/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener" class="obs-btn-glass obs-btn-sm">Прямая страница профиля ↗</a>
              <button type="button" class="obs-btn-gold obs-btn-sm" id="obsDossierContactBtn">Направить запрос специалисту</button>
            </div>
          `;
          document.getElementById('obsDossierContactBtn').addEventListener('click', () => {
            closeDossierModal();
            openActionModal('client', p.full_name, p.id);
          });
          return;
        }
      } catch { /* fallback */ }
    }

    const fb = FALLBACK_LAWYERS.find((l) => l.slug === slug);
    if (!fb) {
      dossierBody.innerHTML = '<p>Профиль не найден.</p>';
      return;
    }
    dossierBody.innerHTML = `
      <h3 id="obsDossierTitle">${escapeHtml(fb.name)}</h3>
      <p class="obs-modal-sub">${escapeHtml(fb.status)} · ${escapeHtml(fb.region)} · Практика ${Number(fb.experienceYears)} лет</p>
      <div class="obs-checks-row" style="margin-bottom:14px;">
        ${fb.verifications.map((v) => `<span class="obs-check-tag">✓ ${escapeHtml(v)}</span>`).join('')}
      </div>
      <p style="font-size:0.92rem;line-height:1.65;">${escapeHtml(fb.caseHighlight)}</p>
      <div class="obs-dossier-sec" style="text-align:right;">
        <button type="button" class="obs-btn-gold obs-btn-sm" id="obsDossierContactBtn">Направить запрос специалисту</button>
      </div>
    `;
    document.getElementById('obsDossierContactBtn').addEventListener('click', () => {
      closeDossierModal();
      openActionModal('client', fb.name, null);
    });
  }

  const actionModal = document.getElementById('obsActionModal');
  const closeActionBtn = document.getElementById('obsCloseActionBtn');
  const modalTitle = document.getElementById('obsModalTitle');
  const modalSub = document.getElementById('obsModalSub');
  const noteLabel = document.getElementById('obsNoteLabel');
  const secondConsent = document.getElementById('obsSecondConsent');
  const submitBtn = document.getElementById('obsSubmitBtn');
  const actionForm = document.getElementById('obsActionForm');
  const modalMode = document.getElementById('obsModalMode');
  const successBox = document.getElementById('obsSuccessBox');

  function openActionModal(mode, lawyerName, lawyerId) {
    if (!actionModal) return;
    actionForm.reset();
    actionForm.style.display = 'flex';
    successBox.style.display = 'none';
    modalMode.value = mode;
    activeInquiryLawyerId = lawyerId || null;

    if (mode === 'lawyer') {
      modalTitle.textContent = 'Аккредитация в закрытом пилоте Legal ID';
      modalSub.textContent = 'Участие для адвокатов и практикующих юристов бесплатно. Проверка документов занимает до 48 часов.';
      noteLabel.textContent = 'Ваш субъект РФ, статус (адвокат / юрист) и профильная практика';
      secondConsent.textContent = 'Принимаю Пользовательское соглашение и регламент независимой верификации Legal ID.';
      submitBtn.textContent = 'Подать заявку на аккредитацию';
    } else {
      modalTitle.textContent = lawyerName ? `Обращение: ${lawyerName}` : 'Обращение к специалисту';
      modalSub.textContent = 'Конфиденциальная передача контакта строго выбранному специалисту без посредников.';
      noteLabel.textContent = 'Краткая фабула вопроса (без паспортных данных и ФИО третьих лиц)';
      secondConsent.textContent = 'Принимаю Пользовательское соглашение и даю согласие на передачу обращения выбранному специалисту.';
      submitBtn.textContent = 'Направить запрос';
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
  if (actionModal) actionModal.addEventListener('click', (e) => { if (e.target === actionModal) closeActionModal(); });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDossierModal();
      closeActionModal();
    }
  });

  if (actionForm) {
    actionForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('obsInputName').value.trim();
      const contact = document.getElementById('obsInputContact').value.trim();
      const note = document.getElementById('obsInputNote').value.trim() || 'Запрос консультации через платформу LegalCodex';
      const checks = actionForm.querySelectorAll('input[type="checkbox"]');
      const c1 = checks[0] ? checks[0].checked : false;
      const c2 = checks[1] ? checks[1].checked : false;

      if (liveApiOnline && modalMode.value === 'client') {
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
            preferred_format: formatSelect.value === 'all' ? 'both' : formatSelect.value,
            consent_pdn_152fz: c1,
            consent_transfer: c2
          })
        });
        if (res.ok) {
          const out = await res.json();
          successBox.textContent = `Запрос № ${String(out.request_id).slice(0, 8)} зарегистрирован в PostgreSQL 16 с фиксацией согласия 152-ФЗ и записью в аудит.`;
        } else {
          const err = await res.json().catch(() => ({}));
          window.alert(err.detail || `Ошибка отправки (${res.status}). Проверьте корректность полей.`);
          return;
        }
      } else {
        successBox.textContent = 'Заявка зарегистрирована. Модератор свяжется с вами в рабочее время.';
      }

      actionForm.style.display = 'none';
      successBox.style.display = 'block';
    });
  }

  if (IS_STATIC_GHPAGES) {
    document.querySelectorAll('a[href="cabinet.html"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openActionModal('lawyer', null, null);
      });
    });
  }
})();
