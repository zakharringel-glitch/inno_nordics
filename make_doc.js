const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, BorderStyle, WidthType, ShadingType,
  LevelFormat, Header, Footer, PageNumber, TableOfContents
} = require("docx");
const fs = require("fs");

const BLUE   = "1F4E79";
const LBLUE  = "D6E4F0";
const MBLUE  = "2E75B6";
const GREY   = "F2F2F2";
const WHITE  = "FFFFFF";
const BLACK  = "000000";

const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
const borders = { top: border, bottom: border, left: border, right: border };

// --- helpers -----------------------------------------------------------------
function hdrCell(text, w) {
  return new TableCell({
    borders,
    width: { size: w, type: WidthType.DXA },
    shading: { fill: BLUE, type: ShadingType.CLEAR },
    margins: { top: 100, bottom: 100, left: 140, right: 140 },
    children: [new Paragraph({
      children: [new TextRun({ text, bold: true, color: WHITE, size: 20, font: "Arial" })]
    })]
  });
}

function dataCell(text, w, shade) {
  return new TableCell({
    borders,
    width: { size: w, type: WidthType.DXA },
    shading: { fill: shade || WHITE, type: ShadingType.CLEAR },
    margins: { top: 80, bottom: 80, left: 140, right: 140 },
    children: [new Paragraph({
      children: [new TextRun({ text, size: 20, font: "Arial" })]
    })]
  });
}

function boldDataCell(text, w, shade) {
  return new TableCell({
    borders,
    width: { size: w, type: WidthType.DXA },
    shading: { fill: shade || WHITE, type: ShadingType.CLEAR },
    margins: { top: 80, bottom: 80, left: 140, right: 140 },
    children: [new Paragraph({
      children: [new TextRun({ text, bold: true, size: 20, font: "Arial" })]
    })]
  });
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 160 },
    children: [new TextRun({ text, bold: true, size: 36, color: BLUE, font: "Arial" })]
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    children: [new TextRun({ text, bold: true, size: 28, color: MBLUE, font: "Arial" })]
  });
}

function para(text) {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, size: 22, font: "Arial" })]
  });
}

function bullet(text, level = 0) {
  return new Paragraph({
    numbering: { reference: "bullets", level },
    spacing: { after: 80 },
    children: [new TextRun({ text, size: 22, font: "Arial" })]
  });
}

function numbered(text, level = 0) {
  return new Paragraph({
    numbering: { reference: "numbers", level },
    spacing: { after: 80 },
    children: [new TextRun({ text, size: 22, font: "Arial" })]
  });
}

function spacer() {
  return new Paragraph({ spacing: { after: 160 }, children: [] });
}

function labeledBullet(label, rest) {
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    spacing: { after: 80 },
    children: [
      new TextRun({ text: label, bold: true, size: 22, font: "Arial" }),
      new TextRun({ text: rest, size: 22, font: "Arial" })
    ]
  });
}

// --- document ----------------------------------------------------------------
const doc = new Document({
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      {
        id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 36, bold: true, color: BLUE, font: "Arial" },
        paragraph: { spacing: { before: 320, after: 160 }, outlineLevel: 0 }
      },
      {
        id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 28, bold: true, color: MBLUE, font: "Arial" },
        paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 1 }
      },
    ]
  },
  numbering: {
    config: [
      {
        reference: "bullets",
        levels: [{
          level: 0, format: LevelFormat.BULLET, text: "\u2022", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } }
        }]
      },
      {
        reference: "numbers",
        levels: [{
          level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } }
        }]
      },
    ]
  },
  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
      }
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: MBLUE, space: 1 } },
          children: [
            new TextRun({ text: "Документация: detailed_report.csv", size: 18, color: "666666", font: "Arial" }),
            new TextRun({ text: "    |    Проверка норвежских переводов innowise-nordics.com", size: 18, color: "999999", font: "Arial" }),
          ]
        })]
      })
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          border: { top: { style: BorderStyle.SINGLE, size: 6, color: MBLUE, space: 1 } },
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: "Страница ", size: 18, color: "666666", font: "Arial" }),
            new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "666666", font: "Arial" }),
            new TextRun({ text: " из ", size: 18, color: "666666", font: "Arial" }),
            new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: "666666", font: "Arial" }),
          ]
        })]
      })
    },
    children: [

      // ── TITLE ──────────────────────────────────────────────────────────────
      new Paragraph({
        spacing: { before: 480, after: 120 },
        children: [new TextRun({ text: "Документация", bold: true, size: 56, color: BLUE, font: "Arial" })]
      }),
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: "detailed_report.csv", bold: true, size: 40, color: MBLUE, font: "Arial" })]
      }),
      new Paragraph({
        spacing: { after: 400 },
        children: [new TextRun({ text: "Проверка норвежских переводов  \u2014  innowise-nordics.com", size: 26, color: "444444", font: "Arial" })]
      }),

      // Meta info box
      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [2000, 7026],
        rows: [
          new TableRow({ children: [
            boldDataCell("Дата проверки", 2000, LBLUE),
            dataCell("27 апреля 2026 г.", 7026, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("Проверено URL", 2000, LBLUE),
            dataCell("1 004", 7026, WHITE),
          ]}),
          new TableRow({ children: [
            boldDataCell("Инструмент", 2000, LBLUE),
            dataCell("Python (aiohttp + BeautifulSoup + langdetect)", 7026, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("Формат отчёта", 2000, LBLUE),
            dataCell("CSV, UTF-8, разделитель — запятая", 7026, WHITE),
          ]}),
        ]
      }),

      spacer(),

      // ── TOC ────────────────────────────────────────────────────────────────
      new TableOfContents("Содержание", { hyperlink: true, headingStyleRange: "1-2" }),

      new Paragraph({ pageBreakBefore: true, children: [] }),

      // ── 1. О ДОКУМЕНТЕ ─────────────────────────────────────────────────────
      h1("1. О документе"),
      para("Файл detailed_report.csv является результатом автоматической проверки норвежских переводов на сайте innowise-nordics.com. Скрипт обошёл все 1 004 страницы, имитируя браузер с норвежскими языковыми настройками, извлёк текстовые блоки из ключевых зон каждой страницы и определил язык каждого блока с помощью библиотеки langdetect."),
      para("Каждая строка в CSV соответствует одному непереведённому текстовому блоку. Если на странице найдено 15 непереведённых блоков — она будет представлена 15 строками. Страницы без проблем в файл не попадают."),
      spacer(),

      // ── 2. СТРУКТУРА КОЛОНОК ───────────────────────────────────────────────
      h1("2. Структура колонок"),
      para("Файл содержит 6 колонок:"),
      spacer(),

      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [1800, 1600, 5626],
        rows: [
          new TableRow({ children: [
            hdrCell("Колонка", 1800),
            hdrCell("Значения", 1600),
            hdrCell("Описание", 5626),
          ]}),
          new TableRow({ children: [
            boldDataCell("Page status", 1800, GREY),
            dataCell("HAS_ISSUES\nMISSING", 1600, GREY),
            dataCell("Статус страницы. HAS_ISSUES — найдены непереведённые блоки. MISSING — страница вернула 404 (не существует).", 5626, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("HTTP", 1800, WHITE),
            dataCell("200, 404", 1600, WHITE),
            dataCell("HTTP-код ответа сервера. 200 — страница доступна. 404 — страница не найдена.", 5626, WHITE),
          ]}),
          new TableRow({ children: [
            boldDataCell("Zone", 1800, GREY),
            dataCell("paragraph, h1, h2 ...", 1600, GREY),
            dataCell("Зона страницы, в которой обнаружен непереведённый текст. Подробнее — в разделе 3.", 5626, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("Detected lang", 1800, WHITE),
            dataCell("en, ru, de, fr ...", 1600, WHITE),
            dataCell("Язык блока, определённый автоматически. en — английский, ru — русский, de — немецкий, fr — французский, nl — нидерландский и т.д.", 5626, WHITE),
          ]}),
          new TableRow({ children: [
            boldDataCell("Untranslated text", 1800, GREY),
            dataCell("текст", 1600, GREY),
            dataCell("Сам непереведённый фрагмент текста (до 200 символов). Именно это нужно перевести на норвежский.", 5626, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("URL", 1800, WHITE),
            dataCell("https://...", 1600, WHITE),
            dataCell("Полный адрес проверенной страницы сайта.", 5626, WHITE),
          ]}),
        ]
      }),

      spacer(),

      // ── 3. ЗОНЫ ────────────────────────────────────────────────────────────
      h1("3. Зоны (Zone) и их значение"),
      para("Скрипт проверяет текст раздельно по каждой зоне страницы, что позволяет точно определить, что именно не переведено."),
      spacer(),

      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [1800, 900, 6326],
        rows: [
          new TableRow({ children: [
            hdrCell("Зона", 1800),
            hdrCell("Блоков", 900),
            hdrCell("Что это", 6326),
          ]}),
          new TableRow({ children: [
            boldDataCell("paragraph", 1800, GREY),
            dataCell("4 824", 900, GREY),
            dataCell("Основные текстовые блоки страницы — абзацы, описания услуг, статьи, отзывы клиентов.", 6326, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("img_alt", 1800, WHITE),
            dataCell("2 011", 900, WHITE),
            dataCell("Атрибут alt у изображений. Важен для SEO и доступности (accessibility).", 6326, WHITE),
          ]}),
          new TableRow({ children: [
            boldDataCell("meta_description", 1800, GREY),
            dataCell("276", 900, GREY),
            dataCell("Мета-описание страницы и Open Graph description. Отображается в результатах поиска Google.", 6326, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("link_text", 1800, WHITE),
            dataCell("180", 900, WHITE),
            dataCell("Текст гиперссылок на странице.", 6326, WHITE),
          ]}),
          new TableRow({ children: [
            boldDataCell("h2", 1800, GREY),
            dataCell("73", 900, GREY),
            dataCell("Заголовки второго уровня — подзаголовки разделов страницы.", 6326, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("meta_title", 1800, WHITE),
            dataCell("68", 900, WHITE),
            dataCell("Заголовок вкладки браузера (тег <title>). Критически важен для SEO.", 6326, WHITE),
          ]}),
          new TableRow({ children: [
            boldDataCell("h3", 1800, GREY),
            dataCell("43", 900, GREY),
            dataCell("Заголовки третьего уровня.", 6326, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("h1", 1800, WHITE),
            dataCell("22", 900, WHITE),
            dataCell("Главный заголовок страницы — первое, что читает пользователь.", 6326, WHITE),
          ]}),
          new TableRow({ children: [
            boldDataCell("h4", 1800, GREY),
            dataCell("13", 900, GREY),
            dataCell("Заголовки четвёртого уровня.", 6326, GREY),
          ]}),
          new TableRow({ children: [
            boldDataCell("button_cta", 1800, WHITE),
            dataCell("4", 900, WHITE),
            dataCell("Кнопки и CTA-элементы (Call To Action). Влияют на конверсию.", 6326, WHITE),
          ]}),
        ]
      }),

      spacer(),

      // ── 4. СТАТИСТИКА ──────────────────────────────────────────────────────
      h1("4. Общая статистика"),

      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [5026, 4000],
        rows: [
          new TableRow({ children: [
            hdrCell("Показатель", 5026),
            hdrCell("Значение", 4000),
          ]}),
          new TableRow({ children: [
            dataCell("Всего проверено URL", 5026, GREY),
            boldDataCell("1 004", 4000, GREY),
          ]}),
          new TableRow({ children: [
            dataCell("Страниц с проблемами (HAS_ISSUES)", 5026, WHITE),
            boldDataCell("961", 4000, WHITE),
          ]}),
          new TableRow({ children: [
            dataCell("Страниц недоступных (MISSING / 404)", 5026, GREY),
            boldDataCell("43", 4000, GREY),
          ]}),
          new TableRow({ children: [
            dataCell("Всего непереведённых блоков", 5026, WHITE),
            boldDataCell("7 514", 4000, WHITE),
          ]}),
          new TableRow({ children: [
            dataCell("Из них на английском языке (en)", 5026, GREY),
            boldDataCell("7 225 (96%)", 4000, GREY),
          ]}),
          new TableRow({ children: [
            dataCell("Румынский (ro)", 5026, WHITE),
            boldDataCell("76", 4000, WHITE),
          ]}),
          new TableRow({ children: [
            dataCell("Русский (ru)", 5026, GREY),
            boldDataCell("70", 4000, GREY),
          ]}),
          new TableRow({ children: [
            dataCell("Французский (fr)", 5026, WHITE),
            boldDataCell("45", 4000, WHITE),
          ]}),
          new TableRow({ children: [
            dataCell("Немецкий (de)", 5026, GREY),
            boldDataCell("25", 4000, GREY),
          ]}),
          new TableRow({ children: [
            dataCell("Нидерландский (nl)", 5026, WHITE),
            boldDataCell("23", 4000, WHITE),
          ]}),
          new TableRow({ children: [
            dataCell("Финский (fi)", 5026, GREY),
            boldDataCell("27", 4000, GREY),
          ]}),
          new TableRow({ children: [
            dataCell("Итальянский (it)", 5026, WHITE),
            boldDataCell("10", 4000, WHITE),
          ]}),
        ]
      }),

      spacer(),

      // ── 5. ТОП-10 ──────────────────────────────────────────────────────────
      h1("5. Топ-10 страниц с наибольшим количеством проблем"),
      spacer(),

      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [600, 6426, 2000],
        rows: [
          new TableRow({ children: [
            hdrCell("#", 600),
            hdrCell("Страница", 6426),
            hdrCell("Блоков", 2000),
          ]}),
          ...[
            ["1", "/services/cybersecurity/", "129"],
            ["2", "/services/machine-learning/", "103"],
            ["3", "/blog/sap-ecc-to-s4hana-migration/", "89"],
            ["4", "/services/web-development/consulting/", "84"],
            ["5", "/data-ai-hub/", "82"],
            ["6", "/services/digital-transformation/consulting/", "73"],
            ["7", "/services/mobile-application-development/", "72"],
            ["8", "/ru/financial-software-development/", "71"],
            ["9", "/services/remote-managed-it/", "70"],
            ["10", "/technologies/microsoft-power-platform/", "68"],
          ].map(([n, url, cnt], i) => new TableRow({ children: [
            dataCell(n, 600, i % 2 === 0 ? GREY : WHITE),
            dataCell(url, 6426, i % 2 === 0 ? GREY : WHITE),
            boldDataCell(cnt, 2000, i % 2 === 0 ? GREY : WHITE),
          ]}))
        ]
      }),

      spacer(),

      // ── 6. ПРИОРИТЕТЫ ──────────────────────────────────────────────────────
      h1("6. Приоритеты исправлений"),
      spacer(),

      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [1400, 2200, 5426],
        rows: [
          new TableRow({ children: [
            hdrCell("Приоритет", 1400),
            hdrCell("Зоны", 2200),
            hdrCell("Обоснование", 5426),
          ]}),
          new TableRow({ children: [
            new TableCell({
              borders, width: { size: 1400, type: WidthType.DXA },
              shading: { fill: "C00000", type: ShadingType.CLEAR },
              margins: { top: 80, bottom: 80, left: 140, right: 140 },
              children: [new Paragraph({ children: [new TextRun({ text: "ВЫСОКИЙ", bold: true, color: WHITE, size: 20, font: "Arial" })] })]
            }),
            boldDataCell("meta_title\nmeta_description", 2200, GREY),
            dataCell("Влияют на SEO и видимость сайта в поисковых системах. Ошибки здесь снижают органический трафик.", 5426, GREY),
          ]}),
          new TableRow({ children: [
            new TableCell({
              borders, width: { size: 1400, type: WidthType.DXA },
              shading: { fill: "C00000", type: ShadingType.CLEAR },
              margins: { top: 80, bottom: 80, left: 140, right: 140 },
              children: [new Paragraph({ children: [new TextRun({ text: "ВЫСОКИЙ", bold: true, color: WHITE, size: 20, font: "Arial" })] })]
            }),
            boldDataCell("h1, h2", 2200, WHITE),
            dataCell("Главные и вторичные заголовки — первое, что видит и читает пользователь на странице.", 5426, WHITE),
          ]}),
          new TableRow({ children: [
            new TableCell({
              borders, width: { size: 1400, type: WidthType.DXA },
              shading: { fill: "C00000", type: ShadingType.CLEAR },
              margins: { top: 80, bottom: 80, left: 140, right: 140 },
              children: [new Paragraph({ children: [new TextRun({ text: "ВЫСОКИЙ", bold: true, color: WHITE, size: 20, font: "Arial" })] })]
            }),
            boldDataCell("paragraph", 2200, GREY),
            dataCell("Основной текст страницы. Непосредственно читается пользователем и влияет на восприятие сайта.", 5426, GREY),
          ]}),
          new TableRow({ children: [
            new TableCell({
              borders, width: { size: 1400, type: WidthType.DXA },
              shading: { fill: "ED7D31", type: ShadingType.CLEAR },
              margins: { top: 80, bottom: 80, left: 140, right: 140 },
              children: [new Paragraph({ children: [new TextRun({ text: "СРЕДНИЙ", bold: true, color: WHITE, size: 20, font: "Arial" })] })]
            }),
            boldDataCell("link_text\nbutton_cta", 2200, WHITE),
            dataCell("Элементы навигации и призывы к действию. Влияют на конверсию и удобство использования.", 5426, WHITE),
          ]}),
          new TableRow({ children: [
            new TableCell({
              borders, width: { size: 1400, type: WidthType.DXA },
              shading: { fill: "ED7D31", type: ShadingType.CLEAR },
              margins: { top: 80, bottom: 80, left: 140, right: 140 },
              children: [new Paragraph({ children: [new TextRun({ text: "СРЕДНИЙ", bold: true, color: WHITE, size: 20, font: "Arial" })] })]
            }),
            boldDataCell("img_alt", 2200, GREY),
            dataCell("Важны для SEO (Google индексирует alt-тексты) и доступности сайта для незрячих пользователей.", 5426, GREY),
          ]}),
          new TableRow({ children: [
            new TableCell({
              borders, width: { size: 1400, type: WidthType.DXA },
              shading: { fill: "70AD47", type: ShadingType.CLEAR },
              margins: { top: 80, bottom: 80, left: 140, right: 140 },
              children: [new Paragraph({ children: [new TextRun({ text: "НИЗКИЙ", bold: true, color: WHITE, size: 20, font: "Arial" })] })]
            }),
            boldDataCell("h3, h4", 2200, WHITE),
            dataCell("Вспомогательные заголовки. Менее заметны, но также должны быть переведены.", 5426, WHITE),
          ]}),
        ]
      }),

      spacer(),

      // ── 7. КАК РАБОТАТЬ ────────────────────────────────────────────────────
      h1("7. Как работать с файлом в Google Sheets"),
      spacer(),
      h2("7.1 Базовая настройка"),
      numbered("Открыть файл в Google Sheets (Файл → Импортировать → загрузить CSV)."),
      numbered("Выделить строку 1 с заголовками → Вид → Закрепить → 1 строку. Заголовки останутся видны при прокрутке."),
      numbered("Данные → Создать фильтр — добавит выпадающие меню к каждой колонке."),
      spacer(),
      h2("7.2 Типовые фильтры"),
      spacer(),

      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [3500, 5526],
        rows: [
          new TableRow({ children: [
            hdrCell("Что найти", 3500),
            hdrCell("Как настроить фильтр", 5526),
          ]}),
          ...[
            ["Только английский контент", "Detected lang = en"],
            ["Только заголовки h1", "Zone = h1"],
            ["Только SEO-теги", "Zone = meta_title или meta_description"],
            ["Недоступные страницы", "Page status = MISSING"],
            ["Конкретная страница", "URL содержит нужную часть пути"],
            ["Кнопки и CTA", "Zone = button_cta"],
            ["Alt-тексты изображений", "Zone = img_alt"],
          ].map(([what, how], i) => new TableRow({ children: [
            boldDataCell(what, 3500, i % 2 === 0 ? GREY : WHITE),
            dataCell(how, 5526, i % 2 === 0 ? GREY : WHITE),
          ]}))
        ]
      }),

      spacer(),
      h2("7.3 Рекомендуемый порядок работы"),
      numbered("Отфильтровать по Zone = h1 и meta_title — исправить заголовки и мета-теги (высокий SEO-приоритет)."),
      numbered("Отфильтровать по Zone = meta_description — исправить описания страниц."),
      numbered("Отфильтровать по Zone = h2, paragraph — переработать основной контент."),
      numbered("Отфильтровать по Zone = img_alt — перевести альтернативные тексты изображений."),
      numbered("Отфильтровать по Page status = MISSING — определить, какие страницы нужно создать."),
      spacer(),

      // ── 8. ТЕХНИЧЕСКИЕ ДЕТАЛИ ──────────────────────────────────────────────
      h1("8. Технические детали проверки"),
      spacer(),

      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [2800, 6226],
        rows: [
          new TableRow({ children: [
            hdrCell("Параметр", 2800),
            hdrCell("Значение", 6226),
          ]}),
          ...[
            ["Язык запросов", "Accept-Language: no,nb;q=0.9,nn;q=0.8,en;q=0.7"],
            ["Метод определения языка", "Библиотека langdetect (Python)"],
            ["Мин. длина блока", "50 символов (короткие блоки пропускаются)"],
            ["Параллельность", "10 одновременных HTTP-запросов"],
            ["Таймаут", "25 секунд на страницу"],
            ["Скандинавские языки", "no, nb, nn, da, sv считаются корректными"],
            ["Зоны проверки", "h1-h4, paragraph, meta_title, meta_description, img_alt, link_text, button_cta"],
          ].map(([param, val], i) => new TableRow({ children: [
            boldDataCell(param, 2800, i % 2 === 0 ? GREY : WHITE),
            dataCell(val, 6226, i % 2 === 0 ? GREY : WHITE),
          ]}))
        ]
      }),

      spacer(),
      h2("Важное замечание о langdetect"),
      para("Библиотека langdetect не всегда может отличить норвежский (nb/no) от датского (da) или шведского (sv) — эти языки очень похожи. Поэтому в настройках скрипта все скандинавские языки считаются корректными, и в отчёт попадают только блоки, определённые как заведомо иностранные: en (английский), ru (русский), de (немецкий), fr (французский) и другие."),
      para("Небольшой процент записей может быть ложноположительным (норвежский текст с иностранными именами собственными или аббревиатурами, определённый как другой язык). Рекомендуется проверять каждый флаг перед внесением правок."),

      spacer(),
    ]
  }]
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync("/Users/z.ringel/nordic translates/documentation_detailed_report.docx", buf);
  console.log("Done.");
});
