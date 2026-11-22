FROM python:3.11-slim AS dependencies
WORKDIR /build
COPY backend/requirements.txt .
RUN python -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r requirements.txt \
    && /opt/venv/bin/pip check

FROM python:3.11-slim AS runtime
ENV PATH="/opt/venv/bin:${PATH}" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app
RUN groupadd --system safedeploy \
    && useradd --system --gid safedeploy --create-home safedeploy \
    && mkdir -p /app/backend/data
COPY --from=dependencies /opt/venv /opt/venv
COPY backend/app ./backend/app
COPY backend/ml ./backend/ml
COPY scripts/bootstrap_model.py ./scripts/bootstrap_model.py
USER safedeploy
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
