.PHONY: web build run test dev clean

web: ## compila el front (Preact + Vite) en web/dist
	cd web && npm install --no-audit --no-fund && npm run build

build: web ## binario completo (front + Go)
	go build -o year-in-review .

run: build ## corre el binario en 127.0.0.1:8765
	./year-in-review

dev: ## front en caliente contra un binario ya corriendo
	cd web && npm run dev

test: ## tests Go + web
	go test ./...
	cd web && npm test

clean:
	rm -f year-in-review
	rm -rf web/dist/assets web/dist/index.html
