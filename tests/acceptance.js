const { chromium } = require('playwright');
// Запуск: python3 -m http.server 8080, затем node tests/acceptance.js [URL]
const URL = process.argv[2] || 'http://localhost:8080/';
const results = [];
const check = (name, ok, extra='') => { results.push([ok ? 'PASS' : 'FAIL', name, extra]); };
(async () => {
  const b = await chromium.launch();
  // 1. Ширины
  for (const [w,h] of [[360,740],[390,844],[768,1024],[1280,720],[1366,768],[1440,900],[1920,1080]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
    await p.goto(URL, { waitUntil: 'networkidle' });
    const r = await p.evaluate(() => { const c = document.querySelector('#hero-cta').getBoundingClientRect(); return { bottom: c.bottom, top: c.top, ih: innerHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
    check(`${w}px: CTA «Подготовить запрос» на первом экране`, r.top >= 0 && r.bottom <= r.ih, JSON.stringify({top:r.top|0,bottom:r.bottom|0,ih:r.ih}));
    // прокрутка всей страницы, проверка горизонтального скролла на каждом шаге
    const H = await p.evaluate(() => document.body.scrollHeight); let maxSW = 0;
    for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(40); maxSW = Math.max(maxSW, await p.evaluate(() => document.documentElement.scrollWidth)); }
    check(`${w}px: нет горизонтальной прокрутки`, maxSW <= w, `scrollWidth=${maxSW}`);
    await p.waitForTimeout(400);
    const imgs = await p.evaluate(() => [...document.images].map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, alt: i.alt })));
    check(`${w}px: все изображения загружены`, imgs.every(i => i.ok), imgs.filter(i=>!i.ok).map(i=>i.src).join(','));
    check(`${w}px: у изображений есть подписи alt`, imgs.every(i => i.alt.length > 10));
    check(`${w}px: нет ошибок в консоли`, errs.length === 0, errs.join(' | '));
    await p.close();
  }

  // 2. Сценарий запроса
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: 'networkidle' });
  const msg = () => p.inputValue('#message');
  const initial = await msg();
  check('Начальное состояние: общий вопрос', initial.includes('Хочу узнать о занятиях') && await p.isChecked('input[name=dir][value=general]'), initial);

  // Корона
  await p.click('.gem-btn[data-pick="dance"]');
  check('Корона: камень «Танцы» загорается', await p.getAttribute('.gem-btn[data-pick="dance"]', 'aria-pressed') === 'true' && await p.evaluate(() => document.querySelector('.gem-wrap[data-gem=dance]').classList.contains('is-on')));
  check('Корона: подпись объясняет выбор', (await p.textContent('#crown-caption')).includes('Танцы'));
  await p.click('#hero-cta');
  await p.waitForTimeout(900);
  check('CTA переносит выбор в запрос', await p.isChecked('input[name=dir][value=dance]') && (await msg()).includes('по танцам'), await msg());
  check('Фокус на заголовке запроса', await p.evaluate(() => document.activeElement.id) === 'request-title');

  // Строка направления
  await p.click('a.btn[data-pick="little"]');
  await p.waitForTimeout(300);
  check('«Хочу сюда» малыши → текст запроса', (await msg()).includes('«Танцы + детский фитнес»'), await msg());
  check('Ярлык превью совпадает', (await p.textContent('#preview-tag')) === 'Танцы + детский фитнес');

  // Возраст, несовместимый с направлением
  await p.click('#age-list label:has(input[value=teen])');
  check('Подросток + малыши → переключение на общий вопрос с пояснением', await p.isChecked('input[name=dir][value=general]') && (await p.textContent('#switch-note')).length > 10);
  check('Подросток: видно только «Бережный фитнес» и общий вопрос', await p.evaluate(() => [...document.querySelectorAll('[data-option]')].filter(l => !l.hidden).map(l => l.dataset.option).join()) === 'fitness,general');
  await p.click('[data-option=fitness]');
  check('Подросток + фитнес → текст', (await msg()).includes('Хочу записать подростка на пробное занятие по бережному фитнесу к Вере'), await msg());

  // Пустой результат
  await p.click('#age-list label:has(input[value=adult])');
  check('Взрослый: пустое состояние', await p.isVisible('#empty') && await p.evaluate(() => [...document.querySelectorAll('[data-option]')].filter(l => !l.hidden).length) === 1);
  check('Взрослый: общий вопрос в тексте', (await msg()).includes('занятия для взрослых'), await msg());
  await p.click('#empty-reset');
  check('Возврат из пустого состояния', await p.isChecked('input[name=age][value=any]') && !(await p.isVisible('#empty')));

  // Вопросы и имя
  await p.click('.checks label:has(input[value=schedule])');
  await p.click('.checks label:has(input[value=price])');
  await p.fill('#visitor-name', 'Анна<script>');
  const t = await msg();
  check('Вопросы и имя добавлены в текст', t.includes('В какие дни и время') && t.includes('Сколько стоит пробное') && !t.includes('<') && t.includes('Меня зовут Анна'), t);

  // Копирование — успех
  await p.click('#copy');
  await p.waitForTimeout(300);
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  check('Копирование: буфер = текст запроса', clip === await msg());
  check('Копирование: успех показан после подтверждения', await p.getAttribute('#copy', 'data-state') === 'done' && (await p.textContent('#feedback')).includes('скопирован'));
  check('Ссылка ВК: vk.me/dance_knazna в новой вкладке', await p.getAttribute('#vk-link', 'href') === 'https://vk.me/dance_knazna' && await p.getAttribute('#vk-link', 'target') === '_blank');
  // Изменение текста сбрасывает статус
  await p.click('.checks label:has(input[value=kit])');
  check('Изменение текста сбрасывает «Скопировано»', await p.getAttribute('#copy', 'data-state') === null && (await p.textContent('#feedback')) === '');

  // Сброс
  await p.click('#reset');
  check('Сброс возвращает начальный текст', (await msg()) === initial && await p.inputValue('#visitor-name') === '', await msg());
  check('Сброс гасит камни короны', await p.evaluate(() => !document.querySelector('.crown-stage').classList.contains('has-pick')));

  // Копирование — ошибка
  await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); document.execCommand = () => false; });
  await p.click('#copy');
  await p.waitForTimeout(300);
  const sel = await p.evaluate(() => { const m = document.querySelector('#message'); return { a: document.activeElement === m, s: m.selectionStart, e: m.selectionEnd, len: m.value.length }; });
  check('Ошибка копирования: успех не показан', await p.getAttribute('#copy', 'data-state') === null && (await p.textContent('#feedback')).includes('не получилось'));
  check('Ошибка копирования: текст выделен для ручного копирования', sel.a && sel.s === 0 && sel.e === sel.len, JSON.stringify(sel));
  await ctx.close();

  // 3. Клавиатура и меню
  const k = await b.newPage({ viewport: { width: 360, height: 740 } });
  await k.goto(URL, { waitUntil: 'networkidle' });
  await k.keyboard.press('Tab');
  check('Tab: первой фокусируется ссылка «К содержанию»', await k.evaluate(() => document.activeElement.className) === 'skip');
  const order = [];
  for (let i = 0; i < 12; i++) { await k.keyboard.press('Tab'); order.push(await k.evaluate(() => (document.activeElement.textContent || '').trim().slice(0, 24))); }
  check('Tab: меню, CTA и камни доступны с клавиатуры', order.some(t => t.startsWith('Меню')) && order.some(t => t.startsWith('Подготовить запрос')) && order.some(t => t.startsWith('Танцы')), order.join(' / '));
  await k.focus('.menu-button'); await k.keyboard.press('Enter');
  check('Меню открывается', await k.evaluate(() => document.querySelector('#menu').open));
  await k.keyboard.press('Escape');
  check('Esc закрывает меню и возвращает фокус', await k.evaluate(() => !document.querySelector('#menu').open && document.activeElement.classList.contains('menu-button')));
  await k.click('.menu-button'); await k.click('#menu nav a[href="#faq"]'); await k.waitForTimeout(2000);
  check('Пункт меню ведёт к разделу', await k.evaluate(() => { const r = document.querySelector('#faq').getBoundingClientRect(); return !document.querySelector('#menu').open && r.top < 200 && r.top > -50; }));
  // Пробел по камню
  await k.focus('.gem-btn[data-pick=fitness]'); await k.keyboard.press('Space');
  check('Камень выбирается пробелом', await k.getAttribute('.gem-btn[data-pick=fitness]', 'aria-pressed') === 'true');
  await k.close();

  // 4. Анимации и статичный режим
  const a = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await a.goto(URL, { waitUntil: 'networkidle' });
  const y0 = await a.evaluate(() => scrollY); await a.mouse.wheel(0, 1200); await a.waitForTimeout(500);
  check('Во время входной анимации прокрутка работает', (await a.evaluate(() => scrollY)) > y0);
  check('Кнопки доступны во время анимации', await a.evaluate(() => getComputedStyle(document.querySelector('#hero-cta')).pointerEvents !== 'none'));
  await a.close();
  const rm = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await rm.goto(URL, { waitUntil: 'networkidle' });
  const st = await rm.evaluate(() => ({ motion: document.documentElement.classList.contains('motion'), op: getComputedStyle(document.querySelector('#faq .faq')).opacity, gem: getComputedStyle(document.querySelector('.gem-wrap')).animationName }));
  check('prefers-reduced-motion: статичный режим, контент виден без прокрутки', !st.motion && st.op === '1' && st.gem === 'none', JSON.stringify(st));
  await rm.click('.gem-btn[data-pick=little]');
  check('prefers-reduced-motion: выбор камня работает', await rm.getAttribute('.gem-btn[data-pick=little]', 'aria-pressed') === 'true');
  await rm.close();

  // 5. Без JS
  const nj = await b.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 740 } });
  const n = await nj.newPage(); await n.goto(URL);
  check('Без JS: текст запроса и ссылка ВК доступны', (await n.inputValue('#message')).length > 50 && await n.isVisible('#vk-link') && !(await n.isVisible('#copy')));
  await nj.close();

  await b.close();
  for (const r of results) console.log(r[0], '·', r[1], r[0] === 'FAIL' && r[2] ? '→ ' + r[2] : '');
  console.log(`\n${results.filter(r => r[0] === 'PASS').length}/${results.length} passed`);
})();
