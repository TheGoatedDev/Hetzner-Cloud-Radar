/**
 * Turso's load balancer closes idle sockets, and Bun reuses them without
 * retrying, so every few ticks a query fails with ECONNRESET. A fresh
 * connection per request costs one TLS handshake, which is fine at a 5s tick.
 */
export const freshConnectionFetch = (
    input: RequestInfo | URL,
    init?: RequestInit,
): Promise<Response> => fetch(input, { ...init, keepalive: false });
