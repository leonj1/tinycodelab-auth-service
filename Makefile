.PHONY: build test test-build test-watch

# Build production Docker image
build:
	docker build -t auth-service .

# Build and run tests in Docker
test:
	docker build -f Dockerfile.test -t auth-service-test .
	docker run --rm auth-service-test

# Build test image only
test-build:
	docker build -f Dockerfile.test -t auth-service-test .

# Run tests locally with watch mode
test-watch:
	npm run test:watch
