.PHONY: help install dev dev-web dev-api db-migrate db-migration db-seed test lint format generate-client clean docker-up docker-down docker-logs

help: ## Show this help menu
	@echo "Available commands:"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

docker-up: ## Start MinIO local object storage (emulates Cloudflare R2)
	docker compose up -d

docker-down: ## Stop local Docker services
	docker compose down

docker-logs: ## View logs from Docker services
	docker compose logs -f

install: ## Install dependencies for both frontend and backend
	cd apps/web && npm install
	cd apps/api && pip install -r requirements.txt -c constraints.txt
	cd packages/api-client && npm install

dev: ## Run both web frontend and API backend in parallel
	@echo "Starting development servers..."

dev-web: ## Start Next.js frontend development server
	cd apps/web && npm run dev

dev-api: ## Start FastAPI backend development server
	cd apps/api && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

db-migrate: ## Apply Alembic database migrations
	cd apps/api && alembic upgrade head

db-migration: ## Generate a new Alembic migration revision (usage: make db-migration m="add_users")
	cd apps/api && alembic revision --autogenerate -m "$(m)"

db-seed: ## Populate database with sample development data
	cd apps/api && python -m app.cli seed

cli-admin: ## Create an initial admin user
	cd apps/api && python -m app.cli create-admin

test: ## Run backend and frontend test suites
	cd apps/api && pytest
	cd apps/web && npm run test

lint: ## Run linting across web and api
	cd apps/api && ruff check .
	cd apps/web && npm run lint

format: ## Auto-format code
	cd apps/api && ruff format .
	cd apps/web && npm run format

generate-client: ## Regenerate TypeScript API client from OpenAPI schema
	cd apps/api && python -c "import json; from app.main import app; print(json.dumps(app.openapi(), indent=2))" > ../../packages/api-client/openapi.json
	cd packages/api-client && npx openapi-typescript openapi.json -o src/schema.d.ts

