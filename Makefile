.PHONY: setup lint test build check

setup:
	npm ci

lint:
	npm run lint

test:
	npm test

build:
	npm run build

check: lint test build
