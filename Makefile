.PHONY: web build run test dev clean

web: ## build the front (Preact + Vite) into web/dist
	cd web && npm install --no-audit --no-fund && npm run build

build: web ## full binary (front + Go)
	go build -o year-in-review .

run: build ## run the binary on 127.0.0.1:8765
	./year-in-review

dev: ## hot front against an already running binary
	cd web && npm run dev

test: ## Go + web tests
	go test ./...
	cd web && npm test

clean:
	rm -f year-in-review
	rm -rf web/dist/assets web/dist/index.html
