'use strict';

/* ==========================================================
   Данные — только то, что подтверждено постами сообщества ВК
   ========================================================== */
const DIRECTIONS = {
  little: {
    title: 'Танцы + детский фитнес',
    ages: ['little'],
    phrase: 'на пробное занятие «Танцы + детский фитнес»',
    caption: '<b>Танцы + детский фитнес</b> — для детей от 2,5 до 5 лет: бережный игровой формат без перегрузок и слёз.',
  },
  dance: {
    title: 'Танцы',
    ages: ['children'],
    phrase: 'на пробное занятие по танцам',
    caption: '<b>Танцы</b> — репетиции в зале, конкурсы и фестивали: шанс выйти на большую сцену.',
  },
  fitness: {
    title: 'Бережный фитнес',
    ages: ['children', 'teen'],
    phrase: 'на пробное занятие по бережному фитнесу к Вере',
    caption: '<b>Бережный фитнес</b> — оздоровление и ЛФК с Верой для детей и подростков.',
  },
};

const AGES = {
  any: { who: null, label: 'Возраст не указан' },
  little: { who: 'ребёнка 2,5–5 лет', label: '2,5–5 лет' },
  children: { who: 'ребёнка старше 5 лет', label: 'старше 5 лет' },
  teen: { who: 'подростка', label: 'подросток' },
  adult: { who: 'взрослого', label: 'взрослый' },
};

const QUESTIONS = {
  schedule: 'В какие дни и время проходят занятия?',
  price: 'Сколько стоит пробное занятие?',
  kit: 'Что взять с собой на первое занятие?',
};

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const plainClick = e => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

function applyMotionFlag() {
  root.classList.toggle('motion', !reducedMotion.matches);
}
applyMotionFlag();
reducedMotion.addEventListener('change', applyMotionFlag);

/* ==========================================================
   Мобильное меню
   ========================================================== */
const menu = $('#menu');
const menuButton = $('.menu-button');
if (menu && typeof menu.showModal === 'function') {
  menuButton.hidden = false;
  menuButton.addEventListener('click', () => {
    menu.showModal();
    menuButton.setAttribute('aria-expanded', 'true');
  });
  let navigating = false;
  menu.addEventListener('close', () => {
    menuButton.setAttribute('aria-expanded', 'false');
    if (!navigating) menuButton.focus({ preventScroll: true });
    navigating = false;
  });
  $('.close-button', menu).addEventListener('click', () => menu.close());
  menu.addEventListener('click', e => {
    if (e.target === menu) menu.close();
    const link = e.target.closest('a[href^="#"]');
    if (link && plainClick(e)) {
      navigating = true;
      menu.close();
      goTo(e, link.getAttribute('href'));
    }
  });
}

/* Переход к разделу: штатная прокрутка + фокус на заголовок для клавиатуры и экранных дикторов */
function goTo(e, hash) {
  const target = document.querySelector(hash);
  if (!target) return;
  e.preventDefault();
  history.pushState(null, '', hash);
  target.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
  focusHeading(target);
}

function focusHeading(section) {
  const heading = section?.matches('h2') ? section : section?.querySelector('h2[tabindex]');
  heading?.focus({ preventScroll: true });
}

/* ==========================================================
   Конструктор запроса
   ========================================================== */
const form = $('#builder');
const controls = $('#builder-controls');
const message = $('#message');
const copyBtn = $('#copy');
const copyLabel = $('.copy-label', copyBtn);
const feedback = $('#feedback');
const vkLink = $('#vk-link');
const resetBtn = $('#reset');
const empty = $('#empty');
const switchNote = $('#switch-note');
const previewTag = $('#preview-tag');
const nameInput = $('#visitor-name');
const requestTitle = $('#request-title');
const dirOptions = $$('[data-option]');

controls.hidden = false;
copyBtn.hidden = false;
resetBtn.hidden = false;

const state = { age: 'any', dir: 'general', ask: new Set(), name: '' };
let revision = 0;
let copyTimer;

const fits = (dir, age) => dir === 'general' || age === 'any' || DIRECTIONS[dir].ages.includes(age);

function cleanName(value) {
  return value.replace(/[^\p{L}\p{M}\s'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

function buildText() {
  const { age, dir, ask } = state;
  const name = cleanName(state.name);
  const who = AGES[age].who;
  const parts = ['Здравствуйте!'];
  if (name) parts.push(`Меня зовут ${name}.`);
  const questions = [];

  if (dir !== 'general') {
    const d = DIRECTIONS[dir];
    parts.push(who && dir !== 'little' ? `Хочу записать ${who} ${d.phrase}.` : dir === 'little' ? `Хочу записать ребёнка ${d.phrase}.` : `Хочу записаться ${d.phrase}.`);
    questions.push('Есть ли место в группе?');
  } else if (age === 'adult') {
    parts.push('Хочу узнать, есть ли в студии «Княжна» занятия для взрослых.');
    questions.push('Какие варианты можно попробовать?');
  } else if (who) {
    parts.push(`Хочу узнать, какие занятия в студии «Княжна» подойдут для ${who}.`);
    questions.push('Можно ли прийти на пробное занятие?');
  } else {
    parts.push('Хочу узнать о занятиях в студии «Княжна».');
    questions.push('Какие направления подойдут и можно ли прийти на пробное занятие?');
  }

  for (const key of Object.keys(QUESTIONS)) if (ask.has(key)) questions.push(QUESTIONS[key]);

  const [first, ...rest] = questions;
  parts.push('Подскажите, пожалуйста: ' + first.charAt(0).toLowerCase() + first.slice(1));
  parts.push(...rest);
  parts.push('Спасибо!');
  return parts.join(' ');
}

function render({ flash = true } = {}) {
  // Направления, подходящие возрасту
  let visible = 0;
  for (const label of dirOptions) {
    const key = label.dataset.option;
    const show = fits(key, state.age);
    label.hidden = !show;
    if (show && key !== 'general') visible += 1;
  }
  empty.hidden = visible > 0;

  for (const input of $$('input[name="dir"]', form)) input.checked = input.value === state.dir;
  for (const input of $$('input[name="age"]', form)) input.checked = input.value === state.age;
  for (const input of $$('input[name="ask"]', form)) input.checked = state.ask.has(input.value);
  if (nameInput.value !== state.name) nameInput.value = state.name;

  const text = buildText();
  if (message.value !== text) {
    message.value = text;
    if (flash && root.classList.contains('motion')) {
      message.classList.remove('is-updated');
      void message.offsetWidth; // перезапуск подсветки
      message.classList.add('is-updated');
    }
  }
  previewTag.textContent = state.dir === 'general' ? 'Общий вопрос' : DIRECTIONS[state.dir].title;

  revision += 1;
  resetCopyState();
  syncPicks();
}

function resetCopyState() {
  clearTimeout(copyTimer);
  copyBtn.removeAttribute('data-state');
  copyLabel.textContent = 'Скопировать запрос';
  feedback.textContent = '';
  feedback.className = 'feedback';
  vkLink.classList.remove('is-next');
}

function setDirection(dir, { fromAge = false } = {}) {
  if (dir !== 'general' && !fits(dir, state.age)) {
    // Выбранное направление не подходит возрасту — сбрасываем возраст, чтобы не терять выбор
    state.age = 'any';
  }
  state.dir = dir;
  if (!fromAge) switchNote.textContent = '';
}

form.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'age') {
    state.age = t.value;
    if (!fits(state.dir, state.age)) {
      switchNote.textContent = `«${DIRECTIONS[state.dir].title}» не указаны для этого возраста — запрос переключён на общий вопрос.`;
      state.dir = 'general';
    } else {
      switchNote.textContent = '';
    }
  } else if (t.name === 'dir') {
    setDirection(t.value);
  } else if (t.name === 'ask') {
    t.checked ? state.ask.add(t.value) : state.ask.delete(t.value);
  }
  render();
});

nameInput.addEventListener('input', () => {
  state.name = nameInput.value;
  render({ flash: false });
});

form.addEventListener('submit', e => e.preventDefault());
form.addEventListener('reset', e => {
  e.preventDefault();
  Object.assign(state, { age: 'any', dir: 'general', name: '' });
  state.ask.clear();
  switchNote.textContent = '';
  render();
  feedback.textContent = 'Выбор сброшен.';
});

$('#empty-reset').addEventListener('click', () => {
  state.age = 'any';
  switchNote.textContent = '';
  render();
  $('input[name="age"][value="any"]', form).focus();
});

/* Копирование: успех показываем только после подтверждения браузера */
async function writeClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* пробуем запасной способ */ }
  }
  try {
    message.focus({ preventScroll: true });
    message.select();
    return document.execCommand('copy') === true;
  } catch {
    return false;
  }
}

copyBtn.addEventListener('click', async () => {
  const myRevision = revision;
  resetCopyState();
  copyBtn.dataset.state = 'busy';
  const ok = await writeClipboard(message.value);
  if (myRevision !== revision) return; // текст успел измениться — результат устарел
  if (ok) {
    copyBtn.dataset.state = 'done';
    copyLabel.textContent = 'Скопировано';
    feedback.className = 'feedback ok';
    feedback.textContent = 'Запрос скопирован. Откройте сообщество ВК и вставьте текст в сообщение.';
    vkLink.classList.add('is-next');
    copyTimer = setTimeout(() => {
      copyBtn.removeAttribute('data-state');
      copyLabel.textContent = 'Скопировать ещё раз';
    }, 4000);
  } else {
    copyBtn.removeAttribute('data-state');
    feedback.className = 'feedback err';
    feedback.textContent = 'Скопировать автоматически не получилось. Текст выделен — скопируйте его вручную (Ctrl+C или долгое нажатие).';
    message.focus({ preventScroll: true });
    message.select();
  }
});

/* ==========================================================
   Корона: три камня — три направления
   ========================================================== */
const stage = $('#crown-stage');
const picker = $('.gem-picker', stage);
const caption = $('#crown-caption');
const gems = $$('.gem-wrap', stage);
const gemButtons = $$('.gem-btn', stage);
const heroCta = $('#hero-cta');
const defaultCaption = caption.innerHTML;
let heroPick = null;

picker.hidden = false;

function lightGem(key) {
  stage.classList.toggle('has-pick', Boolean(key));
  for (const g of gems) g.classList.toggle('is-on', g.dataset.gem === key);
  for (const b of gemButtons) b.setAttribute('aria-pressed', String(b.dataset.pick === key));
  caption.innerHTML = key ? DIRECTIONS[key].caption + ' Нажмите «Подготовить запрос».' : defaultCaption;
}

function pickInHero(key) {
  heroPick = heroPick === key ? null : key; // повторное нажатие снимает выбор
  lightGem(heroPick);
}

for (const b of gemButtons) b.addEventListener('click', () => pickInHero(b.dataset.pick));
for (const g of gems) {
  g.addEventListener('click', () => pickInHero(g.dataset.gem));
  g.addEventListener('pointerenter', () => g.classList.add('is-hover'));
  g.addEventListener('pointerleave', () => g.classList.remove('is-hover'));
}

heroCta.addEventListener('click', e => {
  if (!plainClick(e)) return;
  if (heroPick) setDirection(heroPick);
  render();
  goTo(e, '#request');
});

/* Синхронизация: выбранное в запросе подсвечивает камень и строку направления */
function syncPicks() {
  const key = state.dir === 'general' ? null : state.dir;
  if (heroPick !== key) {
    heroPick = key;
    lightGem(key);
  }
  for (const row of $$('.dir')) row.classList.toggle('is-picked', row.dataset.dir === key);
}

/* Кнопки «Хочу сюда», «Записаться к Вере», «Добавить в запрос» */
for (const link of $$('a[data-pick]')) {
  link.addEventListener('click', e => {
    if (!plainClick(e)) return;
    setDirection(link.dataset.pick);
    render();
    goTo(e, '#request');
  });
}
for (const link of $$('a[data-ask]')) {
  link.addEventListener('click', e => {
    if (!plainClick(e)) return;
    state.ask.add(link.dataset.ask);
    render();
    goTo(e, '#request');
  });
}

render({ flash: false });

/* ==========================================================
   Прокрутка: прогресс, активный пункт меню, появление секций
   ========================================================== */
const progress = $('.progress');
const stageImg = $('.stage-figure img');
let frame = 0;

function onScroll() {
  frame = 0;
  const travel = root.scrollHeight - innerHeight;
  progress.style.setProperty('--progress', travel > 0 ? Math.min(1, scrollY / travel).toFixed(4) : 0);
  if (stageImg && !reducedMotion.matches) {
    const r = stageImg.parentElement.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) {
      const offset = (innerHeight / 2 - (r.top + r.height / 2)) * 0.08;
      stageImg.style.setProperty('--depth', Math.max(-30, Math.min(30, offset)).toFixed(1) + 'px');
    }
  }
}
const schedule = () => { if (!frame) frame = requestAnimationFrame(onScroll); };
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
schedule();

const navLinks = $$('.nav a');
if ('IntersectionObserver' in window) {
  const spy = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const a of navLinks) {
        if (a.getAttribute('href') === '#' + entry.target.id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      }
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const a of navLinks) {
    const section = document.querySelector(a.getAttribute('href'));
    if (section) spy.observe(section);
  }

  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-in');
        reveal.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
  $$('[data-reveal]').forEach((el, i) => {
    el.style.transitionDelay = (el.matches('.dir, .steps li') ? (i % 4) * 70 : 0) + 'ms';
    reveal.observe(el);
  });
} else {
  $$('[data-reveal]').forEach(el => el.classList.add('is-in'));
}
