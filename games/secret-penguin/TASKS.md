# TASKS — secret-penguin

Спецификация — SPEC.md, общие правила — [docs/GAME_CONVENTIONS.md](../../docs/GAME_CONVENTIONS.md). Порт тестов комнаты — **2582** (второй файл — 2583).
Остатки шаблона (`tap`, `taps`) удалить. Границы задачи — только `games/secret-penguin/`.

### G1. Логика, сервер, боты, тесты — @game-coder
- `shared/` (config, messages, state, types, catalog, чистая логика), `server/` (комната, боты), `tests/logic.test.ts`, `tests/room.test.ts`.
- Числовой пример из раздела «Очки» — отдельный тест.

### G2. Контент — @game-coder
- `content/{ru,kk,en}.json` + контент из SPEC, `tests/content.test.ts`.

### G3. Клиент — @game-coder
- `client/`: лобби, отсчёт, раунд, итоги раунда, стили, звук, скины по разделу «Экраны».

Проверка: `pnpm --filter @game/secret-penguin build|test|lint`, `pnpm build:web secret-penguin`.
