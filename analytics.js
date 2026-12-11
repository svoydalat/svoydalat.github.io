/* =========================================================
   Свой в Далате — счётчик посещений и ссылка на канал.
   Подключён на всех страницах. Пока поля пустые, ничего не загружается и не показывается.

   metrikaId — номер счётчика Яндекс Метрики (только цифры, в кавычках): metrika.yandex.ru → «Добавить счётчик».
   tgChannel — адрес Telegram-канала без @, например 'svoydalat'. Пусто — ссылки на канал скрыты.

   Цели для Метрики (создать в «Настройки → Цели → JavaScript-событие», идентификатор — как ниже):
     tg_place   — «Спросить в Telegram» в карточке места
     tg_route   — «Хочу этот маршрут» / «Отправить маршрут в Telegram»
     tg_favs    — «Отправить мой список» из избранного
     tg_lead    — форма заявки: открыт Telegram с готовой заявкой
     wa_lead    — форма заявки: открыт WhatsApp с готовой заявкой
     tg_other   — любая другая кнопка Telegram (шапка, подвал, подбор жилья)
     gmaps      — «Открыть в Google Maps» в карточке места
     channel    — переход в Telegram-канал
   После правки: поднимите VERSION в sw.js и закоммитьте.
   ========================================================= */
(() => {
  const CONFIG = {
    metrikaId: '114716215',
    tgChannel: 'svoidalat'
  };

  const id = /^\d+$/.test(CONFIG.metrikaId) ? Number(CONFIG.metrikaId) : 0;

  // Отправка цели. Без счётчика — тихо ничего не делаем
  const goal = (name, params) => {
    if (!id || typeof window.ym !== 'function') return;
    try { window.ym(id, 'reachGoal', name, params || {}); } catch (e) { /* счётчик заблокирован — не страшно */ }
  };
  window.svoyGoal = goal;

  if (id) {
    // Официальный код Метрики, без Вебвизора: записи экрана не ведутся
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(s);
    window.ym(id, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
  }

  // Какая кнопка нажата. Слушаем в фазе захвата: Telegram Mini App перехватывает клики по ссылкам позже
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const page = location.pathname.split('/').pop() || 'index.html';
    if (a.id === 'place-gmaps') return goal('gmaps', { page });
    if (a.closest('[data-channel]')) return goal('channel', { page });
    if (!/^https:\/\/t\.me\//.test(a.href)) return;
    if (a.id === 'place-tg') return goal('tg_place', { page });
    if (a.id === 'route-tg') return goal('tg_route', { page });
    if (a.id === 'fav-send') return goal('tg_favs', { page });
    goal('tg_other', { page, from: a.dataset.tg || '' });
  }, true);

  // Ссылки на канал: на странице стоят скрытыми (data-channel), показываем, когда адрес задан
  const showChannel = () => {
    const name = CONFIG.tgChannel.replace(/^@/, '').trim();
    if (!/^[A-Za-z0-9_]{5,32}$/.test(name)) return;
    document.querySelectorAll('[data-channel]').forEach((el) => {
      const link = el.matches('a') ? el : el.querySelector('a');
      if (link) link.href = `https://t.me/${name}`;
      const label = el.querySelector('[data-channel-name]');
      if (label) label.textContent = `@${name}`;
      el.hidden = false;
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showChannel);
  else showChannel();

  // Уведомление о cookie Метрики: один раз на устройстве, сайт не блокирует. Подробности — privacy.html, раздел 11
  const COOKIE_KEY = 'svoy-cookie-ok';
  const showCookieNote = () => {
    let seen = null;
    try { seen = localStorage.getItem(COOKIE_KEY); } catch (e) { /* хранилище закрыто — покажем, но не запомним */ }
    if (seen || !id) return;

    const vi = document.documentElement.lang === 'vi';
    const style = document.createElement('style');
    style.textContent = `
      .cookie-note { position: fixed; left: 1rem; bottom: calc(1rem + env(safe-area-inset-bottom)); z-index: 2100;
        display: flex; align-items: center; gap: 0.75rem; max-width: 25rem; padding: 0.6rem 0.6rem 0.6rem 1rem;
        border-radius: 1rem; background: #16251F; color: #F5F2EB; font: 14px/1.4 Onest, system-ui, -apple-system, 'Segoe UI', sans-serif;
        box-shadow: 0 14px 34px -14px rgb(0 0 0 / 0.55); }
      .cookie-note p { margin: 0; }
      .cookie-note a { color: #F0B62A; text-decoration: underline; text-underline-offset: 2px; }
      .cookie-note button { flex: none; min-height: 44px; padding: 0 1.1rem; border: 0; border-radius: 9999px;
        background: #F0B62A; color: #16251F; font: inherit; font-weight: 600; cursor: pointer; }
      .cookie-note button:focus-visible, .cookie-note a:focus-visible { outline: 2px solid #F5F2EB; outline-offset: 2px; }
      @media (max-width: 639.98px) { .cookie-note { left: 0.75rem; right: 0.75rem; max-width: none; } }`;
    document.head.appendChild(style);

    const box = document.createElement('div');
    box.className = 'cookie-note';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', vi ? 'Thông báo cookie' : 'Уведомление о cookie');
    box.innerHTML = vi
      ? '<p>Trang web dùng cookie của Yandex Metrica để đếm lượt truy cập. <a href="/privacy.html#p11">Chi tiết</a></p><button type="button">Đã hiểu</button>'
      : '<p>Сайт использует cookie Яндекс Метрики, чтобы считать посещения. <a href="/privacy.html#p11">Подробнее</a></p><button type="button">Понятно</button>';
    document.body.appendChild(box);

    // На телефоне плашка стоит над нижним меню, если оно есть
    const place = () => {
      const bar = document.querySelector('.tabbar');
      const rect = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect() : null;
      box.style.bottom = rect && rect.height ? `${Math.round(window.innerHeight - rect.top + 10)}px` : '';
    };
    place();
    window.addEventListener('resize', place);

    box.querySelector('button').addEventListener('click', () => {
      try { localStorage.setItem(COOKIE_KEY, '1'); } catch (e) { /* не запомним — покажем в следующий раз */ }
      window.removeEventListener('resize', place);
      box.remove();
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showCookieNote);
  else showCookieNote();
})();
