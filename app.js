/* ==========================================================================
   LegalCodex — Interactive Landing Page Logic
   1. Transparent Header on Scroll Down
   2. Full-Screen Hero Slider (Auto-progress, Tabs, Arrows, Keyboard, Swipe)
   3. Transparent Legal Match Scoring Algorithm (0–100, ТЗ №1 п. 7.4)
   4. Verified Legal ID Cards, Modals & FAQ Accordion
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     0. DARK / LIGHT THEME TOGGLE (Persisted in localStorage)
     ------------------------------------------------------------------------ */
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const rootEl = document.documentElement;
  const savedTheme = localStorage.getItem('legalcodex-theme');

  if (savedTheme === 'dark') {
    rootEl.setAttribute('data-theme', 'dark');
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const isDark = rootEl.getAttribute('data-theme') === 'dark';
      const nextTheme = isDark ? 'light' : 'dark';
      if (nextTheme === 'dark') {
        rootEl.setAttribute('data-theme', 'dark');
      } else {
        rootEl.removeAttribute('data-theme');
      }
      localStorage.setItem('legalcodex-theme', nextTheme);
    });
  }

  /* ------------------------------------------------------------------------
     1. MINIMALIST HEADER: TRANSPARENT ON SCROLL DOWN
     ------------------------------------------------------------------------ */
  const header = document.getElementById('siteHeader');
  const handleScroll = () => {
    if (window.scrollY > 36) {
      header.classList.add('is-scrolled');
    } else {
      header.classList.remove('is-scrolled');
    }
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  /* ------------------------------------------------------------------------
     2. FULL-BLEED HERO SLIDER
     ------------------------------------------------------------------------ */
  const heroSection = document.getElementById('heroSection');
  const slides = Array.from(document.querySelectorAll('.hero-slide'));
  const tabs = Array.from(document.querySelectorAll('.slider-tab'));
  const prevBtn = document.getElementById('prevSlideBtn');
  const nextBtn = document.getElementById('nextSlideBtn');

  let currentSlide = 0;
  let slideTimer = null;
  const SLIDE_DURATION = 6500;

  function goToSlide(index) {
    const total = slides.length;
    currentSlide = (index + total) % total;

    slides.forEach((slide, idx) => {
      slide.classList.toggle('is-active', idx === currentSlide);
    });

    tabs.forEach((tab, idx) => {
      const isActive = idx === currentSlide;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      // Restart CSS progress animation cleanly
      if (isActive) {
        const fill = tab.querySelector('.slider-tab-fill');
        fill.style.animation = 'none';
        void fill.offsetWidth;
        fill.style.animation = '';
      }
    });

    restartAutoplay();
  }

  function restartAutoplay() {
    clearInterval(slideTimer);
    slideTimer = setInterval(() => {
      goToSlide(currentSlide + 1);
    }, SLIDE_DURATION);
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      goToSlide(Number(tab.dataset.target));
    });
  });

  if (prevBtn) prevBtn.addEventListener('click', () => goToSlide(currentSlide - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => goToSlide(currentSlide + 1));

  heroSection.addEventListener('mouseenter', () => {
    heroSection.classList.add('is-paused');
    clearInterval(slideTimer);
  });

  heroSection.addEventListener('mouseleave', () => {
    heroSection.classList.remove('is-paused');
    restartAutoplay();
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight') goToSlide(currentSlide + 1);
    if (e.key === 'ArrowLeft') goToSlide(currentSlide - 1);
  });

  // Touch swipe support for mobile hero slider
  let touchStartX = 0;
  heroSection.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });
  heroSection.addEventListener('touchend', (e) => {
    const diff = e.changedTouches[0].screenX - touchStartX;
    if (Math.abs(diff) > 50) {
      goToSlide(diff < 0 ? currentSlide + 1 : currentSlide - 1);
    }
  }, { passive: true });

  restartAutoplay();

  /* ------------------------------------------------------------------------
     2.5. SCROLL-REVEAL ENGINE ("Materialize from below on scroll down")
     Declared before renderLawyers() to avoid TDZ errors.
     ------------------------------------------------------------------------ */
  let revealObserver = null;

  function observeScrollRevealElements(nodeList, instantCascade) {
    const items = Array.from(nodeList);
    items.forEach((el, idx) => {
      el.classList.add('reveal-on-scroll');
      el.classList.remove('is-visible');
      el.style.setProperty('--reveal-delay', `${Math.min(idx % 4, 3) * 85}ms`);

      if (instantCascade) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => el.classList.add('is-visible'));
        });
      } else if (revealObserver) {
        revealObserver.observe(el);
      } else {
        el.classList.add('is-visible');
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
    }, {
      threshold: 0.08,
      rootMargin: '0px 0px -30px 0px'
    });

    const singleBlocks = document.querySelectorAll(
      '.section-header, .match-card, .b2b-banner, .footer-bottom'
    );
    singleBlocks.forEach((el) => {
      el.classList.add('reveal-on-scroll');
      el.style.setProperty('--reveal-delay', '0ms');
      revealObserver.observe(el);
    });

    const staggerGroups = [
      '.metrics-grid .metric-item',
      '.practices-grid .practice-panel',
      '.steps-grid .step-card',
      '.security-grid .security-card',
      '.faq-list .faq-item',
      '.footer-grid > div'
    ];

    staggerGroups.forEach((selector) => {
      observeScrollRevealElements(document.querySelectorAll(selector), false);
    });
  }

  initScrollReveal();

  /* ------------------------------------------------------------------------
     3. LEGAL MATCH DATA & TRANSPARENT SCORING ALGORITHM (ТЗ №1 п. 4.2 & 7.4)
     ------------------------------------------------------------------------ */
  const SUBCATEGORIES = {
    family: [
      'Расторжение брака',
      'Раздел имущества',
      'Алиментные обязательства',
      'Место жительства детей',
      'Порядок общения с детьми',
      'Установление отцовства',
      'Брачные договоры'
    ],
    civil: [
      'Договорные споры',
      'Взыскание задолженности',
      'Наследственные споры',
      'Жилищные споры',
      'Имущественные споры',
      'Защита прав потребителей',
      'Возмещение ущерба',
      'Сделки с недвижимостью'
    ]
  };

  // Pilot Legal ID verified profiles (fictional test data per ТЗ №1 п. 12.3)
  const LAWYERS = [
    {
      id: 1,
      initials: 'СА',
      name: 'Соколов Алексей Дмитриевич',
      status: 'Адвокат · Реестр г. Москвы',
      region: 'Москва',
      remote: true,
      office: true,
      experienceYears: 14,
      categories: ['family', 'civil'],
      subcategories: ['Раздел имущества', 'Брачные договоры', 'Сделки с недвижимостью', 'Имущественные споры'],
      verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'],
      confirmedCasesCount: 42,
      caseHighlight: 'Подтверждённая практика по разделу ипотечной недвижимости и долей в бизнесе.',
      available: true
    },
    {
      id: 2,
      initials: 'МЕ',
      name: 'Морозова Елена Викторовна',
      status: 'Адвокат · АП Санкт-Петербурга',
      region: 'Санкт-Петербург',
      remote: true,
      office: true,
      experienceYears: 11,
      categories: ['family'],
      subcategories: ['Расторжение брака', 'Алиментные обязательства', 'Место жительства детей', 'Порядок общения с детьми'],
      verifications: ['Личность', 'Образование', 'Статус адвоката', 'Опыт работы'],
      confirmedCasesCount: 36,
      caseHighlight: 'Специализация на сложных семейных спорах с несовершеннолетними и взыскании алиментов.',
      available: true
    },
    {
      id: 3,
      initials: 'ГД',
      name: 'Громов Дмитрий Сергеевич',
      status: 'Частнопрактикующий юрист · ИП',
      region: 'Москва',
      remote: true,
      office: true,
      experienceYears: 9,
      categories: ['civil'],
      subcategories: ['Договорные споры', 'Взыскание задолженности', 'Защита прав потребителей', 'Возмещение ущерба'],
      verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'],
      confirmedCasesCount: 51,
      caseHighlight: 'Успешное взыскание задолженностей по договорам подряда, займа и защите прав потребителей.',
      available: true
    },
    {
      id: 4,
      initials: 'КН',
      name: 'Ковалёва Наталья Андреевна',
      status: 'Адвокат · АП Краснодарского края',
      region: 'Краснодарский край',
      remote: true,
      office: true,
      experienceYears: 12,
      categories: ['family', 'civil'],
      subcategories: ['Раздел имущества', 'Наследственные споры', 'Жилищные споры', 'Расторжение брака'],
      verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'],
      confirmedCasesCount: 33,
      caseHighlight: 'Подтверждённые кейсы по разделу квартир в браке и оспариванию завещаний в судах общей юрисдикции.',
      available: true
    },
    {
      id: 5,
      initials: 'ВИ',
      name: 'Волков Игорь Олегович',
      status: 'Старший юрист · Юридическая фирма',
      region: 'Свердловская область',
      remote: true,
      office: true,
      experienceYears: 8,
      categories: ['civil'],
      subcategories: ['Жилищные споры', 'Сделки с недвижимостью', 'Наследственные споры', 'Имущественные споры'],
      verifications: ['Личность', 'Образование', 'Опыт работы', 'Практический опыт'],
      confirmedCasesCount: 27,
      caseHighlight: 'Сопровождение сделок с жильём, снятие обременений и признание права собственности через суд.',
      available: true
    },
    {
      id: 6,
      initials: 'ОМ',
      name: 'Орлова Марина Павловна',
      status: 'Адвокат · Реестр г. Москвы',
      region: 'Москва',
      remote: true,
      office: false,
      experienceYears: 10,
      categories: ['family', 'civil'],
      subcategories: ['Установление отцовства', 'Алиментные обязательства', 'Возмещение ущерба', 'Защита прав потребителей'],
      verifications: ['Личность', 'Образование', 'Статус адвоката', 'Практический опыт'],
      confirmedCasesCount: 29,
      caseHighlight: 'Дистанционное ведение дел по всей РФ, подготовка исковых заявлений и апелляционных жалоб.',
      available: true
    }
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

  function populateSubcategories() {
    const cat = categorySelect.value;
    subcategorySelect.innerHTML = '<option value="all">Любая подкатегория</option>';
    const items = cat === 'all'
      ? [...SUBCATEGORIES.family, ...SUBCATEGORIES.civil]
      : (SUBCATEGORIES[cat] || []);

    items.forEach((sub) => {
      const opt = document.createElement('option');
      opt.value = sub;
      opt.textContent = sub;
      subcategorySelect.appendChild(opt);
    });
  }

  categorySelect.addEventListener('change', () => {
    populateSubcategories();
    renderLawyers(true);
  });

  // Transparent weighted algorithm strictly matching ТЗ №1 п. 7.4:
  // 35% Category/problem match | 30% Confirmed experience | 20% Confirmed specialization | 10% Region/format | 5% Availability
  function scoreLawyer(lawyer, filters) {
    let score = 0;
    const reasons = [];

    // 1. Category & circumstances match (35 pts)
    const catMatch = filters.category === 'all' || lawyer.categories.includes(filters.category);
    const subMatch = filters.subcategory === 'all' || lawyer.subcategories.includes(filters.subcategory);
    const textLower = filters.problemText.toLowerCase();
    const keywordHit = textLower.length > 3 && (
      lawyer.caseHighlight.toLowerCase().includes(textLower.slice(0, 6)) ||
      lawyer.subcategories.some((s) => textLower.includes(s.toLowerCase().split(' ')[0]))
    );

    if (!catMatch) return null;
    if (filters.subcategory !== 'all' && !subMatch) return null;
    if (filters.format === 'office' && !lawyer.office) return null;
    if (filters.format === 'remote' && !lawyer.remote) return null;
    if (filters.region !== 'all' && lawyer.region !== filters.region && filters.format === 'office') return null;

    score += subMatch ? 35 : 26;
    if (keywordHit) {
      reasons.push('совпадение по сути описанной ситуации');
    } else if (filters.subcategory !== 'all') {
      reasons.push(`точная практика: «${filters.subcategory}»`);
    } else {
      reasons.push('профильная специализация');
    }

    // 2. Confirmed experience in category (30 pts)
    const expPts = lawyer.verifications.includes('Практический опыт') ? 30 : 22;
    score += expPts;
    reasons.push(`${lawyer.confirmedCasesCount} подтвержд. кейсов`);

    // 3. Confirmed specialization & credentials (20 pts)
    score += lawyer.verifications.includes('Статус адвоката') ? 20 : 18;

    // 4. Region & format (10 pts)
    if (filters.region === 'all' || lawyer.region === filters.region) {
      score += 10;
      reasons.push(lawyer.region);
    } else if (lawyer.remote) {
      score += 7;
      reasons.push('дистанционно по всей РФ');
    }

    // 5. Availability (5 pts)
    if (lawyer.available) score += 5;

    return {
      lawyer,
      score: Math.min(100, score),
      reasonText: reasons.join(' · ')
    };
  }

  function renderLawyers(isFiltered) {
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

    const ranked = LAWYERS
      .map((lawyer) => scoreLawyer(lawyer, filters))
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);

    if (ranked.length === 0) {
      matchSummaryText.textContent = 'По строго заданным параметрам совпадений не найдено.';
      lawyersGrid.innerHTML = `
        <div class="empty-match-state">
          <h3 class="empty-match-title">Подходящих специалистов по точному фильтру пока нет</h3>
          <p class="empty-match-desc">
            В соответствии с принципом честной выдачи LegalCodex мы не показываем нерелевантных юристов. Попробуйте расширить регион или выбрать дистанционный формат консультации.
          </p>
          <button type="button" class="btn btn-navy" id="inlineResetBtn">Показать всех проверенных юристов</button>
        </div>
      `;
      document.getElementById('inlineResetBtn').addEventListener('click', resetFilters);
      return;
    }

    matchSummaryText.textContent = hasActiveFilters
      ? `Найдено ${ranked.length} релевантных специалистов. Отсортировано по прозрачному рейтингу соответствия (0–100).`
      : 'Показаны верифицированные юристы и адвокаты пилотного реестра LegalCodex с подтверждёнными отметками проверки.';

    lawyersGrid.innerHTML = ranked.map(({ lawyer, score, reasonText }) => `
      <article class="lawyer-card">
        <div>
          <div class="lawyer-card-top">
            <div class="lawyer-identity">
              <div class="lawyer-avatar">${lawyer.initials}</div>
              <div>
                <h3 class="lawyer-name">${lawyer.name}</h3>
                <div class="lawyer-meta">${lawyer.status} · ${lawyer.region}</div>
              </div>
            </div>
            <div class="match-score-badge" title="Прозрачный балл соответствия Legal Match">
              <span class="match-score-num">${score}/100</span>
              <span class="match-score-lbl">Match</span>
            </div>
          </div>

          <ul class="verification-list" aria-label="Отметки подтверждения">
            ${lawyer.verifications.map((v) => `<li class="verification-badge">✓ ${v}</li>`).join('')}
          </ul>

          <div class="lawyer-specs">
            ${lawyer.subcategories.map((s) => `<span class="spec-tag">${s}</span>`).join('')}
          </div>

          <div class="match-reason-box">
            <strong>Почему подходит:</strong> ${reasonText}. ${lawyer.caseHighlight}
          </div>
        </div>

        <div class="lawyer-card-footer">
          <div class="lawyer-exp">Стаж: <strong>${lawyer.experienceYears} лет</strong> · ${lawyer.remote ? 'Онлайн / РФ' : 'Очно'}</div>
          <button type="button" class="btn btn-navy" data-contact-lawyer="${lawyer.name}">Обратиться</button>
        </div>
      </article>
    `).join('');

    // Bind contact buttons on cards
    lawyersGrid.querySelectorAll('[data-contact-lawyer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openModal('client', btn.dataset.contactLawyer);
      });
    });

    // Apply scroll-reveal cascade to newly rendered lawyer cards
    if (typeof observeScrollRevealElements === 'function') {
      observeScrollRevealElements(lawyersGrid.querySelectorAll('.lawyer-card'), isFiltered);
    }
  }

  function resetFilters() {
    categorySelect.value = 'all';
    populateSubcategories();
    regionSelect.value = 'all';
    formatSelect.value = 'all';
    problemInput.value = '';
    renderLawyers(false);
  }

  resetFilterBtn.addEventListener('click', resetFilters);

  matchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    renderLawyers(true);
    document.getElementById('experts').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  [subcategorySelect, regionSelect, formatSelect].forEach((el) => {
    el.addEventListener('change', () => renderLawyers(true));
  });

  populateSubcategories();
  renderLawyers(false);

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
     5. INTERACTIVE MODALS (Client Inquiry & Lawyer Pilot Registration)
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

  function openModal(mode, lawyerName) {
    modalForm.reset();
    modalForm.style.display = 'flex';
    modalSuccess.style.display = 'none';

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
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
  });

  modalForm.addEventListener('submit', (e) => {
    e.preventDefault();
    modalForm.style.display = 'none';
    modalSuccess.style.display = 'block';
  });

  /* Mobile menu quick scroll fallback */
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      document.getElementById('match').scrollIntoView({ behavior: 'smooth' });
    });
  }
})();
