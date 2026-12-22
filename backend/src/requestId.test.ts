import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { REQUEST_ID_HEADER, generateRequestId, registerRequestId } from "./requestId.ts";

function buildApp() {
  const app = Fastify({ logger: false, genReqId: generateRequestId, requestIdHeader: REQUEST_ID_HEADER });
  registerRequestId(app);
  app.get("/echo-id", async (request) => ({ requestId: request.id }));
  return app;
}

test("every response includes an X-Request-Id header", async () => {
  const app = buildApp();
  await app.ready();
  try {
    const res = await app.inject({ method: "GET", url: "/echo-id" });
    assert.equal(res.statusCode, 200);
    const header = res.headers[REQUEST_ID_HEADER];
    assert.ok(typeof header === "string" && header.length > 0, "X-Request-Id header must be present");
    assert.equal(res.json().requestId, header);
  } finally {
    await app.close();
  }
});

test("a client-supplied X-Request-Id header is propagated", async () => {
  const app = buildApp();
  await app.ready();
  try {
    const incoming = "test-trace-id-123";
    const res = await app.inject({ method: "GET", url: "/echo-id", headers: { [REQUEST_ID_HEADER]: incoming } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers[REQUEST_ID_HEADER], incoming);
    assert.equal(res.json().requestId, incoming);
  } finally {
    await app.close();
  }
});
