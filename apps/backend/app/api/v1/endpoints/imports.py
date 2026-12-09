"""Импорт навыков (Should, неделя 5).

Отдельный шаг `apply` нужен и после OAuth-подключения сервиса: подсказки,
собранные от имени подключённого аккаунта, записываются только те навыки,
которые пользователь отметил. Так импорт не может незаметно переписать
прогресс. Чтение данных сервиса живёт в подключениях (`/me/integrations`).
"""

from fastapi import APIRouter, HTTPException

from app.api.deps import CurrentUser, DbSession
from app.schemas.importer import ImportApplyRequest, ImportApplyResponse
from app.services import importers as importers_service

router = APIRouter(prefix="/me/import", tags=["import"])


@router.post(
    "/apply",
    response_model=ImportApplyResponse,
    summary="Отметить выбранные навыки как освоенные",
)
async def apply(
    payload: ImportApplyRequest,
    db: DbSession,
    user: CurrentUser,
) -> ImportApplyResponse:
    if not payload.skill_ids:
        raise HTTPException(422, "Не выбрано ни одного навыка")
    return await importers_service.apply_import(db, user, payload)
