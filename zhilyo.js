/* Список жилья для покупателей гайда. Данные лежат зашифрованными в zhilyo-data.json (собирает закрытый репозиторий
   realty-data/zhilyo): код покупателя открывает ключ, ключ открывает список. Без кода прочитать файл нельзя. */
(() => {
  'use strict';
  const KEY = 'svoy:zhilyo';
  const $ = (id) => document.getElementById(id);
  const gate = $('zh-gate'), room = $('zh-room'), form = $('zh-form'), input = $('zh-code'), error = $('zh-error'), list = $('zh-list');
  const KIND = { apartment: 'Квартира', house: 'Дом', room: 'Комната' };
  const SITE = { chotot: 'Chợ Tốt', muaban: 'muaban.net' };
  const STEP = 20;
  let data = null, shown = STEP;

  const store = {
    get: () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } },
    set: (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) { /* без памяти */ } }
  };
  const clean = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const plural = (n, one, few, many) => {
    const a = n % 10, b = n % 100;
    return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
  };
  const mln = (v) => `${(v / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} млн ₫`;
  const daysAgo = (iso) => Math.max(0, Math.round((new Date(new Date().toDateString()) - new Date(`${iso.slice(0, 10)}T00:00`)) / 864e5));
  const when = (iso) => { const n = daysAgo(iso); return n === 0 ? 'сегодня' : n === 1 ? 'вчера' : `${n} ${plural(n, 'день', 'дня', 'дней')} назад`; };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const safe = (url) => (/^https:\/\//.test(url || '') ? url : '');

  const open = async (sealed, key) => {
    const all = bytes(sealed);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12)));
  };
  const unlock = async (code) => {
    const res = await fetch('zhilyo-data.json');
    if (!res.ok) throw new Error('net');
    const box = await res.json();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
    const wrap = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(box.salt), iterations: box.rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    for (const sealed of box.keys) {
      let raw;
      try { raw = await open(sealed, wrap); } catch (e) { continue; } // это ключ другого кода
      const main = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      return JSON.parse(new TextDecoder().decode(await open(box.data, main)));
    }
    return null;
  };

  const title = (i) => [KIND[i.kind], i.rooms ? `${i.rooms} ${plural(i.rooms, 'спальня', 'спальни', 'спален')}` : '', i.area ? `${i.area} м²` : ''].filter(Boolean).join(', ');

  const message = (i) => ['Chào anh/chị ạ. Em là người Nga. Em xem tin cho thuê nhà này:', i.url,
    'Nhà còn trống không ạ?', `Em muốn thuê ${$('zh-term').value} tháng, anh/chị có cho thuê không ạ?`,
    ...i.ask.map((a) => a.vn).filter(Boolean)].join('\n');

  const card = (i) => {
    const box = el('article', 'zh-card');
    const photos = i.photos.map(safe).filter(Boolean);
    if (photos.length) {
      const strip = el('div', 'zh-photos');
      strip.tabIndex = 0;
      strip.setAttribute('role', 'group');
      strip.setAttribute('aria-label', `Фото из объявления, ${photos.length}`);
      photos.forEach((src, n) => {
        const img = el('img');
        img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
        img.alt = `${title(i)}, фото ${n + 1}`;
        img.onerror = () => { img.remove(); if (!strip.children.length) strip.remove(); };
        img.src = src;
        strip.append(img);
      });
      box.append(strip);
    }
    const body = el('div', 'zh-body');
    body.append(el('p', 'zh-price', mln(i.price)));
    body.lastChild.append(el('span', '', ' в месяц'));
    body.append(el('h2', 'zh-title', title(i)));
    body.append(el('p', 'zh-where', [i.ward ? `Район ${i.ward}: ${i.wardRu}` : 'Район не указан', when(i.date)].join(' · ')));
    if (i.deposit) body.append(el('p', 'zh-line', `Залог по объявлению: ${mln(i.deposit)}`));
    if (i.has.length) body.append(el('p', 'zh-line', `Хозяин пишет: ${i.has.join(', ')}`));
    if (i.ask.length) body.append(el('p', 'zh-line zh-line--ask', `В объявлении не сказано: ${i.ask.map((a) => a.ru).join(', ')}`));
    if (i.below) body.append(el('p', 'zh-warn', `Дешевле похожих на ${i.below} %. Не платите залог, пока не увидите жильё по видео.`));
    const row = el('div', 'zh-actions');
    const link = el('a', 'zh-btn', `Открыть на ${SITE[i.src]}`);
    link.href = safe(i.url); link.target = '_blank'; link.rel = 'noopener noreferrer';
    const copy = el('button', 'zh-btn zh-btn--ghost', 'Скопировать вопрос хозяину');
    copy.type = 'button';
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(message(i)); copy.textContent = 'Скопировано'; }
      catch (e) { window.prompt('Скопируйте текст', message(i)); }
      setTimeout(() => { copy.textContent = 'Скопировать вопрос хозяину'; }, 2500);
    });
    row.append(link, copy);
    body.append(row);
    box.append(body);
    return box;
  };

  const picked = () => {
    const kind = $('zh-kind').value, rooms = Number($('zh-rooms').value), max = Number($('zh-max').value), ward = Number($('zh-ward').value);
    const out = data.items.filter((i) => (!kind || i.kind === kind) && (!rooms || (rooms === 3 ? i.rooms >= 3 : i.rooms === rooms))
      && (!max || i.price <= max * 1e6) && (!ward || i.ward === ward));
    return $('zh-sort').value === 'price' ? out.sort((a, b) => a.price - b.price) : out.sort((a, b) => b.date.localeCompare(a.date));
  };
  const draw = () => {
    const items = picked();
    $('zh-count').textContent = items.length ? `${items.length} ${plural(items.length, 'вариант', 'варианта', 'вариантов')}` : 'Под такой фильтр ничего нет. Уберите одно из условий.';
    list.replaceChildren(...items.slice(0, shown).map(card));
    $('zh-more').hidden = items.length <= shown;
  };

  const enter = (fresh) => {
    data = fresh;
    const wards = [...new Map(data.items.filter((i) => i.ward).map((i) => [i.ward, i.wardRu]))].sort((a, b) => a[0] - b[0]);
    $('zh-ward').append(...wards.map(([n, name]) => new Option(`${n}: ${name}`, n)));
    $('zh-updated').textContent = `Обновлено ${when(data.updated)}. Источники: ${data.sources.join(', ')}.`;
    gate.hidden = true; room.hidden = false;
    draw();
  };

  const tryCode = async (code, silent) => {
    const btn = form.querySelector('button');
    error.textContent = '';
    if (code.length < 12) { error.textContent = 'В коде 12 букв и цифр. Проверьте, что вставили его целиком.'; return; }
    btn.disabled = true; btn.textContent = 'Открываю…';
    try {
      const fresh = await unlock(code);
      if (fresh) { store.set(code); enter(fresh); if (window.svoyGoal) window.svoyGoal('list_open', {}); return; }
      if (silent) store.set('');
      error.textContent = silent ? 'Срок доступа по этому коду закончился. Напишите мне, если это ошибка.' : 'Код не подошёл. Проверьте буквы или напишите мне.';
    } catch (e) {
      error.textContent = 'Список не загрузился. Проверьте интернет и попробуйте ещё раз.';
    } finally { btn.disabled = false; btn.textContent = 'Открыть список'; }
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); tryCode(clean(input.value)); });
  ['zh-kind', 'zh-rooms', 'zh-max', 'zh-ward', 'zh-sort'].forEach((id) => $(id).addEventListener('change', () => { shown = STEP; draw(); }));
  $('zh-more').addEventListener('click', () => { shown += STEP; draw(); });
  $('zh-exit').addEventListener('click', () => { store.set(''); location.reload(); });

  fetch('zhilyo-info.json').then((r) => r.json()).then((info) => {
    $('zh-teaser').textContent = `Сейчас в списке ${info.count} ${plural(info.count, 'вариант', 'варианта', 'вариантов')}, от ${mln(info.from)} в месяц. Обновлено ${when(info.updated)}.`;
  }).catch(() => {});

  // Код из ссылки убран из адреса ещё в <head>, до счётчика посещений
  const fromLink = clean(window.zhKod || ''), saved = store.get();
  if (fromLink) { input.value = fromLink; tryCode(fromLink); } else if (saved) tryCode(saved, true);
})();
