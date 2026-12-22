import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { SpanKind, SpanStatusCode } from "@opentelemetry/api";
import {
	InMemorySpanExporter,
	SimpleSpanProcessor,
} from "@opentelemetry/sdk-trace";
import {
	ATTR_HTTP_REQUEST_METHOD,
	ATTR_HTTP_RESPONSE_STATUS_CODE,
	ATTR_HTTP_ROUTE,
	ATTR_SERVER_ADDRESS,
	ATTR_URL_PATH,
} from "@opentelemetry/semantic-conventions";
import Fastify from "fastify";
import {
	initTracing,
	instrumentSorobanRpc,
	parseOtlpHeaders,
	registerFastifyTracing,
	resolveOtlpTracesEndpoint,
	resolveTracingConfig,
	withSpan,
} from "./tracing.ts";

test("resolveTracingConfig parses endpoints, headers, and enable flags", () => {
	const disabled = resolveTracingConfig({});
	assert.equal(disabled.enabled, false);
	assert.equal(disabled.serviceName, "stellarsettle-backend");

	const fromEndpoint = resolveTracingConfig({
		OTEL_EXPORTER_OTLP_ENDPOINT: "http://jaeger:4318/",
		OTEL_SERVICE_NAME: "custom-backend",
		OTEL_EXPORTER_OTLP_HEADERS: "x-honeycomb-team=secret, x-env=prod=1",
	});
	assert.equal(fromEndpoint.enabled, true);
	assert.equal(fromEndpoint.serviceName, "custom-backend");
	assert.equal(fromEndpoint.otlpTracesEndpoint, "http://jaeger:4318/v1/traces");
	assert.deepEqual(fromEndpoint.otlpHeaders, {
		"x-honeycomb-team": "secret",
		"x-env": "prod=1",
	});

	const explicitTraces = resolveOtlpTracesEndpoint({
		OTEL_EXPORTER_OTLP_ENDPOINT: "http://jaeger:4318",
		OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "https://api.honeycomb.io/v1/traces",
	});
	assert.equal(explicitTraces, "https://api.honeycomb.io/v1/traces");

	const alreadySuffixed = resolveOtlpTracesEndpoint({
		OTEL_EXPORTER_OTLP_ENDPOINT: "http://tempo:4318/v1/traces",
	});
	assert.equal(alreadySuffixed, "http://tempo:4318/v1/traces");

	const sdkDisabled = resolveTracingConfig({
		OTEL_EXPORTER_OTLP_ENDPOINT: "http://jaeger:4318",
		OTEL_SDK_DISABLED: "true",
	});
	assert.equal(sdkDisabled.enabled, false);

	assert.deepEqual(parseOtlpHeaders("invalid, =missing, ok=1"), { ok: "1" });
});

test("Fastify root spans cover handler duration and Soroban RPC calls are child spans", async () => {
	const exporter = new InMemorySpanExporter();
	const processor = new SimpleSpanProcessor({ exporter });
	const tracing = initTracing({
		enabled: true,
		serviceName: "stellarsettle-backend-test",
		spanProcessors: [processor],
	});

	const mockRpc = instrumentSorobanRpc(
		{
			async simulateTransaction(payload: string) {
				await delay(15);
				return { simulated: payload };
			},
			async getHealth() {
				await delay(10);
				return { status: "healthy", oldestLedger: 1, latestLedger: 100 };
			},
		},
		{
			rpcUrl: "https://soroban-testnet.stellar.org",
			network: "testnet",
		},
	);

	const app = Fastify({ logger: false });
	registerFastifyTracing(app);
	app.get("/v1/api/shipments/:id/warranty", async (request) => {
		const { id } = request.params as { id: string };
		const [health, sim] = await Promise.all([
			mockRpc.getHealth(),
			mockRpc.simulateTransaction(id),
		]);
		await delay(10);
		return { id, health: health.status, sim };
	});
	await app.ready();

	try {
		const res = await app.inject({
			method: "GET",
			url: "/v1/api/shipments/SHIP-417/warranty?detail=1",
		});
		assert.equal(res.statusCode, 200);
		await processor.forceFlush();

		const spans = exporter.getFinishedSpans();
		assert.equal(spans.length, 3);

		const rootSpan = spans.find((s) => s.kind === SpanKind.SERVER);
		assert.ok(rootSpan, "expected a SERVER root span for the Fastify request");
		assert.equal(rootSpan.name, "GET /v1/api/shipments/:id/warranty");
		assert.equal(rootSpan.parentSpanContext, undefined);
		assert.equal(rootSpan.attributes[ATTR_HTTP_REQUEST_METHOD], "GET");
		assert.equal(
			rootSpan.attributes[ATTR_HTTP_ROUTE],
			"/v1/api/shipments/:id/warranty",
		);
		assert.equal(
			rootSpan.attributes[ATTR_URL_PATH],
			"/v1/api/shipments/SHIP-417/warranty",
		);
		assert.equal(rootSpan.attributes[ATTR_HTTP_RESPONSE_STATUS_CODE], 200);

		const rootDurationMs =
			rootSpan.duration[0] * 1000 + rootSpan.duration[1] / 1e6;
		assert.ok(
			rootDurationMs >= 20,
			`expected root span to cover handler duration, got ${rootDurationMs}ms`,
		);

		const rpcSpans = spans.filter((s) => s.kind === SpanKind.CLIENT);
		assert.equal(rpcSpans.length, 2);
		for (const rpcSpan of rpcSpans) {
			assert.equal(
				rpcSpan.spanContext().traceId,
				rootSpan.spanContext().traceId,
			);
			assert.equal(
				rpcSpan.parentSpanContext?.spanId,
				rootSpan.spanContext().spanId,
			);
			assert.equal(rpcSpan.attributes["rpc.system"], "jsonrpc");
			assert.equal(rpcSpan.attributes["rpc.service"], "soroban-rpc");
			assert.equal(
				rpcSpan.attributes[ATTR_SERVER_ADDRESS],
				"soroban-testnet.stellar.org",
			);
			assert.equal(rpcSpan.attributes["stellar.network"], "testnet");
			const latencyMs = Number(rpcSpan.attributes["soroban.rpc.latency_ms"]);
			assert.ok(
				latencyMs >= 5,
				`expected recorded RPC latency, got ${latencyMs}`,
			);
			assert.equal(rpcSpan.status.code, SpanStatusCode.OK);
		}

		const methodNames = rpcSpans.map((s) => s.name).sort();
		assert.deepEqual(methodNames, [
			"soroban.rpc.getHealth",
			"soroban.rpc.simulateTransaction",
		]);
	} finally {
		await app.close();
		await tracing.shutdown();
	}
});

test("Fastify tracing propagates W3C traceparent and records RPC/route errors", async () => {
	const exporter = new InMemorySpanExporter();
	const processor = new SimpleSpanProcessor({ exporter });
	const tracing = initTracing({
		enabled: true,
		spanProcessors: [processor],
	});

	const failingRpc = instrumentSorobanRpc(
		{
			async queryContract() {
				throw new Error("soroban rpc unavailable");
			},
		},
		{ rpcUrl: "https://soroban-testnet.stellar.org", network: "testnet" },
	);

	const app = Fastify({ logger: false });
	registerFastifyTracing(app);
	app.get("/v1/api/fail", async () => {
		return failingRpc.queryContract();
	});
	await app.ready();

	const incomingTraceId = "4bf92f3577b34da6a3ce929d0e0e4736";
	const incomingParentSpanId = "00f067aa0ba902b7";
	try {
		const res = await app.inject({
			method: "GET",
			url: "/v1/api/fail",
			headers: {
				traceparent: `00-${incomingTraceId}-${incomingParentSpanId}-01`,
			},
		});
		assert.equal(res.statusCode, 500);
		await processor.forceFlush();

		const spans = exporter.getFinishedSpans();
		const rootSpan = spans.find((s) => s.kind === SpanKind.SERVER);
		const rpcSpan = spans.find((s) => s.kind === SpanKind.CLIENT);
		assert.ok(rootSpan);
		assert.ok(rpcSpan);

		assert.equal(rootSpan.spanContext().traceId, incomingTraceId);
		assert.equal(rootSpan.parentSpanContext?.spanId, incomingParentSpanId);
		assert.equal(rootSpan.status.code, SpanStatusCode.ERROR);
		assert.equal(rootSpan.attributes[ATTR_HTTP_RESPONSE_STATUS_CODE], 500);

		assert.equal(rpcSpan.spanContext().traceId, incomingTraceId);
		assert.equal(
			rpcSpan.parentSpanContext?.spanId,
			rootSpan.spanContext().spanId,
		);
		assert.equal(rpcSpan.status.code, SpanStatusCode.ERROR);
		assert.ok(
			rpcSpan.events.some((event) => event.name === "exception"),
			"expected exception event on failed RPC span",
		);
	} finally {
		await app.close();
		await tracing.shutdown();
	}
});

test("initTracing exports spans over OTLP/HTTP to a collector endpoint", async () => {
	const received: Array<{ url?: string; contentType?: string; size: number }> =
		[];
	const collector = createServer((req, res) => {
		let size = 0;
		req.on("data", (chunk: Buffer) => {
			size += chunk.length;
		});
		req.on("end", () => {
			received.push({
				url: req.url,
				contentType: req.headers["content-type"],
				size,
			});
			res.writeHead(200, { "content-type": "application/json" });
			res.end("{}");
		});
	});

	await new Promise<void>((resolve) =>
		collector.listen(0, "127.0.0.1", resolve),
	);
	const { port } = collector.address() as AddressInfo;

	const tracing = initTracing({
		env: {
			OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${port}`,
			OTEL_SERVICE_NAME: "stellarsettle-otlp-test",
		},
	});

	try {
		await withSpan(
			"event_monitor.scan",
			{ "stellar.network": "testnet" },
			async () => {
				await delay(5);
			},
		);
		await tracing.shutdown();

		assert.ok(
			received.length >= 1,
			"expected OTLP/HTTP collector to receive exported trace payload",
		);
		assert.equal(received[0]?.url, "/v1/traces");
		assert.ok((received[0]?.size ?? 0) > 0);
	} finally {
		await tracing.shutdown();
		await new Promise<void>((resolve) => collector.close(() => resolve()));
	}
});
