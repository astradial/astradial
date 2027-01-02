# setup.sh records USE_DOMAIN in .env. Domain installs need the Compose
# "domain" profile so every stack command includes the Caddy HTTPS proxy.
# Expand at recipe time: a preceding setup target may have rewritten .env.
DOMAIN_PROFILE = $(shell awk '/^[[:space:]]*USE_DOMAIN[[:space:]]*=/ { \
    sub(/^[^=]*=/, ""); enabled = $$0 ~ /^[[:space:]]*(1|"1"|\0471\047)([[:space:]]+\043.*)?[[:space:]]*$$/ \
  } END { if (enabled) print "--profile domain" }' .env 2>/dev/null)
COMPOSE = docker compose $(DOMAIN_PROFILE)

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
	$(COMPOSE) up

up:
	$(COMPOSE) up -d

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f

logs-api:
	$(COMPOSE) logs -f api

logs-editor:
	$(COMPOSE) logs -f editor

logs-asterisk: logs-api

restart:
	@case "$$SERVICE" in \
	  ''|-*|*[!a-zA-Z0-9_.-]*) printf '%s\n' 'Usage: make restart SERVICE=api' >&2; exit 1 ;; \
	esac
	$(COMPOSE) restart "$$SERVICE"

shell-api:
	$(COMPOSE) exec api bash

db:
	$(COMPOSE) exec mariadb sh -c 'exec mariadb -u "$$MARIADB_USER" -p "$$MARIADB_DATABASE"'

clean:
	@printf '%s\n' 'WARNING: This permanently deletes all Compose volumes, including databases and recordings.'; \
	printf 'Type yes to continue: '; \
	if IFS= read -r answer && [ "$$answer" = yes ]; then \
	  docker compose --profile '*' down -v; \
	else \
	  printf '%s\n' 'Cancelled.'; \
	fi
