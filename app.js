// Curso Interactivo CONECTA(R) - Lectoescritura Nivel 3

const STORAGE_LAST_PAGE = 'conecta_n3_last_page';
const STORAGE_COMPLETED = 'conecta_n3_completed';

let pagesData = [];
let currentPage = Math.max(1, parseInt(localStorage.getItem(STORAGE_LAST_PAGE) || '1', 10) || 1);
let completedPages = new Set();
try {
  completedPages = new Set(JSON.parse(localStorage.getItem(STORAGE_COMPLETED) || '[]'));
} catch {
  completedPages = new Set();
}
let currentAudioId = null;

// Índice exacto según páginas reales del manual CEAR CONECTA(R) Nivel 3 (pág. 3 y pág. 183)
const UNITS = [
  { id: 'portada', tag: '', title: '📘 Portada y Créditos', page: 1 },
  { id: 'indice', tag: '', title: '📑 Índice General', page: 3 },
  { id: 'u8', tag: 'U8', title: 'Lista de la compra · Alisa', page: 5 },
  { id: 'u9', tag: 'U9', title: 'Ayuntamiento · Fatou', page: 23 },
  { id: 'u10', tag: 'U10', title: 'Cocina una receta · Khaled', page: 47 },
  { id: 'u11', tag: 'U11', title: 'Va al médico · Katrina', page: 67 },
  { id: 'u12', tag: 'U12', title: 'En la ciudad · Gang Sheng', page: 91 },
  { id: 'u13', tag: 'U13', title: 'Va a clase · Musta', page: 113 },
  { id: 'u14', tag: 'U14', title: 'Escribe una carta · Yurin', page: 133 },
  { id: 'u15', tag: 'U15', title: 'Busca piso · Irina', page: 147 },
  { id: 'u16', tag: 'U16', title: 'Busca empleo · Ahmed', page: 165 },
  { id: 'guia', tag: 'GUÍA', title: 'Guía del profesorado', page: 183 },
  { id: 'soluciones', tag: 'GUÍA', title: 'Solucionario y guiones', page: 194 }
];

// Context titles for each audio track in the Audio Library
const AUDIO_TITLES = {
  '8.1': 'U8 · Tareas en casa de Alisa',
  '9.1': 'U9 · Empadronamiento de Fatou',
  '10.1': 'U10 · Presentación de Khaled',
  '10.2': 'U10 · Receta de tortilla',
  '11.1-1': 'U11 · Emociones 1 (examen)',
  '11.1-2': 'U11 · Emociones 2 (boda)',
  '11.1-3': 'U11 · Emociones 3 (puntualidad)',
  '11.1-4': 'U11 · Emociones 4 (mascota)',
  '11.1-5': 'U11 · Emociones 5 (sueño)',
  '11.1-6': 'U11 · Emociones 6 (susto)',
  '11.1-7': 'U11 · Emociones 7 (verano)',
  '11.1-8': 'U11 · Emociones 8 (salud)',
  '12.1': 'U12 · Camino al Museo del Prado',
  '14.1': 'U14 · Cosas pendientes de Yurin',
  '15.1': 'U15 · Alquiler del piso de Irina',
  '16.1': 'U16 · Entrevista laboral de Ahmed'
};

// DOM Elements
const appShell = document.getElementById('app-shell');
const menuToggle = document.getElementById('menu-toggle');
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const sidebarCloseBtn = document.getElementById('sidebar-close');
const unitsList = document.getElementById('units-list');
const searchInput = document.getElementById('search-input');

const stageWrapper = document.getElementById('page-stage-wrapper');
const pageImage = document.getElementById('page-image');
const hotspotsLayer = document.getElementById('hotspots-layer');
const pageInput = document.getElementById('page-input');
const totalPagesEl = document.getElementById('total-pages');
const prevBtn = document.getElementById('prev-page');
const nextBtn = document.getElementById('next-page');
const fullscreenBtn = document.getElementById('fullscreen-btn');
const markCompleteBtn = document.getElementById('mark-complete');
const markCompleteLabel = document.getElementById('mark-complete-label');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');

// Audio Elements
const mainAudio = document.getElementById('main-audio');
const currentAudioIdEl = document.getElementById('current-audio-id');
const audioPlayPauseBtn = document.getElementById('audio-play-pause');
const audioRepeatBtn = document.getElementById('audio-repeat');
const audioSpeedSelect = document.getElementById('audio-speed');
const audioProgressFill = document.getElementById('audio-progress-fill');

// Breakpoint synchronized 1:1 with styles.css @media (min-width: 900px)
const desktopMQ = window.matchMedia('(min-width: 900px)');

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseTrackSortKey(id) {
  const m = /^(\d+)\.(\d+)(?:-(\d+))?$/.exec(id);
  if (!m) return [999, 999, 999];
  return [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 0];
}

function getActiveUnitId(pageNum) {
  let activeId = UNITS[0].id;
  for (const u of UNITS) {
    if (pageNum >= u.page) activeId = u.id;
    else break;
  }
  return activeId;
}

// Initialize
async function init() {
  try {
    const res = await fetch('data/pages.json');
    pagesData = await res.json();
    totalPagesEl.textContent = pagesData.length;
    pageInput.max = pagesData.length;

    renderPage(currentPage);
    updateProgress();
    initPractice();
    renderAudioIndex();
  } catch (err) {
    console.error('Error cargando datos del curso:', err);
  }
}

// Sidebar Drawer (Mobile) & Collapse (Desktop)
function closeMobileDrawer() {
  sidebar.classList.remove('open');
  sidebarBackdrop.classList.remove('open');
  if (!desktopMQ.matches) {
    menuToggle.setAttribute('aria-expanded', 'false');
  }
}

function openMobileDrawer() {
  sidebar.classList.add('open');
  sidebarBackdrop.classList.add('open');
  menuToggle.setAttribute('aria-expanded', 'true');
  const activeItem = unitsList.querySelector('.unit-item.active');
  activeItem?.scrollIntoView({ block: 'nearest' });
}

menuToggle.addEventListener('click', () => {
  if (desktopMQ.matches) {
    const isCollapsed = sidebar.classList.toggle('collapsed');
    menuToggle.setAttribute('aria-expanded', String(!isCollapsed));
  } else if (sidebar.classList.contains('open')) {
    closeMobileDrawer();
  } else {
    openMobileDrawer();
  }
});

sidebarBackdrop.addEventListener('click', closeMobileDrawer);
sidebarCloseBtn.addEventListener('click', closeMobileDrawer);

desktopMQ.addEventListener('change', (e) => {
  if (e.matches) {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', String(!sidebar.classList.contains('collapsed')));
  } else {
    menuToggle.setAttribute('aria-expanded', String(sidebar.classList.contains('open')));
  }
});

// Single Keyboard Listener (Arrows + Escape)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (sidebar.classList.contains('open')) {
      closeMobileDrawer();
      return;
    }
    if (!document.fullscreenElement && appShell.classList.contains('immersive')) {
      setImmersiveState(false);
      return;
    }
  }

  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (!document.getElementById('mode-manual')?.classList.contains('active')) return;

  if (e.key === 'ArrowLeft' && currentPage > 1) {
    e.preventDefault();
    renderPage(currentPage - 1);
  } else if (e.key === 'ArrowRight' && currentPage < pagesData.length) {
    e.preventDefault();
    renderPage(currentPage + 1);
  }
});

// Pinch-to-Zoom Safe Touch Swipe Navigation
if (stageWrapper) {
  let touchStartX = 0;
  let touchStartY = 0;
  let isMultiTouch = false;

  stageWrapper.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) {
      isMultiTouch = true;
      return;
    }
    isMultiTouch = false;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  stageWrapper.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) isMultiTouch = true;
  }, { passive: true });

  stageWrapper.addEventListener('touchend', (e) => {
    if (isMultiTouch) return;
    const scale = window.visualViewport ? window.visualViewport.scale : 1;
    const hasHorizontalScroll = stageWrapper.scrollWidth > stageWrapper.clientWidth + 6;
    if (scale > 1.05 || hasHorizontalScroll) return;

    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx > 0 && currentPage > 1) renderPage(currentPage - 1);
      else if (dx < 0 && currentPage < pagesData.length) renderPage(currentPage + 1);
    }
  }, { passive: true });
}

// Immersive / Fullscreen Toggle (iOS Safari + Android + Desktop safe, keeps Audio Bar)
function setImmersiveState(active) {
  appShell.classList.toggle('immersive', active);
  fullscreenBtn.textContent = active ? '✕' : '⛶';
  fullscreenBtn.title = active ? 'Salir de lectura amplia' : 'Modo lectura amplia';
  fullscreenBtn.setAttribute('aria-label', fullscreenBtn.title);
}

fullscreenBtn.addEventListener('click', () => {
  const isActive = appShell.classList.contains('immersive') || Boolean(document.fullscreenElement);
  if (!isActive) {
    setImmersiveState(true);
    if (appShell.requestFullscreen) {
      appShell.requestFullscreen().catch(() => {});
    }
  } else {
    setImmersiveState(false);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }
});

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && appShell.classList.contains('immersive')) {
    setImmersiveState(false);
  }
});

// Mode Switching with Scroll Reset
function switchMode(mode) {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    const isSelected = b.dataset.mode === mode;
    b.classList.toggle('active', isSelected);
    b.setAttribute('aria-selected', String(isSelected));
  });
  document.querySelectorAll('.mode-panel').forEach((p) => {
    p.classList.toggle('active', p.id === `mode-${mode}`);
  });
  const contentArea = document.querySelector('.content-area');
  if (contentArea) contentArea.scrollTop = 0;
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchMode(btn.dataset.mode));
});

// Render Sidebar Units & Accent-Insensitive Search
function renderUnits(filter = '') {
  unitsList.innerHTML = '';
  const rawQuery = filter.trim();
  const q = normalizeText(rawQuery);

  if (q) {
    const matches = pagesData.filter((p) =>
      normalizeText(p.text).includes(q) || String(p.page) === rawQuery
    ).slice(0, 35);

    if (matches.length === 0) {
      const empty = document.createElement('p');
      empty.style.cssText = 'padding:12px;color:#4a5b50;font-size:0.86rem;';
      empty.textContent = 'No se encontraron páginas para esa búsqueda.';
      unitsList.appendChild(empty);
      return;
    }

    matches.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `unit-item ${m.page === currentPage ? 'active' : ''}`;
      const audioTag = m.hotspots.length ? `${m.hotspots.length} 🔊` : 'Lectura';
      btn.innerHTML = `
        <span class="unit-label"><span class="unit-title-text">Página ${m.page}</span></span>
        <span class="unit-badge">${audioTag}</span>
      `;
      btn.addEventListener('click', () => goToPage(m.page));
      unitsList.appendChild(btn);
    });
    return;
  }

  const activeUnitId = getActiveUnitId(currentPage);

  UNITS.forEach((u) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `unit-item ${u.id === activeUnitId ? 'active' : ''}`;
    const tagClass = normalizeText(u.tag);
    const tagHtml = u.tag
      ? `<span class="u-tag ${tagClass}">${u.tag}</span>`
      : '';
    btn.innerHTML = `
      <span class="unit-label">
        ${tagHtml}
        <span class="unit-title-text">${u.title}</span>
      </span>
      <span class="unit-badge">${u.page}</span>
    `;
    btn.addEventListener('click', () => goToPage(u.page));
    unitsList.appendChild(btn);
  });
}

searchInput.addEventListener('input', (e) => renderUnits(e.target.value));

// Preload adjacent page images for instant mobile swiping
function preloadAdjacentPages(pageNum) {
  [pageNum + 1, pageNum - 1].forEach((n) => {
    if (n >= 1 && n <= pagesData.length) {
      const item = pagesData[n - 1];
      if (item?.image) {
        const img = new Image();
        img.src = item.image;
      }
    }
  });
}

// Render Page & Centered Audio Hotspots
function renderPage(pageNum) {
  if (!pagesData.length) return;
  const idx = Math.max(1, Math.min(pagesData.length, pageNum)) - 1;
  const data = pagesData[idx];
  if (!data) return;

  currentPage = data.page;
  localStorage.setItem(STORAGE_LAST_PAGE, String(currentPage));

  pageInput.value = currentPage;
  pageImage.src = data.image;
  pageImage.alt = `Página ${currentPage} del manual CONECTA(R) Nivel 3`;
  prevBtn.disabled = currentPage <= 1;
  nextBtn.disabled = currentPage >= pagesData.length;

  if (stageWrapper) {
    stageWrapper.scrollTop = 0;
  }

  // Update complete button
  const isCompleted = completedPages.has(currentPage);
  markCompleteBtn.classList.toggle('completed', isCompleted);
  markCompleteBtn.setAttribute('aria-pressed', String(isCompleted));
  if (markCompleteLabel) {
    markCompleteLabel.textContent = isCompleted ? 'Completada' : 'Completar';
  }

  // Render audio hotspots centered directly over printed speaker icons (or staggered rows on p. 79)
  hotspotsLayer.innerHTML = '';
  data.hotspots.forEach((h) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `audio-hotspot ${currentAudioId === h.id && !mainAudio.paused ? 'playing' : ''}`;
    const cx = typeof h.cx === 'number' ? h.cx : Math.min(91, Math.max(9, h.x + (h.w || 2) / 2));
    const cy = typeof h.cy === 'number' ? h.cy : Math.min(94, Math.max(6, h.y + 2.8));
    btn.style.left = `${cx}%`;
    btn.style.top = `${cy}%`;
    btn.dataset.audioId = h.id;
    btn.title = `Escuchar pista ${h.id}`;
    btn.setAttribute('aria-label', `Escuchar pista de audio ${h.id}`);
    btn.textContent = `🔊 ${h.id}`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      playAudio(h.id);
    });
    hotspotsLayer.appendChild(btn);
  });

  renderUnits(searchInput.value);
  preloadAdjacentPages(currentPage);
}

function goToPage(num) {
  closeMobileDrawer();
  switchMode('manual');
  renderPage(num);
}

prevBtn.addEventListener('click', () => renderPage(currentPage - 1));
nextBtn.addEventListener('click', () => renderPage(currentPage + 1));
pageInput.addEventListener('change', () => {
  const parsed = parseInt(pageInput.value, 10);
  renderPage(Number.isNaN(parsed) ? currentPage : parsed);
});
pageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    pageInput.blur();
  }
});

// Progress Tracking (completing 1 page always shows >= 1%)
markCompleteBtn.addEventListener('click', () => {
  if (completedPages.has(currentPage)) {
    completedPages.delete(currentPage);
  } else {
    completedPages.add(currentPage);
  }
  localStorage.setItem(STORAGE_COMPLETED, JSON.stringify([...completedPages]));
  renderPage(currentPage);
  updateProgress();
});

function updateProgress() {
  const count = completedPages.size;
  const total = pagesData.length;
  const rawPct = total ? (count / total) * 100 : 0;
  const pct = count > 0 ? Math.max(1, Math.round(rawPct)) : 0;
  progressFill.style.width = `${pct}%`;
  progressText.textContent = `${pct}%`;
  const pill = progressText.closest('.progress-pill');
  if (pill && total) {
    pill.title = `${count} de ${total} páginas completadas (${pct}%)`;
  }
}

// Unified Audio Player (Stops SpeechSynthesis so voices never overlap)
function syncPlayingHighlights(isPlaying) {
  document.querySelectorAll('.audio-hotspot').forEach((el) => {
    el.classList.toggle('playing', isPlaying && el.dataset.audioId === currentAudioId);
  });
  document.querySelectorAll('.audio-card').forEach((card) => {
    card.classList.toggle('playing', isPlaying && card.dataset.audioId === currentAudioId);
  });
}

function playAudio(id) {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  if (currentAudioId === id && !mainAudio.paused) {
    mainAudio.pause();
    return;
  }

  currentAudioId = id;
  mainAudio.src = `assets/audio/${id}.mp3`;
  mainAudio.playbackRate = parseFloat(audioSpeedSelect.value) || 1;

  currentAudioIdEl.textContent = `🔊 ${id}`;
  currentAudioIdEl.classList.add('active');
  audioPlayPauseBtn.disabled = false;
  audioRepeatBtn.disabled = false;
  if (audioProgressFill) audioProgressFill.style.width = '0%';

  mainAudio.play().catch((err) => {
    console.warn('No se pudo reproducir el audio automáticamente:', err);
  });
}

mainAudio.addEventListener('play', () => {
  audioPlayPauseBtn.textContent = '⏸ Pausar';
  syncPlayingHighlights(true);
});

mainAudio.addEventListener('pause', () => {
  audioPlayPauseBtn.textContent = '▶ Reproducir';
  syncPlayingHighlights(false);
});

mainAudio.addEventListener('ended', () => {
  audioPlayPauseBtn.textContent = '▶ Reproducir';
  if (audioProgressFill) audioProgressFill.style.width = '100%';
  syncPlayingHighlights(false);
});

mainAudio.addEventListener('timeupdate', () => {
  if (!audioProgressFill || !mainAudio.duration) return;
  const pct = Math.min(100, (mainAudio.currentTime / mainAudio.duration) * 100);
  audioProgressFill.style.width = `${pct}%`;
});

audioPlayPauseBtn.addEventListener('click', () => {
  if (!currentAudioId) return;
  if (mainAudio.paused) {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    mainAudio.play().catch(() => {});
  } else {
    mainAudio.pause();
  }
});

audioRepeatBtn.addEventListener('click', () => {
  if (!currentAudioId) return;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  mainAudio.currentTime = 0;
  mainAudio.play().catch(() => {});
});

audioSpeedSelect.addEventListener('change', () => {
  mainAudio.playbackRate = parseFloat(audioSpeedSelect.value) || 1;
});

// Speech Helper (Spanish) — pauses MP3 player first so audio never overlaps
function speakSpanish(text) {
  if (!mainAudio.paused) {
    mainAudio.pause();
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'es-ES';
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  }
}

// Practice Mode tailored to CONECTA(R) Nivel 3 (Units 8–16)
function initPractice() {
  // Activity 1: Present-tense conjugation & lowercase reading from U8, U9, U14, U15, U16
  const subjects = [
    { key: 'yo', label: 'Yo', pronoun: 'Yo' },
    { key: 'tu', label: 'Tú', pronoun: 'Tú' },
    { key: 'el', label: 'Ella / Él', pronoun: 'Ella' },
    { key: 'nos', label: 'Nosotras/os', pronoun: 'Nosotras' },
    { key: 'ellos', label: 'Ellas/os', pronoun: 'Ellos' }
  ];

  const verbs = {
    comprar: {
      forms: { yo: 'compro', tu: 'compras', el: 'compra', nos: 'compramos', ellos: 'compran' },
      complement: 'patatas, tomates y aceite en el mercado.'
    },
    vivir: {
      forms: { yo: 'vivo', tu: 'vives', el: 'vive', nos: 'vivimos', ellos: 'viven' },
      complement: 'cerca del ayuntamiento y la estación de metro.'
    },
    escribir: {
      forms: { yo: 'escribo', tu: 'escribes', el: 'escribe', nos: 'escribimos', ellos: 'escriben' },
      complement: 'un correo electrónico para pedir información.'
    },
    alquilar: {
      forms: { yo: 'alquilo', tu: 'alquilas', el: 'alquila', nos: 'alquilamos', ellos: 'alquilan' },
      complement: 'un piso luminoso con contrato y fianza.'
    },
    trabajar: {
      forms: { yo: 'trabajo', tu: 'trabajas', el: 'trabaja', nos: 'trabajamos', ellos: 'trabajan' },
      complement: 'en el turno de mañana con buen horario.'
    }
  };

  let selSubj = subjects[0];
  let selVerb = 'comprar';

  const subjContainer = document.getElementById('subject-tiles');
  const verbContainer = document.getElementById('verb-tiles');
  const conjDisplay = document.getElementById('conjugation-display');
  const sentDisplay = document.getElementById('sentence-display');

  function updateSentence() {
    const form = verbs[selVerb].forms[selSubj.key];
    conjDisplay.textContent = `${selSubj.pronoun.toLowerCase()} ${form}`;
    sentDisplay.textContent = `${selSubj.pronoun} ${form} ${verbs[selVerb].complement}`;
  }

  subjContainer.innerHTML = '';
  subjects.forEach((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tile-btn ${s.key === selSubj.key ? 'active' : ''}`;
    b.textContent = s.label;
    b.addEventListener('click', () => {
      selSubj = s;
      subjContainer.querySelectorAll('.tile-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      updateSentence();
      speakSpanish(sentDisplay.textContent);
    });
    subjContainer.appendChild(b);
  });

  verbContainer.innerHTML = '';
  Object.keys(verbs).forEach((vKey) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tile-btn ${vKey === selVerb ? 'active' : ''}`;
    b.textContent = vKey;
    b.addEventListener('click', () => {
      selVerb = vKey;
      verbContainer.querySelectorAll('.tile-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      updateSentence();
      speakSpanish(sentDisplay.textContent);
    });
    verbContainer.appendChild(b);
  });

  updateSentence();
  document.getElementById('speak-sentence').addEventListener('click', () => {
    speakSpanish(sentDisplay.textContent);
  });

  // Activity 2: Functional Real-Life Listening & Reading Comprehension Quiz
  const quizItems = [
    {
      context: 'U9 · Ayuntamiento',
      prompt: 'Buenos días, vengo al ayuntamiento para registrar mi domicilio en la ciudad.',
      answer: 'el certificado de empadronamiento',
      options: [
        'el certificado de empadronamiento',
        'la lista de la compra',
        'la receta de cocina',
        'el horario de clase'
      ]
    },
    {
      context: 'U15 · Buscar piso',
      prompt: 'Es el dinero que dejas en depósito cuando firmas el alquiler de una vivienda.',
      answer: 'la fianza del alquiler',
      options: [
        'la fianza del alquiler',
        'la factura del agua',
        'el paso de peatones',
        'el estuche escolar'
      ]
    },
    {
      context: 'U11 · En el médico',
      prompt: 'Doctora, me duele mucho la garganta, tengo fiebre y necesito descansar.',
      answer: 'ir al centro de salud',
      options: [
        'ir al centro de salud',
        'cerrar la cuenta del banco',
        'girar a la izquierda',
        'pelar las patatas'
      ]
    },
    {
      context: 'U12 · En la ciudad',
      prompt: 'Perdona, sigue todo recto, gira a la derecha y cruza la calle frente al parque.',
      answer: 'pedir indicaciones en la calle',
      options: [
        'pedir indicaciones en la calle',
        'escribir el currículum',
        'preparar una tortilla',
        'pagar la factura de luz'
      ]
    },
    {
      context: 'U16 · Buscar empleo',
      prompt: 'Mañana a las doce tiene una entrevista; traiga su documento con su experiencia laboral.',
      answer: 'entregar el currículum',
      options: [
        'entregar el currículum',
        'comprar fruta y sal',
        'poner el termómetro',
        'ordenar la mochila'
      ]
    },
    {
      context: 'U15 · Documentos',
      prompt: 'Es el documento mensual de la empresa donde aparece cuánto dinero ganas en tu salario.',
      answer: 'la nómina del trabajo',
      options: [
        'la nómina del trabajo',
        'la carta a la familia',
        'la parada de autobús',
        'la tabla para cortar'
      ]
    },
    {
      context: 'U10 · Receta de cocina',
      prompt: 'Para cocinar este plato necesitamos patatas, cebolla, huevos, aceite de oliva y una sartén.',
      answer: 'hacer tortilla de patatas',
      options: [
        'hacer tortilla de patatas',
        'alquilar un dormitorio',
        'pedir cita previa',
        'comprar una calculadora'
      ]
    },
    {
      context: 'U14 · Gestiones',
      prompt: 'Tengo que mandar un mensaje por internet a la escuela de Barcelona para inscribirme en un curso.',
      answer: 'escribir un correo electrónico',
      options: [
        'escribir un correo electrónico',
        'cruzar la plaza mayor',
        'tomar unas pastillas',
        'alisar el mantel'
      ]
    }
  ];

  let qIdx = 0;

  function loadQuiz() {
    const item = quizItems[qIdx];
    const ctxTag = document.getElementById('quiz-context-tag');
    const counterEl = document.getElementById('quiz-counter');
    const optsEl = document.getElementById('quiz-options');
    const fbEl = document.getElementById('quiz-feedback');
    const nextQBtn = document.getElementById('quiz-next');

    ctxTag.textContent = item.context;
    counterEl.textContent = `${qIdx + 1} / ${quizItems.length}`;
    optsEl.innerHTML = '';
    fbEl.textContent = '';
    nextQBtn.classList.add('hidden');

    const shuffled = [...item.options].sort(() => Math.random() - 0.5);
    shuffled.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-opt';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        if (opt === item.answer) {
          btn.classList.add('correct');
          fbEl.textContent = '🎉 ¡Excelente! Comprendiste la situación.';
          fbEl.style.color = '#15803d';
          nextQBtn.classList.remove('hidden');
        } else {
          btn.classList.add('wrong');
          fbEl.textContent = 'Escucha de nuevo la situación e inténtalo otra vez.';
          fbEl.style.color = '#dc2626';
        }
      });
      optsEl.appendChild(btn);
    });

    document.getElementById('quiz-play-audio').onclick = () => speakSpanish(item.prompt);
    nextQBtn.onclick = () => {
      qIdx = (qIdx + 1) % quizItems.length;
      loadQuiz();
    };
  }
  loadQuiz();

  // Activity 3: Uppercase <-> Lowercase & Consonant Clusters (trabadas) Flashcards
  const cards = [
    {
      tag: 'U9 · TRÁMITES',
      upper: 'EMPADRONAMIENTO',
      lower: 'el empadronamiento',
      example: 'Fatou pide el certificado en el ayuntamiento.',
      emoji: '🏛️'
    },
    {
      tag: 'U11 · SALUD (BR / FR)',
      upper: 'LA FIEBRE',
      lower: 'la fiebre y el termómetro',
      example: 'Katrina tiene fiebre y consulta a su médica.',
      emoji: '🌡️'
    },
    {
      tag: 'U12 · TRABADAS (CL / BL)',
      upper: 'LA BICICLETA',
      lower: 'la bicicleta en la ciudad',
      example: 'Gang Sheng recorre la plaza y va a la biblioteca.',
      emoji: '🚲'
    },
    {
      tag: 'U12 · ORIENTACIÓN',
      upper: 'PASO DE PEATONES',
      lower: 'el paso de peatones',
      example: 'Cruza el paso de peatones y sigue todo recto.',
      emoji: '🚸'
    },
    {
      tag: 'U13 · CLASE',
      upper: 'LA CALCULADORA',
      lower: 'la calculadora y el cuaderno',
      example: 'Musta guarda el estuche y los lápices en su mochila.',
      emoji: '🎒'
    },
    {
      tag: 'U14 · COMUNICACIÓN',
      upper: 'CORREO ELECTRÓNICO',
      lower: 'el correo electrónico',
      example: 'Yurin escribe un correo antes de mudarse a Barcelona.',
      emoji: '✉️'
    },
    {
      tag: 'U15 · VIVIENDA (TR)',
      upper: 'EL CONTRATO',
      lower: 'el contrato y la fianza',
      example: 'Irina revisa el alquiler, la nómina y las facturas.',
      emoji: '🏠'
    },
    {
      tag: 'U16 · EMPLEO (TR)',
      upper: 'LA ENTREVISTA',
      lower: 'la entrevista de trabajo',
      example: 'Ahmed lleva su currículum para el turno de mañana.',
      emoji: '💼'
    }
  ];

  let fcIdx = 0;
  const fcEl = document.getElementById('flashcard');

  function renderCard() {
    fcEl.classList.remove('flipped');
    const c = cards[fcIdx];
    document.getElementById('fc-unit-tag').textContent = c.tag;
    document.getElementById('fc-upper').textContent = c.upper;
    document.getElementById('fc-lower').textContent = c.lower;
    document.getElementById('fc-example').textContent = c.example;
    document.getElementById('fc-emoji').textContent = c.emoji;
  }

  fcEl.addEventListener('click', () => fcEl.classList.toggle('flipped'));
  document.getElementById('fc-prev').addEventListener('click', () => {
    fcIdx = (fcIdx - 1 + cards.length) % cards.length;
    renderCard();
  });
  document.getElementById('fc-next').addEventListener('click', () => {
    fcIdx = (fcIdx + 1) % cards.length;
    renderCard();
  });
  document.getElementById('fc-speak').addEventListener('click', () => {
    const c = cards[fcIdx];
    speakSpanish(`${c.lower}. ${c.example}`);
  });
  renderCard();
}

// Audio Index (All 16 tracks with deterministic sub-track sorting)
function renderAudioIndex() {
  const grid = document.getElementById('audio-grid');
  grid.innerHTML = '';
  const audioMap = new Map();
  pagesData.forEach((p) => {
    p.hotspots.forEach((h) => {
      if (!audioMap.has(h.id)) audioMap.set(h.id, p.page);
    });
  });

  const sortedIds = [...audioMap.keys()].sort((a, b) => {
    const [a1, a2, a3] = parseTrackSortKey(a);
    const [b1, b2, b3] = parseTrackSortKey(b);
    if (a1 !== b1) return a1 - b1;
    if (a2 !== b2) return a2 - b2;
    return a3 - b3;
  });

  sortedIds.forEach((id) => {
    const page = audioMap.get(id);
    const subtitle = AUDIO_TITLES[id] || 'Ejercicio de escucha';
    const card = document.createElement('div');
    card.className = 'audio-card';
    card.dataset.audioId = id;
    card.innerHTML = `
      <div class="audio-card-top">
        <span>🔊 Pista ${id}</span>
        <span class="unit-badge">Pág. ${page}</span>
      </div>
      <div class="audio-card-sub">${subtitle}</div>
      <div class="audio-card-actions">
        <button type="button" class="btn btn-primary btn-small" style="flex:1;">▶ Escuchar</button>
        <button type="button" class="btn btn-small" aria-label="Ir a página ${page}">📖 Ir</button>
      </div>
    `;
    const [playBtn, goBtn] = card.querySelectorAll('button');
    playBtn.addEventListener('click', () => playAudio(id));
    goBtn.addEventListener('click', () => goToPage(page));
    grid.appendChild(card);
  });
}

init();
