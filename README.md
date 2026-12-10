# SkillMap

Интерактивная карта навыков и компетенций для студентов.

## Структура

```
apps/
├── frontend/   # Next.js + TypeScript + FSD + Tailwind + React Flow
└── backend/    # FastAPI + PostgreSQL
```

## Быстрый старт (когда репозиторий инициализирован)

```bash
npm install && npm run dev   # frontend + backend, миграции применяются автоматически

# Только backend (то же самое по отдельности)
npm run dev:backend                        # alembic upgrade head + uvicorn --reload
npm --prefix apps/backend run migrate      # применить миграции вручную
```

## UI-kit

Компоненты и токены описаны в `docs/04-ui-kit.md`.  
Реализация (Button, Input, SkillNode, ProfessionCard и др.) лежит в `apps/frontend/src/shared`.
