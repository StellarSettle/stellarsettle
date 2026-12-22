import { performance } from "node:perf_hooks";
import {
	type Attributes,
	context,
	propagation,
	type Span,
	SpanKind,
	SpanStatusCode,
	type Tracer,
	trace,
} from "@opentelemetry/api";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import {
	defaultResource,
	resourceFromAttributes,
} from "@opentelemetry/resources";
import { NodeSDK } from "@opentelemetry/sdk-node";
import type { SpanExporter, SpanProcessor } from "@opentelemetry/sdk-trace";
import {
	ATTR_HTTP_REQUEST_METHOD,
	ATTR_HTTP_RESPONSE_STATUS_CODE,
	ATTR_HTTP_ROUTE,
	ATTR_SERVER_ADDRESS,
	ATTR_SERVICE_NAME,
	ATTR_SERVICE_VERSION,
	ATTR_URL_FULL,
	ATTR_URL_PATH,
} from "@opentelemetry/semantic-conventions";
import type { FastifyInstance, FastifyRequest } from "fastify";

export const DEFAULT_SERVICE_NAME = "stellarsettle-backend";
export const DEFAULT_SERVICE_VERSION = "0.1.0";
export const DEFAULT_OTLP_TRACES_ENDPOINT = "http://localhost:4318/v1/traces";
export const TRACER_NAME = "stellarsettle-backend";

const SOROBAN_RPC_METHODS = new Set([
	"getAccount",
	"getEvents",
	"getFeeStats",
	"getHealth",
	"getLatestLedger",
	"getLedgerEntries",
	"getNetwork",
	"getTransaction",
	"getTransactions",
	"getVersionInfo",
	"prepareTransaction",
	"queryContract",
	"sendTransaction",
	"simulateTransaction",
]);

export type TracingConfig = {
	enabled: boolean;
	serviceName: string;
	serviceVersion: string;
	otlpTracesEndpoint: string;
	otlpHeaders: Record<string, string>;
};

export type TracingHandle = {
	enabled: boolean;
	sdk: NodeSDK | null;
	shutdown: () => Promise<void>;
};

export type InitTracingOptions = {
	env?: NodeJS.ProcessEnv;
	enabled?: boolean;
	serviceName?: string;
	serviceVersion?: string;
	spanProcessors?: SpanProcessor[];
	traceExporter?: SpanExporter;
};

export type FastifyTracingOptions = {
	tracerName?: string;
};

export type SorobanRpcTracingOptions = {
	rpcUrl?: string;
	network?: string;
	tracerName?: string;
};

export function parseOtlpHeaders(raw?: string): Record<string, string> {
	const headers: Record<string, string> = {};
	if (!raw) return headers;
	for (const entry of raw.split(",")) {
		const trimmed = entry.trim();
		if (!trimmed) continue;
		const separatorIndex = trimmed.indexOf("=");
		if (separatorIndex <= 0) continue;
		const key = trimmed.slice(0, separatorIndex).trim();
		const value = trimmed.slice(separatorIndex + 1).trim();
		if (key) headers[key] = value;
	}
	return headers;
}

export function resolveOtlpTracesEndpoint(
	env: NodeJS.ProcessEnv = process.env,
): string {
	const tracesEndpoint = env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim();
	if (tracesEndpoint) return tracesEndpoint;

	const baseEndpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
	if (!baseEndpoint) return DEFAULT_OTLP_TRACES_ENDPOINT;

	const normalized = baseEndpoint.replace(/\/+$/, "");
	if (normalized.endsWith("/v1/traces")) return normalized;
	return `${normalized}/v1/traces`;
}

function parseOptionalBoolean(value?: string): boolean | undefined {
	if (value === undefined) return undefined;
	const normalized = value.trim().toLowerCase();
	if (normalized === "true" || normalized === "1") return true;
	if (normalized === "false" || normalized === "0") return false;
	return undefined;
}

export function resolveTracingConfig(
	env: NodeJS.ProcessEnv = process.env,
): TracingConfig {
	const sdkDisabled = parseOptionalBoolean(env.OTEL_SDK_DISABLED) === true;
	const explicitEnabled = parseOptionalBoolean(env.OTEL_TRACING_ENABLED);
	const hasEndpoint = Boolean(
		env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim() ||
			env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim(),
	);

	const enabled = sdkDisabled ? false : (explicitEnabled ?? hasEndpoint);
	const serviceName = env.OTEL_SERVICE_NAME?.trim() || DEFAULT_SERVICE_NAME;
	const serviceVersion =
		env.OTEL_SERVICE_VERSION?.trim() ||
		env.npm_package_version?.trim() ||
		DEFAULT_SERVICE_VERSION;

	return {
		enabled,
		serviceName,
		serviceVersion,
		otlpTracesEndpoint: resolveOtlpTracesEndpoint(env),
		otlpHeaders: parseOtlpHeaders(env.OTEL_EXPORTER_OTLP_HEADERS),
	};
}

export function getTracer(name: string = TRACER_NAME): Tracer {
	return trace.getTracer(name);
}

export function initTracing(options: InitTracingOptions = {}): TracingHandle {
	const env = options.env ?? process.env;
	const config = resolveTracingConfig(env);
	const enabled = options.enabled ?? config.enabled;

	if (!enabled) {
		return {
			enabled: false,
			sdk: null,
			shutdown: async () => {},
		};
	}

	const serviceName = options.serviceName ?? config.serviceName;
	const serviceVersion = options.serviceVersion ?? config.serviceVersion;
	const resource = defaultResource().merge(
		resourceFromAttributes({
			[ATTR_SERVICE_NAME]: serviceName,
			[ATTR_SERVICE_VERSION]: serviceVersion,
		}),
	);

	const sdk = new NodeSDK({
		resource,
		metricReaders: [],
		logRecordProcessors: [],
		...(options.spanProcessors
			? { spanProcessors: options.spanProcessors }
			: {
					traceExporter:
						options.traceExporter ??
						new OTLPTraceExporter({
							url: config.otlpTracesEndpoint,
							headers: config.otlpHeaders,
						}),
				}),
	});

	sdk.start();

	let shutdownPromise: Promise<void> | undefined;
	return {
		enabled: true,
		sdk,
		shutdown: async () => {
			shutdownPromise ??= sdk.shutdown().finally(() => {
				trace.disable();
				context.disable();
				propagation.disable();
			});
			await shutdownPromise;
		},
	};
}

function extractUrlPath(rawUrl: string): string {
	const queryIndex = rawUrl.indexOf("?");
	return queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex);
}

function extractServerAddress(rpcUrl?: string): string | undefined {
	if (!rpcUrl) return undefined;
	try {
		return new URL(rpcUrl).hostname;
	} catch {
		return undefined;
	}
}

function toErrorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

export function registerFastifyTracing(
	app: FastifyInstance,
	options: FastifyTracingOptions = {},
): void {
	const tracerName = options.tracerName ?? TRACER_NAME;
	const requestSpans = new WeakMap<FastifyRequest, Span>();

	const finishRequestSpan = (
		request: FastifyRequest,
		statusCode?: number,
	): void => {
		const span = requestSpans.get(request);
		if (!span) return;
		requestSpans.delete(request);

		const route = request.routeOptions?.url;
		if (route) {
			span.setAttribute(ATTR_HTTP_ROUTE, route);
			span.updateName(`${request.method} ${route}`);
		}
		if (statusCode !== undefined) {
			span.setAttribute(ATTR_HTTP_RESPONSE_STATUS_CODE, statusCode);
			if (statusCode >= 500) {
				span.setStatus({
					code: SpanStatusCode.ERROR,
					message: `HTTP ${statusCode}`,
				});
			}
		}
		span.end();
	};

	app.addHook("onRequest", (request, _reply, done) => {
		const tracer = getTracer(tracerName);
		const parentContext = propagation.extract(
			context.active(),
			request.headers,
		);
		const urlPath = extractUrlPath(request.url);
		const route = request.routeOptions?.url;
		const spanName = `${request.method} ${route ?? urlPath}`;
		const attributes: Attributes = {
			[ATTR_HTTP_REQUEST_METHOD]: request.method,
			[ATTR_URL_PATH]: urlPath,
			[ATTR_URL_FULL]: request.url,
			"http.request.id": String(request.id),
		};
		if (route) {
			attributes[ATTR_HTTP_ROUTE] = route;
		}

		const span = tracer.startSpan(
			spanName,
			{ kind: SpanKind.SERVER, attributes },
			parentContext,
		);
		requestSpans.set(request, span);
		request.raw.once("close", () => {
			finishRequestSpan(request);
		});

		const spanContext = trace.setSpan(parentContext, span);
		context.with(spanContext, () => {
			done();
		});
	});

	app.addHook("onError", async (request, _reply, error) => {
		const span = requestSpans.get(request);
		if (!span) return;
		span.recordException(error);
		span.setStatus({
			code: SpanStatusCode.ERROR,
			message: toErrorMessage(error),
		});
	});

	app.addHook("onResponse", async (request, reply) => {
		finishRequestSpan(request, reply.statusCode);
	});
}

export function instrumentSorobanRpc<T extends object>(
	rpcClient: T,
	options: SorobanRpcTracingOptions = {},
): T {
	const tracerName = options.tracerName ?? TRACER_NAME;
	const serverAddress = extractServerAddress(options.rpcUrl);

	return new Proxy(rpcClient, {
		get(target, prop, receiver) {
			const value = Reflect.get(target, prop, receiver);
			if (typeof prop !== "string" || typeof value !== "function") {
				return value;
			}
			if (!SOROBAN_RPC_METHODS.has(prop)) {
				return value.bind(target);
			}

			return (...args: unknown[]) => {
				const tracer = getTracer(tracerName);
				const attributes: Attributes = {
					"rpc.system": "jsonrpc",
					"rpc.service": "soroban-rpc",
					"rpc.method": prop,
				};
				if (options.rpcUrl) {
					attributes[ATTR_URL_FULL] = options.rpcUrl;
				}
				if (serverAddress) {
					attributes[ATTR_SERVER_ADDRESS] = serverAddress;
				}
				if (options.network) {
					attributes["stellar.network"] = options.network;
				}

				return tracer.startActiveSpan(
					`soroban.rpc.${prop}`,
					{ kind: SpanKind.CLIENT, attributes },
					async (span) => {
						const startedAt = performance.now();
						try {
							const result = await value.apply(target, args);
							span.setStatus({ code: SpanStatusCode.OK });
							return result;
						} catch (error) {
							span.recordException(
								error instanceof Error ? error : new Error(String(error)),
							);
							span.setStatus({
								code: SpanStatusCode.ERROR,
								message: toErrorMessage(error),
							});
							throw error;
						} finally {
							const latencyMs = Number(
								(performance.now() - startedAt).toFixed(3),
							);
							span.setAttribute("soroban.rpc.latency_ms", latencyMs);
							span.end();
						}
					},
				);
			};
		},
	});
}

export async function withSpan<T>(
	name: string,
	attributes: Attributes,
	fn: (span: Span) => Promise<T>,
	tracerName: string = TRACER_NAME,
): Promise<T> {
	const tracer = getTracer(tracerName);
	return tracer.startActiveSpan(name, { attributes }, async (span) => {
		try {
			const result = await fn(span);
			span.setStatus({ code: SpanStatusCode.OK });
			return result;
		} catch (error) {
			span.recordException(
				error instanceof Error ? error : new Error(String(error)),
			);
			span.setStatus({
				code: SpanStatusCode.ERROR,
				message: toErrorMessage(error),
			});
			throw error;
		} finally {
			span.end();
		}
	});
}
