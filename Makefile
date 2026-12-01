.PHONY: web build run test dev lint clean

web: ## build the front (Preact + Vite) into web/dist
	cd web && bun install --frozen-lockfile && bun run build

build: web ## full binary (front + Go)
	go build -o yir .

run: build ## run the binary on 127.0.0.1:8765
	./yir

dev: ## hot front against an already running binary
	cd web && bun run dev

test: ## Go + web tests
	go test ./...
	cd web && bun run test

lint: ## same linters CI runs
	golangci-lint run ./...
	cd web && bun run typecheck && bun run lint

clean:
	rm -f yir
	rm -rf web/dist/assets web/dist/index.html
