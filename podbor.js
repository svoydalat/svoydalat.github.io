/* =========================================================
   Свой в Далате — страница «Подбор жилья»
   Анкета собирает готовое сообщение и открывает Telegram. Ничего не сохраняется: ни на сайте, ни в браузере.
   ========================================================= */
(() => {
  'use strict';

  const TELEGRAM_USER = 'razumovdimka';
  const form = document.getElementById('podbor-form');
  if (!form) return;

  /* ---------- Telegram на телефоне — сразу в приложении (как на остальных страницах сайта) ---------- */
  const ua = navigator.userAgent;
  const isAndroid = /Android/i.test(ua);
  const isMobile = isAndroid || /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const telegramHref = (httpsUrl) => {
    if (!isMobile) return httpsUrl;
    const url = new URL(httpsUrl);
    const domain = url.pathname.split('/')[1];
    const text = url.searchParams.get('text');
    const query = `domain=${domain}${text ? `&text=${encodeURIComponent(text)}` : ''}`;
    return isAndroid
      ? `intent://resolve?${query}#Intent;scheme=tg;S.browser_fallback_url=${encodeURIComponent(httpsUrl)};end`
      : `tg://resolve?${query}`;
  };

  const preview = document.getElementById('podbor-preview');
  const status = document.getElementById('podbor-status');
  const dateInput = form.elements.arrival;

  // Нельзя выбрать дату в прошлом (по местному времени)
  const today = new Date();
  dateInput.min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const field = (name) => String(form.elements[name].value || '').replace(/\s+/g, ' ').trim();
  const ruDate = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('.') : '');

  const buildMessage = () => {
    const lines = [
      ['Бюджет в месяц', field('budget')],
      ['Заезд', ruDate(field('arrival'))],
      ['Срок', field('term')],
      ['Сколько человек', field('guests')],
      ['Спален', field('rooms')],
      ['Район', field('area')],
      ['Питомцы', field('pets')],
      ['Пожелания', String(form.elements.wishes.value || '').trim().slice(0, 600).replace(/[\uD800-\uDBFF]$/, '')]
    ].filter(([, value]) => value);
    return ['Здравствуйте! Хочу подобрать жильё в Далате.', '', ...lines.map(([label, value]) => `${label}: ${value}`)].join('\n');
  };

  const refresh = () => {
    preview.textContent = buildMessage();
    status.textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach((el) => markInvalid(el, false));
  };
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  refresh();

  /* ---------- Проверка полей (форма novalidate — сообщения свои, связаны через aria-describedby) ---------- */
  const markInvalid = (el, on) => {
    if (on) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'podbor-status'); }
    else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); el.setCustomValidity(''); }
  };
  const validate = () => {
    const budget = form.elements.budget;
    const guests = form.elements.guests;
    const arrival = field('arrival');
    let message = '';
    let bad = null;
    if (!budget.value) { message = 'Выберите бюджет в месяц.'; bad = budget; }
    else if (!arrival) { message = 'Укажите дату заезда.'; bad = dateInput; }
    else if (!ruDate(arrival) || arrival < dateInput.min) { message = 'Дата заезда не может быть в прошлом.'; bad = dateInput; }
    else if (guests.value !== '' && !(Number.isInteger(Number(guests.value)) && Number(guests.value) >= 1 && Number(guests.value) <= 20)) {
      message = 'Сколько человек: число от 1 до 20.'; bad = guests;
    }
    [budget, dateInput, guests].forEach((el) => markInvalid(el, el === bad));
    if (!bad) return true;
    status.textContent = message;
    bad.focus();
    // Всплывающая подсказка у самого поля: на телефоне строка статуса внизу формы может быть за экраном
    bad.setCustomValidity(message);
    bad.reportValidity();
    return false;
  };

  const consent = document.getElementById('podbor-consent');
  const CONSENT_HINT = 'Отметьте согласие на обработку данных — без него анкета не уходит.';
  const hasConsent = () => {
    if (consent.checked) { markInvalid(consent, false); return true; }
    markInvalid(consent, true);
    status.textContent = CONSENT_HINT;
    consent.focus();
    return false;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validate() || !hasConsent()) return;
    const httpsUrl = `https://t.me/${TELEGRAM_USER}?text=${encodeURIComponent(buildMessage())}`;
    if (isMobile) window.location.href = telegramHref(httpsUrl);
    else window.open(httpsUrl, '_blank', 'noopener,noreferrer');
    status.textContent = 'Открываю Telegram. Если не открылся, нажмите «Скопировать текст» и отправьте мне вручную.';
  });

  document.getElementById('podbor-copy').addEventListener('click', async () => {
    if (!hasConsent()) return;
    try {
      await navigator.clipboard.writeText(buildMessage());
      status.textContent = 'Текст скопирован. Вставьте его в Telegram или WhatsApp.';
    } catch {
      preview.closest('details').open = true;
      status.textContent = 'Не удалось скопировать автоматически: выделите текст ниже и скопируйте.';
    }
  });
})();
