help:
	@printf '  %-20s %s\n' \
	  'help' 'Show development commands' \
	  'setup' 'Run the interactive setup script' \
	  'dev' 'Start the stack in the foreground' \
	  'up' 'Start the stack in the background' \
	  'down' 'Stop and remove containers' \
	  'logs' 'Follow all logs' \
	  'logs-api' 'Follow API and Asterisk logs' \
	  'logs-editor' 'Follow editor logs' \
	  'logs-asterisk' 'Follow Asterisk and API logs from the shared api container' \
	  'restart SERVICE=api' 'Restart the specified service' \
	  'shell-api' 'Open Bash in the api container' \
	  'db' 'Open MariaDB with a password prompt' \
	  'clean' 'Permanently delete the stack and its volumes after confirmation'

.PHONY: help setup dev up down logs logs-api logs-editor logs-asterisk restart shell-api db clean

setup:
	bash setup.sh

dev:
	docker compose up

up:
	docker compose up -d

down:
	docker compose down

logs:
	docker compose logs -f

logs-api:
	docker compose logs -f api

logs-editor:
	docker compose logs -f editor

logs-asterisk: logs-api

restart:
	@case "$$SERVICE" in \
	  ''|-*|*[!a-zA-Z0-9_.-]*) printf '%s\n' 'Usage: make restart SERVICE=api' >&2; exit 1 ;; \
	esac
	docker compose restart "$$SERVICE"

shell-api:
	docker compose exec api bash

db:
	docker compose exec mariadb sh -c 'exec mariadb -u "$$MARIADB_USER" -p "$$MARIADB_DATABASE"'

clean:
	@printf '%s\n' 'WARNING: This permanently deletes all Compose volumes, including databases and recordings.'; \
	printf 'Type yes to continue: '; \
	if IFS= read -r answer && [ "$$answer" = yes ]; then \
	  docker compose down -v; \
	else \
	  printf '%s\n' 'Cancelled.'; \
	fi
