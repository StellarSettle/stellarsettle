# Backend configuration

## Soroban RPC connections

The backend creates a single `rpc.Server` instance, shared by the event
monitor and all contract reads, so connections to the RPC endpoint are reused
through Node's keep-alive global HTTP(S) agent.

| Variable | Default | Description |
|---|---|---|
| `RPC_MAX_SOCKETS` | `10` | Maximum concurrent sockets per host on the global HTTP(S) agent. Requests beyond this limit queue until a socket is free, bounding RPC connection count under load. |

## Metrics

`GET /metrics` returns Prometheus text format with `shipments_total`,
`milestones_confirmed_total`, `rpc_errors_total` and the
`request_duration_seconds` histogram.

## OpenTelemetry tracing

The backend uses `@opentelemetry/sdk-node` to trace incoming Fastify HTTP
requests (as `SERVER` root spans covering the full handler duration) and
outbound Soroban RPC calls (as `CLIENT` child spans recording method, target
host, Stellar network, and latency). Background event-monitor scans run under
an `event_monitor.scan` span whose child spans capture `getHealth` and
`getEvents` RPC calls.

| Variable | Default | Description |
|---|---|---|
| `OTEL_TRACING_ENABLED` | `true` when an OTLP endpoint is set, else `false` | Explicitly enable or disable OpenTelemetry tracing (`true`/`false`). Setting `OTEL_SDK_DISABLED=true` also disables tracing. |
| `OTEL_SERVICE_NAME` | `stellarsettle-backend` | Service name attached to exported traces. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://localhost:4318` (when enabled) | Base OTLP/HTTP endpoint (`/v1/traces` is appended automatically if omitted). Works with Jaeger, Honeycomb, and Grafana Tempo. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | *(unset)* | Full OTLP/HTTP traces URL; takes precedence over `OTEL_EXPORTER_OTLP_ENDPOINT`. |
| `OTEL_EXPORTER_OTLP_HEADERS` | *(unset)* | Comma-separated `key=value` headers sent with OTLP exports (for example `x-honeycomb-team=<api-key>`). |

### Local Jaeger via Docker Compose

Start the stack with `docker compose up` from the repository root. The
`jaeger` service exposes the OTLP/HTTP receiver on port `4318` and the Jaeger
UI at <http://localhost:16686>. Select the `stellarsettle-backend` service in
Jaeger to inspect request root spans and child Soroban RPC spans.

## Shutdown

On `SIGTERM`/`SIGINT` the server stops accepting connections, waits for
in-flight requests, stops the RPC poll timers, closes the database, and flushes
the OpenTelemetry trace exporter. If this takes longer than 10 s the process
exits with code 1.
