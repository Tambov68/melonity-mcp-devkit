import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export type RuntimeParam = {
  name: string;
  type: string;
  description?: string;
  optional: boolean;
};

export type RuntimeToolSpec = {
  name: string;
  description: string;
  params: RuntimeParam[];
  timeout?: number;
};

export type RuntimeCommand = {
  id: number;
  method: string;
  args: Record<string, unknown>;
};

type WaitingCommand = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export type RuntimeLog = {
  timestamp?: number;
  level?: string;
  message?: string;
  data?: unknown;
};

/**
 * SHA-256 fingerprint of the bridge token that was shipped inside the v3.0.0
 * runtime bridge sample. Only the one-way hash is stored here; the raw value is
 * never kept in the repository. Matching value means the installation still uses
 * the published token, so the bridge must stay disabled.
 */
const COMPROMISED_TOKEN_SHA256 = new Set<string>([
  // Previously embedded in the Windows launchers. Never accept published defaults.
  "d2d80d96da27ce08eaaf144f1439ac68588fa12815e22bd6a235d535b87fc217",
  "9715d179dd14328ccb97df5dd005e0648e12bb58e8044bba9efe2e523d6e09a6"
]);

export const MIN_BRIDGE_TOKEN_LENGTH = 32;
export const MAX_BRIDGE_TOKEN_LENGTH = 256;
export const BRIDGE_TOKEN_PLACEHOLDER_PREFIX = "REPLACE_WITH";

// Допустимы только печатные ASCII-символы без пробелов.
const BRIDGE_TOKEN_PATTERN = /^[\x21-\x7e]+$/;
const BEARER_PATTERN = /^Bearer ([\x21-\x7e]+)$/;

/** Стабильный односторонний отпечаток токена: сравнение и распознавание выведенных токенов. */
export function fingerprintBridgeToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Создаёт новый криптографически случайный токен для отдельной установки (256 бит, base64url). */
export function generateBridgeToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Возвращает null, если установка может использовать токен, иначе краткую причину
 * отказа. Причина никогда не содержит сам токен, поэтому её безопасно писать в лог.
 */
export function bridgeTokenRejection(token: string | null | undefined): string | null {
  if (typeof token !== "string") return "MELONITY_BRIDGE_TOKEN is not set";
  const value = token.trim();
  if (!value) return "MELONITY_BRIDGE_TOKEN is empty";
  if (value.length < MIN_BRIDGE_TOKEN_LENGTH) {
    return `MELONITY_BRIDGE_TOKEN must be at least ${MIN_BRIDGE_TOKEN_LENGTH} characters long`;
  }
  if (value.length > MAX_BRIDGE_TOKEN_LENGTH) {
    return `MELONITY_BRIDGE_TOKEN must be at most ${MAX_BRIDGE_TOKEN_LENGTH} characters long`;
  }
  if (value.startsWith(BRIDGE_TOKEN_PLACEHOLDER_PREFIX)) {
    return "MELONITY_BRIDGE_TOKEN is still the example placeholder";
  }
  if (!BRIDGE_TOKEN_PATTERN.test(value)) {
    return "MELONITY_BRIDGE_TOKEN must use printable ASCII characters without spaces";
  }
  if (COMPROMISED_TOKEN_SHA256.has(fingerprintBridgeToken(value))) {
    return "MELONITY_BRIDGE_TOKEN is the retired shared token; generate a new per-installation token";
  }
  return null;
}

const NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const TYPE_ALIASES: Record<string, string> = {
  str: "string", int: "integer", float: "number", bool: "boolean",
  table: "object", list: "array"
};
const BASE_TYPES = new Set(["string", "number", "integer", "boolean", "object", "array", "any"]);
const MAX_TOOLS = 128;
const MAX_PARAMS = 32;
const MAX_LOGS = 500;
const POLL_BATCH = 8;
const OFFLINE_AFTER_MS = 4_000;
const RESERVED_TOOLS = new Set([
  "bridge_status", "consume_logs", "reload_scripts",
  "search_melonity_docs", "get_melonity_doc", "search_official_melonity_template",
  "get_melonity_api_declaration", "inspect_melonity_project", "search_melonity_project",
  "read_melonity_project_file", "check_melonity_types", "validate_melonity_api_usage",
  "diagnose_melonity_error"
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseParam(raw: unknown, index: number): RuntimeParam {
  let value: Record<string, unknown>;
  if (Array.isArray(raw)) {
    value = { name: raw[0], type: raw[1], description: raw[2] };
  } else if (isRecord(raw)) {
    value = raw;
  } else {
    throw new Error(`param #${index}: expected an object or tuple`);
  }

  const name = value.name;
  if (typeof name !== "string" || !NAME_PATTERN.test(name)) {
    throw new Error(`invalid parameter name at #${index}`);
  }
  const declared = typeof value.type === "string" ? value.type.trim().toLowerCase() : "any";
  const optional = declared.endsWith("?");
  const rawType = optional ? declared.slice(0, -1) : declared;
  const isArray = rawType.endsWith("[]");
  const rawItemType = isArray ? rawType.slice(0, -2) : rawType;
  const itemType = TYPE_ALIASES[rawItemType] ?? rawItemType;
  const type = isArray ? `${itemType}[]` : itemType;
  if (!BASE_TYPES.has(itemType)) throw new Error(`unsupported type '${declared}' for ${name}`);
  if (isArray && itemType === "array") throw new Error(`nested arrays are not supported for ${name}`);

  const description = typeof value.description === "string" ? value.description.slice(0, 500) : undefined;
  return { name, type, description, optional };
}

export function parseRuntimeManifest(input: unknown): {
  game: "dota2";
  accepted: RuntimeToolSpec[];
  rejected: Array<{ name: string; error: string }>;
} {
  if (!isRecord(input) || input.game !== "dota2" || !Array.isArray(input.tools)) {
    throw new Error("expected a Dota 2 manifest: { game: 'dota2', tools: [...] }");
  }
  if (input.tools.length > MAX_TOOLS) throw new Error(`manifest exceeds ${MAX_TOOLS} tools`);

  const accepted: RuntimeToolSpec[] = [];
  const rejected: Array<{ name: string; error: string }> = [];
  const names = new Set<string>();

  input.tools.forEach((raw, index) => {
    const displayName = isRecord(raw) && typeof raw.name === "string" ? raw.name : `#${index + 1}`;
    try {
      if (!isRecord(raw)) throw new Error("tool must be an object");
      const name = raw.name;
      const description = raw.description;
      if (typeof name !== "string" || !NAME_PATTERN.test(name)) throw new Error("invalid tool name");
      if (RESERVED_TOOLS.has(name) && name !== "reload_scripts") throw new Error("tool name is reserved by the MCP server");
      if (names.has(name)) throw new Error("duplicate tool name");
      if (typeof description !== "string" || !description.trim()) throw new Error("description is required");
      const paramsRaw = raw.params === undefined ? [] : raw.params;
      if (!Array.isArray(paramsRaw) || paramsRaw.length > MAX_PARAMS) throw new Error(`params must be an array of at most ${MAX_PARAMS} entries`);
      const params = paramsRaw.map((param, paramIndex) => parseParam(param, paramIndex + 1));
      if (new Set(params.map((param) => param.name)).size !== params.length) throw new Error("duplicate parameter names");
      const timeoutRaw = raw.timeout;
      if (timeoutRaw !== undefined && (typeof timeoutRaw !== "number" || !Number.isFinite(timeoutRaw) || timeoutRaw < 0.1 || timeoutRaw > 120)) {
        throw new Error("timeout must be between 0.1 and 120 seconds");
      }
      names.add(name);
      accepted.push({ name, description: description.trim().slice(0, 2_000), params, timeout: typeof timeoutRaw === "number" ? timeoutRaw : undefined });
    } catch (error) {
      rejected.push({ name: displayName, error: error instanceof Error ? error.message : String(error) });
    }
  });

  return { game: "dota2", accepted, rejected };
}

export class RuntimeBridge {
  private nextId = 1;
  private pending: RuntimeCommand[] = [];
  private waiting = new Map<number, WaitingCommand>();
  private lastSeenAt = 0;
  private currentGame: string | null = null;
  private registered = false;
  private reloadStartedAt = 0;
  private registrationEpoch = 0;
  private registrationWaiters = new Set<() => void>();
  private tools: RuntimeToolSpec[] = [];
  private logs: RuntimeLog[] = [];
  onToolsChanged: (tools: RuntimeToolSpec[]) => void = () => {};

  get online(): boolean {
    return this.lastSeenAt > 0 && Date.now() - this.lastSeenAt < OFFLINE_AFTER_MS;
  }

  get reloading(): boolean {
    return this.reloadStartedAt > 0 && Date.now() - this.reloadStartedAt < 30_000;
  }

  status(): Record<string, unknown> {
    const seenAgo = this.lastSeenAt > 0 ? (Date.now() - this.lastSeenAt) / 1_000 : null;
    return {
      online: this.online,
      registered: this.registered,
      reloading: this.reloading,
      game: this.currentGame,
      seen_ago: seenAgo === null ? null : Math.round(seenAgo * 100) / 100,
      queued: this.pending.length,
      waiting: this.waiting.size,
      tools: this.tools.map((tool) => tool.name).sort()
    };
  }

  private touch(game: unknown): void {
    if (game !== "dota2") throw new Error("unknown game; expected 'dota2'");
    this.currentGame = "dota2";
    this.lastSeenAt = Date.now();
  }

  registerManifest(game: unknown, tools: RuntimeToolSpec[]): number {
    this.touch(game);
    this.tools = tools;
    this.registered = true;
    this.registrationEpoch += 1;
    const stranded = this.flushPending("runtime manifest refreshed");
    this.onToolsChanged([...tools]);
    for (const resolve of this.registrationWaiters) resolve();
    this.registrationWaiters.clear();
    return stranded;
  }

  poll(game: unknown): { registered: boolean; commands: RuntimeCommand[] } {
    this.touch(game);
    const commands = this.pending.splice(0, POLL_BATCH);
    return { registered: this.registered, commands };
  }

  dispatch(method: string, args: Record<string, unknown>, timeoutSeconds = 10): Promise<unknown> {
    if (!this.online) return Promise.reject(new Error("Melonity runtime is offline; load the bridge script in Dota 2."));
    if (!NAME_PATTERN.test(method)) return Promise.reject(new Error("invalid runtime method name"));
    if (this.waiting.size >= 64) return Promise.reject(new Error("runtime command queue is full"));

    const id = this.nextId++;
    const command: RuntimeCommand = { id, method, args };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const waiting = this.waiting.get(id);
        if (!waiting) return;
        this.waiting.delete(id);
        this.pending = this.pending.filter((item) => item.id !== id);
        reject(new Error(`Melonity runtime timed out after ${timeoutSeconds}s: ${method}`));
      }, timeoutSeconds * 1_000);
      this.waiting.set(id, { resolve, reject, timer });
      this.pending.push(command);
    });
  }

  complete(id: number, ok: boolean, result?: unknown, error?: string): boolean {
    const waiting = this.waiting.get(id);
    if (!waiting) return false;
    this.waiting.delete(id);
    clearTimeout(waiting.timer);
    if (ok) waiting.resolve(result);
    else waiting.reject(new Error(error || "Melonity runtime command failed"));
    return true;
  }

  flushPending(reason = "runtime restarted"): number {
    const waiting = [...this.waiting.values()];
    this.waiting.clear();
    this.pending = [];
    for (const item of waiting) {
      clearTimeout(item.timer);
      item.reject(new Error(reason));
    }
    return waiting.length;
  }

  addLog(entry: RuntimeLog): void {
    this.logs.push({
      timestamp: typeof entry.timestamp === "number" ? entry.timestamp : Date.now(),
      level: typeof entry.level === "string" ? entry.level.slice(0, 24) : "info",
      message: typeof entry.message === "string" ? entry.message.slice(0, 2_000) : "",
      data: entry.data
    });
    if (this.logs.length > MAX_LOGS) this.logs.splice(0, this.logs.length - MAX_LOGS);
  }

  consumeLogs(): RuntimeLog[] {
    const result = this.logs;
    this.logs = [];
    return result;
  }

  async reloadScripts(): Promise<Record<string, unknown>> {
    if (!this.online) throw new Error("Melonity runtime is offline; cannot reload scripts.");
    const before = this.registrationEpoch;
    this.reloadStartedAt = Date.now();
    try {
      await this.dispatch("reload_scripts", {}, 10);
      const reloaded = await this.waitForRegistration(before, 25_000);
      if (!reloaded) throw new Error("Melonity did not re-register within 25 seconds; inspect bridge_status and the client console.");
      return { ok: true, tools: this.tools.map((tool) => tool.name).sort(), logs: this.consumeLogs() };
    } finally {
      this.reloadStartedAt = 0;
    }
  }

  private waitForRegistration(previousEpoch: number, timeoutMs: number): Promise<boolean> {
    if (this.registrationEpoch > previousEpoch) return Promise.resolve(true);
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.registrationWaiters.delete(onRegistered);
        resolve(value);
      };
      const onRegistered = () => finish(this.registrationEpoch > previousEpoch);
      const timer = setTimeout(() => finish(this.registrationEpoch > previousEpoch), timeoutMs);
      this.registrationWaiters.add(onRegistered);
    });
  }
}

export function isLoopback(address: string | undefined): boolean {
  // Allow loopback and local machine IP for Melonity bridge
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1" || address === "192.168.243.215";
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  const data = JSON.stringify(body);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(data),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(data);
}

function authorized(request: IncomingMessage, token: string): boolean {
  return authorizationRejection(request.headers.authorization, token) === null;
}

/**
 * Проверяет заголовок Authorization против ожидаемого токена.
 * Возвращает null при успехе и краткую причину отказа без самого секрета.
 */
export function authorizationRejection(header: string | string[] | undefined, token: string): string | null {
  if (typeof header !== "string") return "missing Authorization header";
  const match = BEARER_PATTERN.exec(header);
  if (!match) return "expected 'Authorization: Bearer <token>'";
  const supplied = Buffer.from(fingerprintBridgeToken(match[1]), "hex");
  const expected = Buffer.from(fingerprintBridgeToken(token), "hex");
  // Сравниваем отпечатки одинаковой длины: timingSafeEqual не утекает ни длину, ни префикс секрета.
  return supplied.length === expected.length && timingSafeEqual(supplied, expected) ? null : "token mismatch";
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 1_000_000) throw new Error("request body exceeds 1 MB");
    chunks.push(buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) throw new Error("JSON body is required");
  return JSON.parse(raw) as unknown;
}

export function createRuntimeHttpServer(bridge: RuntimeBridge, token: string): Server {
  // Отказ при отсутствующем или недействительном токене: сервер не создаётся вовсе.
  const rejection = bridgeTokenRejection(token);
  if (rejection) throw new Error(`runtime bridge token rejected: ${rejection}`);
  const expectedToken = token.trim();

  return createServer(async (request, response) => {
    if (!isLoopback(request.socket.remoteAddress)) {
      sendJson(response, 403, { ok: false, error: "loopback clients only" });
      return;
    }
    if (request.headers.origin) {
      sendJson(response, 403, { ok: false, error: "browser-origin requests are not accepted" });
      return;
    }
    if (!authorized(request, expectedToken)) {
      sendJson(response, 401, { ok: false, error: "unauthorized" });
      return;
    }

    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    try {
      if (request.method === "POST" && url.pathname === "/register") {
        const payload = await readJson(request);
        const manifest = parseRuntimeManifest(payload);
        const stranded = bridge.registerManifest(manifest.game, manifest.accepted);
        sendJson(response, 200, {
          ok: true,
          accepted: manifest.accepted.map((tool) => tool.name),
          rejected: manifest.rejected,
          stranded
        });
        return;
      }
      if (request.method === "GET" && url.pathname === "/poll") {
        const result = bridge.poll(url.searchParams.get("game"));
        sendJson(response, 200, result);
        return;
      }
      if (request.method === "POST" && url.pathname === "/result") {
        const payload = await readJson(request);
        if (!isRecord(payload) || typeof payload.id !== "number" || !Number.isInteger(payload.id)) {
          sendJson(response, 400, { ok: false, error: "numeric id required" });
          return;
        }
        const known = bridge.complete(payload.id, payload.ok === true, payload.result, typeof payload.error === "string" ? payload.error : undefined);
        sendJson(response, known ? 200 : 404, { ok: known });
        return;
      }
      if (request.method === "POST" && url.pathname === "/add-log") {
        const payload = await readJson(request);
        if (!isRecord(payload)) {
          sendJson(response, 400, { ok: false, error: "log entry must be an object" });
          return;
        }
        bridge.addLog(payload as RuntimeLog);
        sendJson(response, 200, { ok: true });
        return;
      }
      if (request.method === "GET" && url.pathname === "/status") {
        sendJson(response, 200, bridge.status());
        return;
      }
      sendJson(response, 404, { ok: false, error: "not found" });
    } catch (error) {
      sendJson(response, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });
}
