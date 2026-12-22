import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ERROR_STATUSES, errorResponseSchema, registerErrorResponses } from "./apiErrors.js";
import Fastify from "fastify";

describe("shared error responses (#342)", () => {
  it("documents the { error, message, requestId } body for every error status", () => {
    const schema = errorResponseSchema as { required: string[]; properties: Record<string, unknown> };
    assert.deepEqual(schema.required.sort(), ["error", "message", "requestId"].sort());
    assert.ok(schema.properties.error && schema.properties.message && schema.properties.requestId);
  });

  it("attaches documented error responses to every registered route", async () => {
    const app = Fastify();
    registerErrorResponses(app);
    app.get("/ping", async () => ({ ok: true }));
    app.post("/echo", { schema: { body: { type: "object" } } }, async (request, reply) => reply.send(request.body));
    await app.ready();

    const cases = [
      { url: "/ping", method: "GET" as const },
      { url: "/echo", method: "POST" as const },
    ];
    for (const { url, method } of cases) {
      const route = app.findRoute(url, method);
      const response = route.schema.response as Record<string, unknown>;
      for (const status of ERROR_STATUSES) {
        assert.ok(response[String(status)], `route ${url} documents ${status}`);
      }
      assert.ok(response["2xx"], `route ${url} keeps success serialization permissive`);
    }
    await app.close();
  });
});
