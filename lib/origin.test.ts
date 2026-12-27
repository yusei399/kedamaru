import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "./db";
import { actionOrigin } from "./origin";

vi.mock("./db", () => ({ env: vi.fn() }));

function request(origin?: string, host?: string) {
  const headers = new Headers();
  if (origin) headers.set("origin", origin);
  if (host) headers.set("host", host);
  return new Request("https://store.example/api/checkout", { method: "POST", headers });
}

function bindings(config: { SITE_ORIGIN?: string; DEMO_MODE?: string }) {
  vi.mocked(env).mockReturnValue({ ...config, DB: {} as D1Database });
}

beforeEach(() => bindings({}));

describe("actionOrigin", () => {
  it("rejects requests with no browser Origin header", () => {
    expect(actionOrigin(request(undefined, "store.example"))).toBeNull();
  });

  it("uses only the configured origin in production", () => {
    bindings({ SITE_ORIGIN: "https://shop.example" });
    expect(actionOrigin(request("https://shop.example", "proxy.example"))).toBe("https://shop.example");
    expect(actionOrigin(request("https://other.example", "shop.example"))).toBeNull();
  });

  it("rejects a loopback origin outside demo mode when the site origin is unset", () => {
    expect(actionOrigin(request("http://localhost:3000", "localhost:3000"))).toBeNull();
  });

  it.each([
    ["http://localhost:3000", "localhost:3000"],
    ["http://127.0.0.1:3000", "127.0.0.1:3000"],
    ["http://[::1]:3000", "[::1]:3000"],
  ])("permits the matching loopback origin %s during development", (origin, host) => {
    bindings({ DEMO_MODE: "true" });
    expect(actionOrigin(request(origin, host))).toBe(origin);
  });

  it.each([
    ["http://localhost:3000", "localhost:3001"],
    ["https://other.example", "other.example"],
    ["null", "localhost:3000"],
  ])("rejects an unusable demo origin %s", (origin, host) => {
    bindings({ DEMO_MODE: "true" });
    expect(actionOrigin(request(origin, host))).toBeNull();
  });
});
