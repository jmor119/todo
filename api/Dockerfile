FROM golang:1.26-alpine AS build
WORKDIR /app
COPY go.mod *.go ./
RUN go test ./... && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /loops .
FROM scratch
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /loops /loops
USER 65532:65532
ENTRYPOINT ["/loops"]
