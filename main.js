const form = document.querySelector('#request-form');
const audience = document.querySelector('#audience');
const direction = document.querySelector('#direction');
const message = document.querySelector('#message');
const copy = document.querySelector('#copy');
const feedback = document.querySelector('#feedback');
const empty = document.querySelector('#empty');
const requestTitle = document.querySelector('#request-title');
const choiceLinks = [...document.querySelectorAll('[data-choice]')];
const choices = choiceLinks.filter(link => link.classList.contains('choose'));
const askSchedule = document.querySelector('#ask-schedule');
const askKit = document.querySelector('#ask-kit');
const choiceLabels = new Map(choices.map(choice => [choice, choice.getAttribute('aria-label')]));
const originalOptions = Array.from(direction.options);

const directions = {
  little: {
    audiences: ['little'],
    intro: 'Хочу узнать о пробном занятии «Танцы + детский фитнес» для ребёнка 2,5–5 лет.',
  },
  dance: {
    audiences: ['little', 'children'],
    intro: 'Хочу узнать о пробном занятии по танцам для ребёнка.',
  },
  fitness: {
    audiences: ['little', 'children', 'teen'],
    intro: 'Хочу узнать о пробном занятии по бережному фитнесу с Верой.',
  },
};

const generalIntros = {
  all: 'Хочу узнать о пробном занятии в студии «Княжна».',
  little: 'Хочу узнать о пробном занятии для ребёнка 2,5–5 лет.',
  children: 'Хочу узнать о пробном занятии для ребёнка старше 5 лет.',
  teen: 'Хочу узнать о пробном занятии для подростка.',
  adult: 'Хочу узнать о пробном занятии для взрослого.',
};

let messageRevision = 0;

function matchesAudience(key, age) {
  return age === 'all' || directions[key].audiences.includes(age);
}

function renderRequest(preferredChoice = direction.value) {
  const available = originalOptions.filter(({ value }) =>
    value === 'general' || matchesAudience(value, audience.value),
  );
  direction.replaceChildren(...available);
  direction.value = available.some(option => option.value === preferredChoice) ? preferredChoice : 'general';
  empty.hidden = available.length > 1;

  const selected = directions[direction.value];
  const intro = selected?.intro ?? generalIntros[audience.value];
  const details = audience.value === 'teen' && selected ? ' для подростка' : '';
  const question = selected ? 'есть ли подходящая группа' + details : 'какие направления доступны';
  const timing = askSchedule.checked
    ? 'На какие дни и время можно записаться и сколько стоит пробное занятие?'
    : 'Когда можно прийти?';
  const kit = askKit.checked ? ' Какую одежду и обувь взять с собой?' : '';
  message.value = 'Здравствуйте! ' + intro + ' Подскажите, пожалуйста, ' + question + '? ' + timing + kit;
  messageRevision += 1;
  copy.removeAttribute('data-copied');
  feedback.textContent = '';

  for (const choice of choices) {
    const active = choice.dataset.choice === direction.value;
    choice.closest('article').classList.toggle('is-selected', active);
    choice.textContent = active ? 'Выбрано' : 'Выбрать';
    choice.setAttribute('aria-label', active ? choiceLabels.get(choice).replace('Выбрать', 'Выбрано:') : choiceLabels.get(choice));
    if (active) {
      choice.setAttribute('aria-current', 'true');
    } else {
      choice.removeAttribute('aria-current');
    }
  }
}

audience.addEventListener('change', () => renderRequest());
direction.addEventListener('change', () => renderRequest());
askSchedule.addEventListener('change', () => renderRequest());
askKit.addEventListener('change', () => renderRequest());

const filters = document.querySelector('#filters');
const filterButtons = [...filters.querySelectorAll('[data-filter]')];
const catalogEmpty = document.querySelector('#catalog-empty');
const filterStatus = document.querySelector('#filter-status');
const filterRequest = document.querySelector('#filter-request');
let catalogAudience = 'all';

filters.hidden = false;
for (const button of filterButtons) {
  button.addEventListener('click', () => {
    catalogAudience = button.dataset.filter;
    let visibleCount = 0;
    for (const choice of choices) {
      const match = matchesAudience(choice.dataset.choice, catalogAudience);
      choice.closest('article').hidden = !match;
      visibleCount += Number(match);
    }
    for (const item of filterButtons) {
      item.setAttribute('aria-pressed', String(item === button));
    }
    catalogEmpty.hidden = visibleCount > 0;
    filterStatus.textContent = visibleCount ? 'Подходящих направлений: ' + visibleCount : 'Подходящих направлений в списке нет.';
    scheduleDepth();
  });
}

function plainClick(event) {
  return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

filterRequest.addEventListener('click', event => {
  if (!plainClick(event)) return;
  audience.value = catalogAudience;
  renderRequest('general');
  requestTitle.focus({ preventScroll: true });
});

for (const link of document.querySelectorAll('[data-question]')) {
  link.addEventListener('click', event => {
    if (!plainClick(event)) return;
    const field = link.dataset.question === 'kit' ? askKit : askSchedule;
    field.checked = true;
    renderRequest();
    requestTitle.focus({ preventScroll: true });
  });
}

for (const choice of choiceLinks) {
  choice.addEventListener('click', event => {
    if (!plainClick(event)) return;
    const key = choice.dataset.choice;
    if (choice.classList.contains('choose') && catalogAudience !== 'all') {
      audience.value = catalogAudience;
    } else if (!matchesAudience(key, audience.value)) {
      audience.value = 'all';
    }
    renderRequest(key);
    requestTitle.focus({ preventScroll: true });
  });
}

form.addEventListener('reset', event => {
  event.preventDefault();
  audience.value = 'all';
  askSchedule.checked = false;
  askKit.checked = false;
  renderRequest('general');
});
form.addEventListener('submit', event => event.preventDefault());

copy.addEventListener('click', async () => {
  const revision = messageRevision;
  copy.removeAttribute('data-copied');
  try {
    await navigator.clipboard.writeText(message.value);
    if (revision !== messageRevision) return;
    copy.dataset.copied = 'true';
    feedback.textContent = 'Запрос скопирован.';
  } catch {
    if (revision !== messageRevision) return;
    message.focus({ preventScroll: true });
    message.select();
    feedback.textContent = 'Копирование недоступно. Текст выделен, его можно скопировать вручную.';
  }
});

const motionButton = document.querySelector('#motion');
const hero = motionButton.closest('.hero');
let beatTimer;

motionButton.hidden = false;
motionButton.addEventListener('click', () => {
  clearTimeout(beatTimer);
  hero.classList.remove('is-beating');
  // Flush the cleared state so a second tap starts a fresh beat.
  hero.getBoundingClientRect();
  hero.classList.add('is-beating');
  beatTimer = setTimeout(() => hero.classList.remove('is-beating'), 980);
});

renderRequest();

const root = document.documentElement;
const parallaxSections = [...document.querySelectorAll('[data-parallax]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let depthFrame = 0;

function updateDepth() {
  depthFrame = 0;
  const travel = root.scrollHeight - innerHeight;
  root.style.setProperty('--scroll-progress', travel > 0 ? Math.min(1, Math.max(0, scrollY / travel)) : 0);

  for (const section of parallaxSections) {
    if (reducedMotion.matches) {
      section.style.removeProperty('--depth');
      continue;
    }
    const bounds = section.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= innerHeight) continue;
    const offset = (innerHeight / 2 - bounds.top - bounds.height / 2) * 0.1;
    section.style.setProperty('--depth', Math.max(-35, Math.min(35, offset)) + 'px');
  }
}

function scheduleDepth() {
  if (!depthFrame) depthFrame = requestAnimationFrame(updateDepth);
}

addEventListener('scroll', scheduleDepth, { passive: true });
addEventListener('resize', scheduleDepth);
addEventListener('load', scheduleDepth);
reducedMotion.addEventListener('change', scheduleDepth);
scheduleDepth();

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
for (const card of document.querySelectorAll('[data-tilt]')) {
  function resetTilt() {
    card.style.removeProperty('--tilt-x');
    card.style.removeProperty('--tilt-y');
  }

  card.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !finePointer.matches || reducedMotion.matches) return;
    const bounds = card.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    card.style.setProperty('--tilt-x', (-y * 9).toFixed(2) + 'deg');
    card.style.setProperty('--tilt-y', (x * 9).toFixed(2) + 'deg');
  });
  card.addEventListener('pointerleave', resetTilt);
  reducedMotion.addEventListener('change', resetTilt);
}

const crownSpin = document.querySelector('#crown-spin');
let crownAngle = -16;
crownSpin.hidden = false;
crownSpin.addEventListener('click', () => {
  crownAngle += 225;
  crownSpin.closest('.crown-card').style.setProperty('--crown-angle', crownAngle + 'deg');
});
