import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { proxy } from "../../proxy";

const settings = vi.hoisted(() => ({
  orders: ["parcel-test"],
  call: true,
  landing: false,
  max_calls_per_hour: 2,
  max_visitors: 2,
  url_file: ".data/test-url.txt",
}));

vi.mock("../../src/public/config", () => ({
  readPublicConfig: () => settings,
}));

function request(
  path: string,
  init: { method?: string; headers?: Record<string, string> } = {},
) {
  return proxy(
    new NextRequest(`http://internal${path}`, {
      ...init,
      headers: {
        host: "127.0.0.1:3106",
        "cf-connecting-ip": "1.2.3.4",
        ...init.headers,
      },
    }),
  );
}

beforeEach(() => {
  settings.call = true;
  settings.landing = false;
});

it("allows the public pages, pooled APIs, landing read and assets", () => {
  for (const path of [
    "/try",
    "/call/parcel-test",
    "/chat/parcel-test",
    "/api/chat/parcel-test",
    "/api/call/sample/example",
    "/api/public/qr",
    "/api/replay/latest",
    "/_next/static/chunk.js",
    "/favicon.ico",
  ]) {
    expect(
      request(path).headers.get("x-middleware-request-x-redah-public"),
      path,
    ).toBe("1");
  }
  for (const path of [
    "/api/call/parcel-test/answer",
    "/api/chat/parcel-test/voice",
  ]) {
    expect(request(path, { method: "POST" }).status, path).toBe(200);
  }
});

const readOnlyPaths = [
  "/built",
  "/sources",
  "/exercise",
  "/evals",
  "/deck",
  "/icon",
  "/apple-icon",
  "/opengraph-image",
  "/favicon.ico",
];

it.each(readOnlyPaths)("allows public GET and HEAD for %s", (path) => {
  for (const method of ["GET", "HEAD"]) {
    const response = request(path, { method });
    expect(response.headers.get("x-middleware-request-x-redah-public")).toBe(
      "1",
    );
  }
});

it.each(readOnlyPaths)(
  "blocks public POST to %s with an empty 404",
  async (path) => {
    const response = request(path, { method: "POST" });
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
  },
);

it("blocks controls, other orders and private reads with an empty 404", async () => {
  for (const path of [
    "/ops",
    "/stage",
    "/seller/demo",
    "/rider",
    "/api/compile",
    "/api/demo-reset",
    "/api/playbooks/approve",
    "/chat/other",
    "/api/call/other/session",
    "/api/replay/hours",
    "/chat/parcel-test%2Fother",
    "/api/publicity/qr",
  ]) {
    const denied = request(path);
    expect(denied.status, path).toBe(404);
    expect(await denied.text(), path).toBe("");
  }
  settings.call = false;
  expect(request("/call/parcel-test").status).toBe(404);
  expect(
    request("/api/call/parcel-test/session", { method: "POST" }).status,
  ).toBe(404);
});

it("uses the forwarded host for classification and strips the incoming marker", () => {
  const local = proxy(
    new NextRequest("https://public.example/ops", {
      headers: {
        host: "public.example",
        "x-forwarded-host": "192.168.0.7:3106",
        "x-redah-public": "1",
      },
    }),
  );
  expect(local.status).toBe(200);
  expect(local.headers.has("x-middleware-request-x-redah-public")).toBe(false);
  expect(request("/ops", { headers: { "cf-connecting-ip": "" } }).status).toBe(
    404,
  );
  const publicHost = proxy(
    new NextRequest("http://localhost/ops", {
      headers: { host: "127.0.0.1", "x-forwarded-host": "public.example" },
    }),
  );
  expect(publicHost.status).toBe(404);
});

it("redirects using the tunnel origin until landing is enabled", () => {
  const init = {
    headers: {
      "x-forwarded-proto": "https",
      "x-forwarded-host": "public.example",
    },
  };
  const redirect = request("/", init);
  expect(redirect.status).toBe(307);
  expect(redirect.headers.get("location")).toBe("https://public.example/try");
  settings.landing = true;
  expect(
    request("/", init).headers.get("x-middleware-request-x-redah-public"),
  ).toBe("1");
});

it("caps public call sessions over a rolling hour and excludes local calls", () => {
  const clock = vi.spyOn(performance, "now").mockReturnValue(0);
  const path = "/api/call/parcel-test/session";
  const post = { method: "POST" };
  try {
    expect(
      proxy(
        new NextRequest(`http://localhost${path}`, {
          ...post,
          headers: { host: "localhost" },
        }),
      ).status,
    ).toBe(200);
    expect(request(path, post).status).toBe(200);
    clock.mockReturnValue(1);
    expect(request(path, post).status).toBe(200);
    expect(request(path, post).status).toBe(429);
    clock.mockReturnValue(60 * 60 * 1000);
    expect(request(path, post).status).toBe(200);
    expect(request(path, post).status).toBe(429);
  } finally {
    clock.mockRestore();
  }
});

it("issues a private visitor cookie and forwards it on the first HTTPS visit", () => {
  const response = request("/try", {
    headers: { "x-forwarded-proto": "https" },
  });
  const cookie = response.cookies.get("redah_try");
  expect(cookie).toMatchObject({ path: "/try", httpOnly: true, secure: true });
  expect(response.headers.get("x-middleware-request-cookie")).toContain(
    `redah_try=${cookie?.value}`,
  );
  expect(
    request("/try", {
      headers: { cookie: `redah_try=${cookie?.value}` },
    }).cookies.has("redah_try"),
  ).toBe(false);
});

it("passes public requests in the scripted open copy", () => {
  vi.stubEnv("REDAH_PUBLIC_OPEN", "1");
  try {
    const result = request("/ops", { headers: { "x-redah-public": "1" } });
    expect(result.status).toBe(200);
    expect(result.headers.has("x-middleware-request-x-redah-public")).toBe(
      false,
    );
  } finally {
    vi.unstubAllEnvs();
  }
});
