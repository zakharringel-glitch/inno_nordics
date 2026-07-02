# inno_nordics — Norwegian Translation Checker

Автоматическая проверка норвежских переводов на сайте **innowise-nordics.com**.

---

## Установка

**Требования:** Python 3.10+, Node.js 18+

```bash
# 1. Клонировать репозиторий
git clone git@github.com:zakharringel-glitch/inno_nordics.git
cd inno_nordics

# 2. Создать виртуальное окружение и установить Python-зависимости
python3 -m venv .venv
source .venv/bin/activate
pip install aiohttp beautifulsoup4 langdetect

# 3. Установить Node-зависимости (нужны только для генерации docx)
npm install
```

Перед запуском скриптов укажите путь к файлу со списком URL в переменной `LINKS_FILE` внутри каждого скрипта (по умолчанию `~/Downloads/links_nordic_site_full_domain.txt`).

---

## Скрипты

### 1. `check_norwegian_translations.py` — базовая проверка

Быстрая проверка: обходит все URL, определяет доступность страницы и оценивает, насколько текст похож на норвежский по частоте характерных слов.

**Что проверяет:**
- HTTP-статус каждой страницы (200 / 404)
- Атрибут `lang` HTML-тега
- Долю норвежских слов в тексте страницы
- Наличие типичных английских фраз

**Результат:** `translation_report.csv` и `translation_report.txt`

```bash
source .venv/bin/activate
python check_norwegian_translations.py
```

---

### 2. `check_detailed.py` — детальная проверка по зонам

Углублённая проверка: для каждой страницы извлекает текст по отдельным зонам и определяет язык каждого блока с помощью библиотеки `langdetect`. В отчёт попадает конкретный непереведённый фрагмент и зона, в которой он найден.

**Что проверяет:**
- `h1`, `h2`, `h3`, `h4` — заголовки
- `paragraph` — основные текстовые блоки
- `meta_title`, `meta_description` — SEO-теги
- `img_alt` — alt-тексты изображений
- `link_text` — текст гиперссылок
- `button_cta` — кнопки и CTA

**Результат:** `detailed_report.csv` и `detailed_report.txt`

```bash
source .venv/bin/activate
python check_detailed.py
```

---

### 3. `make_doc.js` — генерация документации в формате .docx

Создаёт документ `documentation_detailed_report.docx` с описанием структуры `detailed_report.csv`, статистикой, приоритетами исправлений и инструкцией по работе в Google Sheets.

```bash
node make_doc.js
```

---

## Структура отчётов

| Файл | Скрипт | Описание |
|---|---|---|
| `translation_report.csv` | check_norwegian_translations.py | Одна строка на страницу, общий статус |
| `translation_report.txt` | check_norwegian_translations.py | Текстовый список проблемных страниц |
| `detailed_report.csv` | check_detailed.py | Одна строка на непереведённый блок |
| `detailed_report.txt` | check_detailed.py | Текстовый отчёт по каждой странице |
| `documentation_detailed_report.docx` | make_doc.js | Документация по detailed_report.csv |
