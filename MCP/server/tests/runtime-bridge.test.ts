import test from "node:test";
import assert from "node:assert/strict";
import {
  authorizationRejection,
  bridgeTokenRejection,
  createRuntimeHttpServer,
  fingerprintBridgeToken,
  generateBridgeToken,
  isLoopback,
  parseRuntimeManifest,
  RuntimeBridge
} from "../src/runtime-bridge.js";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

// Токен генерируется заново для каждого запуска тестов: общий токен в исходниках отсутствует.
const token = generateBridgeToken();

async function startServer(bridge: RuntimeBridge, expectedToken: string): Promise<{ server: Server; base: string }> {
  const server = createRuntimeHttpServer(bridge, expectedToken);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${address.port}` };
}

async function stopServer(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

const manifest = {
  game: "dota2",
  tools: [
    { name: "ping", description: "Ping runtime", params: [] },
    { name: "get_entities", description: "Get entities", params: [
      { name: "indexes", type: "number[]", description: "Entity indexes" },
      { name: "filter", type: "string?", description: "Optional filter" }
    ] },
    { name: "reload_scripts", description: "Reload local scripts", params: [] }
  ]
};

test("generateBridgeToken produces unique cryptographically random tokens", () => {
  const first = generateBridgeToken();
  const second = generateBridgeToken();
  assert.equal(typeof first, "string");
  assert.ok(first.length >= 32, "токен должен содержать не менее 32 символов");
  assert.match(first, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(first, second);
});

test("fingerprintBridgeToken is deterministic and never reveals the token", () => {
  const fingerprint = fingerprintBridgeToken(token);
  assert.match(fingerprint, /^[0-9a-f]{64}$/);
  assert.equal(fingerprint, fingerprintBridgeToken(token));
  assert.notEqual(fingerprint, fingerprintBridgeToken(generateBridgeToken()));
  assert.ok(!fingerprint.includes(token));
  assert.ok(!fingerprint.includes(token.slice(0, 16)));
});

test("bridgeTokenRejection rejects missing, placeholder and compromised tokens and accepts a random one", () => {
  // Отсутствующий токен
  assert.notEqual(bridgeTokenRejection(undefined), null);
  assert.notEqual(bridgeTokenRejection(null), null);
  assert.notEqual(bridgeTokenRejection(""), null);
  assert.notEqual(bridgeTokenRejection("   "), null);
  // Заглушка и слишком короткое значение
  assert.notEqual(bridgeTokenRejection(`REPLACE_WITH_${generateBridgeToken()}`), null);
  assert.notEqual(bridgeTokenRejection(token.slice(0, 31)), null);
  // Пробелы и непечатные символы внутри значения (внешние пробелы сервер срезает намеренно)
  assert.notEqual(bridgeTokenRejection(`${token} ${token}`), null);
  assert.notEqual(bridgeTokenRejection(`${token.slice(0, 10)}\t${token.slice(10)}`), null);
  assert.notEqual(bridgeTokenRejection(`${token.slice(0, 10)}\n${token.slice(10)}`), null);
  // Корректный случайный токен
  assert.equal(bridgeTokenRejection(token), null);
  assert.equal(bridgeTokenRejection(`  ${token}  `), null);
});

test("authorizationRejection accepts only the exact bearer token", () => {
  // Отсутствующий заголовок
  assert.notEqual(authorizationRejection(undefined, token), null);
  assert.notEqual(authorizationRejection("", token), null);
  // Неверная схема авторизации
  assert.notEqual(authorizationRejection(`Basic ${token}`, token), null);
  assert.notEqual(authorizationRejection(`Bearer`, token), null);
  // Неправильный токен той же длины и другой длины
  assert.notEqual(authorizationRejection(`Bearer ${generateBridgeToken()}`, token), null);
  assert.notEqual(authorizationRejection(`Bearer ${token}x`, token), null);
  assert.notEqual(authorizationRejection(`Bearer ${token.slice(0, -1)}`, token), null);
  // Корректный случайный токен
  assert.equal(authorizationRejection(`Bearer ${token}`, token), null);
});

test("isLoopback accepts only loopback addresses", () => {
  assert.equal(isLoopback("127.0.0.1"), true);
  assert.equal(isLoopback("::1"), true);
  assert.equal(isLoopback("::ffff:127.0.0.1"), true);
  assert.equal(isLoopback("192.168.1.5"), false);
  assert.equal(isLoopback("10.0.0.1"), false);
  assert.equal(isLoopback("0.0.0.0"), false);
  assert.equal(isLoopback("::ffff:192.168.1.5"), false);
});

test("HTTP bridge returns 401 for missing or wrong tokens and 200 for the correct token", async () => {
  const bridge = new RuntimeBridge();
  const { server, base } = await startServer(bridge, token);
  try {
    // Отсутствующий токен
    const missing = await fetch(`${base}/status`);
    assert.equal(missing.status, 401);

    // Неправильный токен
    const wrong = await fetch(`${base}/status`, {
      headers: { Authorization: `Bearer ${generateBridgeToken()}` }
    });
    assert.equal(wrong.status, 401);

    // Неверная схема
    const badScheme = await fetch(`${base}/status`, {
      headers: { Authorization: `Basic ${token}` }
    });
    assert.equal(badScheme.status, 401);

    // Неправильный токен на запись
    const deniedRegister = await fetch(`${base}/register`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}x`, "Content-Type": "application/json" },
      body: JSON.stringify(manifest)
    });
    assert.equal(deniedRegister.status, 401);

    // Корректный случайный токен
    const ok = await fetch(`${base}/status`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(ok.status, 200);
  } finally {
    await stopServer(server);
  }
});

test("HTTP bridge with one installation token rejects another installation's token", async () => {
  const bridge = new RuntimeBridge();
  const installationToken = generateBridgeToken();
  const { server, base } = await startServer(bridge, installationToken);
  try {
    const foreign = await fetch(`${base}/status`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(foreign.status, 401);
    const own = await fetch(`${base}/status`, {
      headers: { Authorization: `Bearer ${installationToken}` }
    });
    assert.equal(own.status, 200);
  } finally {
    await stopServer(server);
  }
});

test("manifest parser accepts qMCP-style tuples and Melonity reserved reload tool", () => {
  const parsed = parseRuntimeManifest({
    game: "dota2",
    tools: [
      { name: "get_entities", description: "Read entities", params: [["indexes", "number[]", "Entity indexes"]] },
      { name: "reload_scripts", description: "Reload", params: [] },
      { name: "bridge_status", description: "Reserved", params: [] },
      { name: "bad name", description: "Invalid", params: [] }
    ]
  });
  assert.deepEqual(parsed.accepted.map((item) => item.name), ["get_entities", "reload_scripts"]);
  assert.equal(parsed.accepted[0].params[0].type, "number[]");
  assert.equal(parsed.rejected.length, 2);
});

test("runtime dispatch queues a command and resolves it with the result endpoint contract", async () => {
  const bridge = new RuntimeBridge();
  bridge.registerManifest("dota2", parseRuntimeManifest(manifest).accepted);
  const resultPromise = bridge.dispatch("ping", {});
  const batch = bridge.poll("dota2");
  assert.equal(batch.registered, true);
  assert.equal(batch.commands.length, 1);
  assert.equal(batch.commands[0].method, "ping");
  assert.equal(bridge.complete(batch.commands[0].id, true, { alive: true }), true);
  assert.deepEqual(await resultPromise, { alive: true });
});

test("runtime command times out and is removed from the queue", async () => {
  const bridge = new RuntimeBridge();
  bridge.registerManifest("dota2", []);
  await assert.rejects(bridge.dispatch("slow_call", {}, 0.1), /timed out/);
  assert.equal(bridge.poll("dota2").commands.length, 0);
});

test("reload_scripts waits for the runtime manifest to register again", async () => {
  const bridge = new RuntimeBridge();
  const tools = parseRuntimeManifest(manifest).accepted;
  bridge.registerManifest("dota2", tools);
  const reload = bridge.reloadScripts();
  const command = bridge.poll("dota2").commands[0];
  assert.equal(command.method, "reload_scripts");
  bridge.complete(command.id, true, { reloading: true });
  setTimeout(() => bridge.registerManifest("dota2", tools), 20);
  const result = await reload;
  assert.equal(result.ok, true);
  assert.ok(Array.isArray(result.tools));
});

test("HTTP bridge authenticates local requests and supports register, poll, result, and status", async () => {
  const bridge = new RuntimeBridge();
  const server = createRuntimeHttpServer(bridge, token);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${address.port}`;
  const auth = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  try {
    const denied = await fetch(`${base}/status`);
    assert.equal(denied.status, 401);

    const registered = await fetch(`${base}/register`, {
      method: "POST", headers: auth, body: JSON.stringify(manifest)
    });
    assert.equal(registered.status, 200);
    const registeredBody = await registered.json() as { ok: boolean; accepted: string[] };
    assert.equal(registeredBody.ok, true);
    assert.ok(registeredBody.accepted.includes("ping"));

    const pending = bridge.dispatch("ping", {});
    const polled = await fetch(`${base}/poll?game=dota2`, { headers: auth });
    const pollBody = await polled.json() as { commands: Array<{ id: number; method: string }> };
    assert.equal(pollBody.commands[0].method, "ping");

    const result = await fetch(`${base}/result`, {
      method: "POST", headers: auth,
      body: JSON.stringify({ id: pollBody.commands[0].id, ok: true, result: { alive: true } })
    });
    assert.equal(result.status, 200);
    assert.deepEqual(await pending, { alive: true });

    const status = await fetch(`${base}/status`, { headers: auth });
    assert.equal(status.status, 200);
    const statusBody = await status.json() as { online: boolean; game: string };
    assert.equal(statusBody.online, true);
    assert.equal(statusBody.game, "dota2");
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test("browser-origin requests are rejected even with a valid token", async () => {
  const bridge = new RuntimeBridge();
  const { server, base } = await startServer(bridge, token);
  try {
    const response = await fetch(`${base}/status`, {
      headers: { Authorization: `Bearer ${token}`, Origin: "http://example.test" }
    });
    assert.equal(response.status, 403);
  } finally {
    await stopServer(server);
  }
});
