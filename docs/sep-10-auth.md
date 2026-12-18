# SEP-10 Web Authentication

SEP-10 should be added as a challenge-response layer in front of backend routes
that need wallet identity. The backend creates a short-lived challenge transaction
for the requested `home_domain` and `web_auth_domain`, the wallet signs it, and the
backend verifies the signature and nonce before issuing a session token.

## Integration plan

1. Add `GET /v1/auth/challenge?account=...` and persist a single-use nonce with a
   short expiration.
2. Return a Stellar Web Authentication transaction using the configured network
   passphrase; never accept a client-supplied transaction envelope.
3. Add `POST /v1/auth/verify` to verify the signed transaction, account sequence,
   nonce, domain, and time bounds.
4. Store only a hashed session token and expose the authenticated account to route
   handlers through Fastify request decoration.
5. Keep metadata API-key authentication for service-to-service writes; SEP-10 is
   the wallet-facing identity mechanism, not a replacement for API keys.

The implementation should use the configured Stellar network and reject replayed,
expired, or cross-domain challenges. A follow-up implementation should add nonce
storage and route-level authorization without exposing signing secrets.
