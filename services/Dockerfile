FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN pip install --no-cache-dir uv

WORKDIR /app
COPY packages/shared/python /app/packages/shared/python
COPY services/api /app/services/api

WORKDIR /app/services/api
RUN uv pip install --system -r requirements.txt

EXPOSE 8000

FROM base AS development

CMD ["uvicorn", "main:app", "--reload", "--host", "0.0.0.0", "--port", "8000"]

FROM base AS production

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
