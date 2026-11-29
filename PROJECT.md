# СрокОк — состояние проекта

## Цель
Приложение для конкурса X5 «Вайбкодинг добрых дел» (Хабр, дедлайн 07.12.2026):
платформа управления сроками годности — риск списания, скидки, передача НКО.
Победа = working demo + соцзначимость + обязательный виджет гречки.

## Ключевые решения
- **Стек:** Claude Code (реальный) + Next.js 15 + Postgres в Docker Compose + Drizzle. Без Supabase/облаков.
- **Виджет X5** — официальный плагин Claude Code (`claude plugin install x5-grechka-widget --marketplace grechka-coding/x5-club-widget`), Claude Code ≥ 2.1.292. Работает ТОЛЬКО в Claude Code, не в MiMo. 1 пачка гречки = 1000 токенов (in + out + cache_creation). Счётчик локальный.
- Claude Code на машине пока НЕ установлен — установить в этапе 01.
- **Лицензия:** Apache-2.0 (`LICENSE` + `NOTICE` + поле `license` в package.json + раздел в README). Выбрана сознательно: патентный грант, можно внедрять в ритейл, не мешает collaboration с X5. MIT слишком слабая, GPL мешает внедрению.
- Идемпотентность (этап 07, сессия «Промты для приложения на конкурс X5»): **готово и проверено повторно** — transfers.idempotency_key (unique), version + CHECK, batches.version, статус disputed; API /api/transfers с 409 на несовпадение версии и disputed при превышении остатка; 17 тестов, pnpm test 17/17, lint 0 errors, build успешно. Чужое из чужих проектов не брали.
- Промпты v2: `srokok_prompts_v2/` (14 этапов). Правила — в CLAUDE.md корня.
- Промпты v1 в `srokok_prompts/` — заменены (18 этапов, Supabase, RBAC — избыточно).

## Слабые места
- Этап 06 (движок риска) и 07 (charity-flow) — ядро победы, полировать.
- README: 3 команды запуска, скриншоты, скрин /чек — то, что первым видит жюри.
