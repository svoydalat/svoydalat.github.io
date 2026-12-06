# SPLIT_PLAN — сайт под трафик из соцсетей (06.12.2026)

Прошлый план (аудит багов, выполнен) перенесён в `C:\AI_Projects\_Заметки\SPLIT_PLAN-аудит-багов-2026-12-01.md`.

## Цель
Подготовить сайт к ссылкам из Threads, Instagram, Telegram и Zalo: рабочие превью, своя картинка превью для hop-tac и карты, короткий адрес с QR-кодом для вьетнамских партнёров и таблица ссылок с метками. **Всё только локально: не коммитить без «да», не пушить и не публиковать — публикует пользователь сам.**

## Контекст
- Статический сайт на GitHub Pages: `https://svoydalat.github.io/`. Последний коммит `de3c4e6`, `sw.js:6` = `svoy-dalat-v79`.
- Все страницы с `<meta name="robots" content="noindex…">` — сайт скрыт из поиска, так и остаётся.
- `robots.txt` сейчас `Disallow: /` для всех. Роботы превью Meta (Threads/Instagram) и X его соблюдают, поэтому превью там может быть пустым. Telegram robots.txt не смотрит.
- Все страницы используют одну картинку превью `img/og-image.jpg` (1200×630, акварель озера, без текста).
- Ссылки на карту: `map.html#place=<id>` (id из `places.js`), `#route=<id>` (`routes.js`), `#district=<id>`. Mini App: `t.me/<бот>?startapp=place-<id>` (`tg-map/tg-app.js:55`), юзернейм бота пока не выдан.
- Метрика `114716215` (`analytics.js:21`) сама читает `utm_*` — менять код для меток не нужно.
- Контакты: Zalo `https://zalo.me/0339773756`, Telegram `https://t.me/razumovdimka`, канал `@svoidalat`.
- Инструменты есть: Python 3.12 с Pillow и `qrcode`. Шрифты для картинок: `fonts/onest-vietnamese.woff2`, `fonts/onest-cyrillic.woff2` (Pillow woff2 не читает — сначала конвертировать через `fontTools` в ttf во временную папку или взять системный `C:\Windows\Fonts\segoeui.ttf`/`segoeuib.ttf`, где есть вьетнамский).
- Скрипты генерации картинок класть в `tools/` внутри проекта или в scratchpad; не в корень `C:\AI_Projects`.
- Превью локально: `.claude/launch.json` → `site` (python http.server 8765).
- `img/live/` — неотслеживаемые черновики видео/аватаров, не трогать и не коммитить.

## Что читать
- `robots.txt` (2 строки)
- `hop-tac.html:1-18` — head и теги превью; `hop-tac.html:144-149` — фото и подпись первого экрана (для стиля картинки)
- `map.html:29-42` — теги превью карты
- `tg-map/index.html:1-10` — head Mini App (тегов превью нет)
- `sw.js:1-20` — VERSION и список файлов кэша
- `img/dmitry.webp` (640×800) — фото для превью hop-tac

## Шаги
- [x] **1. robots.txt — открыть роботам превью.** Файл: `robots.txt`. Сначала блоки `User-agent: facebookexternalhit`, `Facebot`, `meta-externalagent`, `Twitterbot`, `TelegramBot`, `Zalo`/`ZaloPC`/`zalo-bot` (с `Allow: /`), в конце `User-agent: *` + `Disallow: /`. Проверка: глазами + `curl -s https://… ` не нужен (не опубликовано); убедиться, что формат валидный (пустая строка между группами). Модель: haiku.
- [x] **2. Картинка превью hop-tac.** Создать `img/og-hop-tac.jpg` 1200×630 (Pillow): слева фото `img/dmitry.webp` (кроп), справа на светлом фоне в цветах страницы (`#1E3B30`, зелёный «miễn phí») текст: «Khách thuê người Nga dài hạn ở Đà Lạt», крупно «Miễn phí cho chủ nhà», внизу «Nhắn Zalo 0339 773 756». Обычный JPEG (не progressive), < 200 КБ. Затем `hop-tac.html:11-16`: `og:image` → новая картинка, добавить `og:site_name` (Svoy v Dalate), `og:image:width/height`, `og:image:alt` по-вьетнамски, `twitter:card=summary_large_image`. Проверка: открыть картинку (Read), проверить диакритику вьетнамского; `grep og: hop-tac.html`. Модель: sonnet.
- [x] **3. Картинка превью карты + теги tg-map.** Создать `img/og-map.jpg` 1200×630: фон — `img/og-image.jpg`, плашка с текстом «Карта Далата» / «33 места, маршруты на день и районы для жизни» и несколько значков-меток. В `map.html:37,40` заменить картинку и alt. В `tg-map/index.html` после `<title>` добавить description, `og:type/site_name/locale/url(https://svoydalat.github.io/tg-map/)/title/description/image(og-map.jpg)/width/height` и `twitter:card`. Проверка: Read картинки, grep тегов. Модель: sonnet.
- [x] **4. Короткий адрес /vn/ + QR.** Создать `vn/index.html`: `lang="vi"`, noindex, теги превью как у hop-tac (картинка `og-hop-tac.jpg`, url `https://svoydalat.github.io/vn/`), `<meta http-equiv="refresh" content="0; url=../hop-tac.html?utm_source=vn_link">` + `location.replace` с сохранением `location.search` (чтобы `/vn/?utm_source=qr` дошёл до hop-tac) + видимая ссылка-запасной вариант. Сгенерировать `img/qr-vn.png` на `https://svoydalat.github.io/vn/?utm_source=qr` (тёмно-зелёный `#1E3B30`, поле 4 модуля, ≥ 800 px). Проверить, нужен ли `vn/index.html` в `sw.js:15` (нет — страница-переход, кэш не нужен; VERSION поднять до v80 только если менялись файлы из списка кэша: `map.html` — да, значит v80). Проверка: preview_start `site`, открыть `/vn/?utm_source=qr` → оказались на `hop-tac.html?utm_source=qr`; QR прочитать через `python -c` (если есть `pyzbar`/`cv2`) или Read картинки. Модель: sonnet.
- [x] **5. Таблица ссылок с метками.** Создать `ССЫЛКИ_ДЛЯ_СОЦСЕТЕЙ.md` в корне сайта (не публикуется как страница, но лучше положить в `docs/` или добавить в `.gitignore` — решить: положить в `C:\AI_Projects\Свой в Далате\ССЫЛКИ_ДЛЯ_СОЦСЕТЕЙ.md`, вне папки сайта). Содержимое: по каналам (Threads RU, Instagram bio/stories, Telegram-чаты, Zalo, QR на встрече, вьетнамский Threads — без ссылки на hop-tac) готовые URL с `utm_source`/`utm_medium`/`utm_campaign`, 5–7 примеров `map.html#place=…`/`#route=…` с реальными id из `places.js`/`routes.js` (метки ставить ДО `#`), текст первого сообщения в Zalo по-вьетнамски. Проверка: каждый id существует (`grep "id: 'xxx'" places.js routes.js`). Модель: haiku.
- [x] **6. Итоговая проверка без публикации.** preview_start `site`: hop-tac, map, tg-map, /vn/ открываются без ошибок консоли; `git status` — список изменений; предложить коммит (только после «да»), push не делать. Модель: haiku.

## Не трогать
- Не делать `git push`, не публиковать артефакты, ничего не отправлять в соцсети — пользователь публикует сам.
- Не коммитить без явного «да».
- Не убирать `noindex` со страниц.
- `img/live/`, `crm/`, `admin.*`, `.env`/ключи.
- Не менять `analytics.js` (data-channel на hop-tac уже убран намеренно, `d66df82`).

## Статус
Все шаги выполнены локально (06.12.2026). Осталось: коммит (только после «да») и публикация пользователем; после неё проверить превью в Threads/Zalo/Telegram. sw.js поднят до v80.
