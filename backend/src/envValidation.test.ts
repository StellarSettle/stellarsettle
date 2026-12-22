import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EnvValidationError, loadConfig, parseEnv } from "./envValidation.js";

const VALID_ENV: Record<string, string> = {
  STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
  STELLAR_CONTRACT_ID: "CDLZFC3SYJYDZT7K67VZ75D7KLCCUYSV7XAGT5O2I2KP6S6D6WA6EEEE",
  DATABASE_PATH: ":memory:",
};

describe("startup environment validation (#345)", () => {
  it("accepts a valid environment and applies defaults", () => {
    const config = parseEnv(VALID_ENV);
    assert.equal(config.STELLAR_RPC_URL, VALID_ENV.STELLAR_RPC_URL);
    assert.equal(config.STELLAR_CONTRACT_ID, VALID_ENV.STELLAR_CONTRACT_ID);
    assert.equal(config.PORT, 8787);
    assert.equal(config.POLL_INTERVAL_MS, 5000);
  });

  it("fails fast listing every missing required variable", () => {
    assert.throws(
      () => parseEnv({ DATABASE_PATH: ":memory:" }),
      (error: unknown) => {
        assert.ok(error instanceof EnvValidationError);
        assert.deepEqual(error.missing.sort(), ["STELLAR_CONTRACT_ID", "STELLAR_RPC_URL"]);
        assert.match(error.message, /Missing required environment variables: STELLAR_(CONTRACT_ID|RPC_URL)/);
        return true;
      },
    );
  });

  it("treats blank required variables as missing", () => {
    assert.throws(
      () => parseEnv({ ...VALID_ENV, STELLAR_CONTRACT_ID: "" }),
      (error: unknown) => {
        assert.ok(error instanceof EnvValidationError);
        assert.deepEqual(error.missing, ["STELLAR_CONTRACT_ID"]);
        return true;
      },
    );
  });

  it("reports invalid values separately from missing ones", () => {
    assert.throws(
      () => parseEnv({ ...VALID_ENV, STELLAR_RPC_URL: "not-a-url", PORT: "0" }),
      (error: unknown) => {
        assert.ok(error instanceof EnvValidationError);
        assert.equal(error.missing.length, 0);
        assert.ok(error.invalid.some((entry) => entry.startsWith("STELLAR_RPC_URL")));
        assert.ok(error.invalid.some((entry) => entry.startsWith("PORT")));
        return true;
      },
    );
  });

  it("loadConfig reports the failure message through the startup hook", () => {
    const reported: string[] = [];
    assert.throws(() =>
      loadConfig({}, (message) => {
        reported.push(message);
      }),
    );
    assert.equal(reported.length, 1);
    assert.match(reported[0] ?? "", /Missing required environment variables/);
  });
});
