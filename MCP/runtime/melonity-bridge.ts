/**
 * Melonity Runtime Bridge for the Melonity Script Developer MCP.
 *
 * Copy this file into the `src/` folder of the official Melonity template.
 * It uses only public declarations from the official template-custom-scripts repository.
 * The MCP server must be running on 127.0.0.1:14000 with the same bridge token.
 */

type BridgeJson = null | boolean | number | string | BridgeJson[] | { [key: string]: BridgeJson };
type BridgeArgs = { [key: string]: any };
type BridgeHandler = (args: BridgeArgs) => unknown;
type BridgeTool = {
  name: string;
  description: string;
  params: Array<{ name: string; type: string; description?: string }>;
  handler: BridgeHandler;
  timeout?: number;
  delivered?: () => void;
};
type BridgeCommand = { id: number; method: string; args?: BridgeArgs };
type BridgeResponse = { ok?: boolean; registered?: boolean; commands?: BridgeCommand[]; rejected?: unknown[] };

const MELONITY_MCP_BRIDGE_CONFIG = {
  baseUrl: "http://127.0.0.1:14000",
  // The bridge token is not stored in this file: see bridgeToken() below.
  pollIntervalMs: 1_000,
  requestTimeoutSeconds: 5,
  registerTimeoutMs: 10_000,
  registerRetryMs: 2_000,
  maxCommandsPerUpdate: 4
};

let MelonityMCPBridgeScript: ScriptDescription = {};

namespace melonityMCPBridge {
  const state = {
    lastPollAt: 0,
    polling: false,
    registering: false,
    registerStartedAt: 0,
    nextRegisterAt: 0,
    dirty: true,
    revision: 0,
    queue: [] as BridgeCommand[],
    tools: new Map<string, BridgeTool>(),
    order: [] as string[],
    stopped: false,
    // Последняя выведенная проблема с токеном: не засоряем консоль на каждом опросе.
    tokenWarning: "",
    // Признак того, что предупреждение об HTTP 401 уже выведено.
    unauthorizedWarned: false
  };

  // Токен не хранится в исходнике. Он вводится один раз в меню и сохраняется
  // локальной конфигурацией клиента Melonity (файл пользователя, не репозиторий).
  const TOKEN_MENU_PATH = ["Melonity MCP", "Runtime Bridge"];
  const tokenOption = Menu.AddInputBox(TOKEN_MENU_PATH, "Bridge token", "")
    .SetNameLocale("ru", "Токен моста")
    .SetTip("Same value as MELONITY_BRIDGE_TOKEN on the MCP server. Stored in the local Melonity config.", "en")
    .SetTip("То же значение, что MELONITY_BRIDGE_TOKEN на MCP-сервере. Хранится в локальной конфигурации Melonity.", "ru");

  function bridgeToken(): string {
    try {
      const value = tokenOption.GetValue();
      return typeof value === "string" ? value.trim() : "";
    } catch (error) {
      console.warn("[melonity-mcp] cannot read the bridge token from the menu", error);
      return "";
    }
  }

  function tokenProblem(token: string): string | null {
    if (!token) return "the bridge token is empty";
    if (token.startsWith("REPLACE_WITH")) return "the bridge token is still the example placeholder";
    if (token.length < 32) return "the bridge token must be at least 32 characters long";
    return null;
  }

  // Выводит предупреждение о токене один раз для каждой новой проблемы; сам токен не печатается.
  function warnTokenProblem(problem: string): void {
    if (state.tokenWarning === problem) return;
    state.tokenWarning = problem;
    console.warn(`[melonity-mcp] ${problem}; set it in the menu: ${TOKEN_MENU_PATH.join(" > ")} > Bridge token`);
  }

  function now(): number {
    return Date.now();
  }


  function send(
    method: string,
    path: string,
    payload?: unknown,
    onDone?: (body: BridgeResponse | null) => void,
    delivered?: () => void
  ): void {
    // Без корректного токена запросы не отправляются: сервер всё равно ответит 401.
    const token = bridgeToken();
    const problem = tokenProblem(token);
    if (problem) {
      warnTokenProblem(problem);
      if (onDone) onDone(null);
      return;
    }
    state.tokenWarning = "";
    try {
      HTTP.Request(MELONITY_MCP_BRIDGE_CONFIG.baseUrl, path, method, {
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Authorization": `Bearer ${token}`
        },
        data: payload === undefined ? undefined : JSON.stringify(payload),
        readTimeout: MELONITY_MCP_BRIDGE_CONFIG.requestTimeoutSeconds,
        writeTimeout: MELONITY_MCP_BRIDGE_CONFIG.requestTimeoutSeconds,
        onResolve: (connection: HTTPConnection) => {
          if (state.stopped) return;
          let body: BridgeResponse | null = null;
          try {
            if (connection.IsResolved()) {
              const status = connection.GetStatusCode();
              if (status === 401) {
                // Сервер отклонил токен: сообщаем один раз, значение токена не выводим.
                if (!state.unauthorizedWarned) {
                  state.unauthorizedWarned = true;
                  console.warn("[melonity-mcp] the MCP server rejected the bridge token (HTTP 401); check that it matches MELONITY_BRIDGE_TOKEN");
                }
              } else if (status === 200) {
                state.unauthorizedWarned = false;
                const raw = connection.GetBody();
                body = raw ? JSON.parse(raw) as BridgeResponse : {};
              }
            }
          } catch (error) {
            console.warn("[melonity-mcp] invalid HTTP response", error);
          }
          if (onDone) onDone(body);
          if (body?.ok === true && delivered) delivered();
        }
      });
    } catch (error) {
      if (onDone) onDone(null);
      console.warn(`[melonity-mcp] HTTP ${method} ${path} failed`, error);
    }
  }

  function log(level: string, message: string, data?: unknown): void {
    console.log(`[melonity-mcp] ${level}: ${message}`, data ?? "");
    send("POST", "/add-log", {
      timestamp: Date.now(),
      level,
      message,
      data: data ?? null
    });
  }

  function manifest(): { game: string; tools: Array<{ name: string; description: string; params: BridgeTool["params"]; timeout?: number }> } {
    const tools: Array<{ name: string; description: string; params: BridgeTool["params"]; timeout?: number }> = [];
    for (const name of state.order) {
      const entry = state.tools.get(name);
      if (!entry) continue;
      tools.push({
        name: entry.name,
        description: entry.description,
        params: entry.params,
        timeout: entry.timeout
      });
    }
    return { game: "dota2", tools };
  }

  function sendResult(id: number, ok: boolean, result?: unknown, error?: string, delivered?: () => void): void {
    send("POST", "/result", { id, ok, result: result ?? null, error: error ?? null }, undefined, delivered);
  }

  function execute(command: BridgeCommand): void {
    const entry = state.tools.get(command.method);
    if (!entry) {
      sendResult(command.id, false, null, `unknown method: ${command.method}`);
      return;
    }

    try {
      const result = entry.handler(command.args ?? {});
      sendResult(command.id, true, result, undefined, entry.delivered);
    } catch (error) {
      sendResult(command.id, false, null, error instanceof Error ? error.message : String(error));
    }
  }

  function sync(): void {
    const current = now();
    if (state.registering) {
      if (current - state.registerStartedAt <= MELONITY_MCP_BRIDGE_CONFIG.registerTimeoutMs) return;
      state.registering = false;
    }
    if (!state.dirty || current < state.nextRegisterAt) return;

    state.registering = true;
    state.registerStartedAt = current;
    state.nextRegisterAt = current + MELONITY_MCP_BRIDGE_CONFIG.registerRetryMs;
    const revision = state.revision;

    send("POST", "/register", manifest(), (body) => {
      state.registering = false;
      if (!body?.ok) return;
      if (revision === state.revision) state.dirty = false;
      if (body.rejected && body.rejected.length > 0) log("error", "MCP server rejected runtime tools", body.rejected);
    });
  }

  function poll(): void {
    const current = now();
    if (state.polling) {
      if (current - state.lastPollAt > MELONITY_MCP_BRIDGE_CONFIG.requestTimeoutSeconds * 1_000 + 1_000) {
        state.polling = false;
      }
      return;
    }
    if (current - state.lastPollAt < MELONITY_MCP_BRIDGE_CONFIG.pollIntervalMs) return;

    state.lastPollAt = current;
    state.polling = true;
    send("GET", "/poll?game=dota2", undefined, (body) => {
      state.polling = false;
      if (!body) return;
      if (body.registered === false) state.dirty = true;
      for (const command of body.commands ?? []) state.queue.push(command);
      sync();
    });
  }

  function process(): void {
    for (let index = 0; index < MELONITY_MCP_BRIDGE_CONFIG.maxCommandsPerUpdate; index += 1) {
      const command = state.queue.shift();
      if (!command) return;
      execute(command);
    }
  }

  function run(): void {
    if (state.stopped) return;
    sync();
    poll();
    process();
  }

  export function tool(
    name: string,
    description: string,
    params: BridgeTool["params"],
    handler: BridgeHandler,
    options?: { timeout?: number; delivered?: () => void }
  ): void {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) throw new Error(`Invalid MCP tool name: ${name}`);
    if (!description.trim()) throw new Error(`MCP tool ${name} requires a description`);
    if (!state.tools.has(name)) state.order.push(name);
    state.tools.set(name, {
      name,
      description,
      params,
      handler,
      timeout: options?.timeout,
      delivered: options?.delivered
    });
    state.revision += 1;
    state.dirty = true;
  }

  export function remove(name: string): void {
    if (!state.tools.has(name)) return;
    state.tools.delete(name);
    state.order = state.order.filter((item) => item !== name);
    state.revision += 1;
    state.dirty = true;
  }

  export function mcpLog(level: string, message: string, data?: unknown): void {
    log(level, message, data);
  }

  // Read-only runtime inspection tools, modelled on the qMCP Dota 2 bridge.
  tool(
    "get_entity_list",
    "Returns game indexes for entities currently known to the Dota 2 client. Optionally filter by the exact entity class name.",
    [{ name: "class_name", type: "string?", description: "Exact entity class name, for example C_DOTA_BaseNPC_Hero." }],
    (args) => EntitySystem.GetEntitiesList()
      .filter((entity) => !args.class_name || entity.GetClassName() === args.class_name)
      .map((entity) => entity.GetIndex())
  );

  tool(
    "get_entities_name",
    "Returns the unit name and class name for the requested entity indexes.",
    [{ name: "indexes", type: "number[]", description: "Array of entity indexes returned by get_entity_list." }],
    (args) => {
      const indexes = Array.isArray(args.indexes) ? args.indexes : [];
      const result: Array<{ index: number; name: string; class_name: string }> = [];
      for (const index of indexes) {
        if (typeof index !== "number" || !Number.isInteger(index)) continue;
        const entity = EntitySystem.GetByIndex<Entity>(index);
        if (!entity) continue;
        result.push({
          index,
          name: entity.IsNPC() ? entity.GetUnitName() : entity.GetEntityName(),
          class_name: entity.GetClassName()
        });
      }
      return result;
    }
  );

  tool(
    "get_entities_position",
    "Returns absolute world positions for the requested entity indexes.",
    [{ name: "indexes", type: "number[]", description: "Array of entity indexes returned by get_entity_list." }],
    (args) => {
      const indexes = Array.isArray(args.indexes) ? args.indexes : [];
      const result: Array<{ index: number; position: { x: number; y: number; z: number } }> = [];
      for (const index of indexes) {
        if (typeof index !== "number" || !Number.isInteger(index)) continue;
        const entity = EntitySystem.GetByIndex<Entity>(index);
        if (!entity) continue;
        const position = entity.GetAbsOrigin();
        result.push({ index, position: { x: position.x, y: position.y, z: position.z } });
      }
      return result;
    }
  );

  tool(
    "get_heroes",
    "Returns visible runtime information for heroes: index, unit name, team, level, alive/dormant state, health, mana, position, and whether the hero is local.",
    [],
    () => {
      const localHero = EntitySystem.GetLocalHero();
      return EntitySystem.GetHeroesList().map((hero) => {
        const position = hero.GetAbsOrigin();
        return {
          index: hero.GetIndex(),
          name: hero.GetUnitName(),
          team: hero.GetTeamNum(),
          level: hero.GetCurrentLevel(),
          alive: hero.IsAlive(),
          dormant: hero.IsDormant(),
          health: hero.GetHealth(),
          max_health: hero.GetMaxHealth(),
          mana: hero.GetMana(),
          max_mana: hero.GetMaxMana(),
          position: { x: position.x, y: position.y, z: position.z },
          is_local: hero.GetIndex() === (localHero ? localHero.GetIndex() : -1)
        };
      });
    }
  );

  tool(
    "ping",
    "Checks whether the Melonity bridge script is responding and returns the current time, game tick, and in-game state.",
    [],
    () => ({ alive: true, time: Math.floor(Date.now() / 1_000), tick: GameRules.GetTickCount(), in_game: Engine.IsInGame() })
  );

  tool(
    "reload_scripts",
    "Reloads local Melonity scripts after the MCP server confirms delivery of the response.",
    [],
    () => ({ reloading: true }),
    { delivered: () => {
      console.log("[melonity-mcp] reloading local scripts");
      Engine.ReloadScripts();
    } }
  );

  MelonityMCPBridgeScript.OnScriptLoad = () => {
    state.stopped = false;
    state.tokenWarning = "";
    state.unauthorizedWarned = false;
    const problem = tokenProblem(bridgeToken());
    if (problem) warnTokenProblem(problem);
    state.dirty = true;
    sync();
    console.log(`[melonity-mcp] loaded; registered tools: ${state.order.length}`);
  };

  MelonityMCPBridgeScript.OnScriptUnload = () => {
    state.stopped = true;
    state.queue = [];
    console.log("[melonity-mcp] unloaded");
  };

  MelonityMCPBridgeScript.OnUpdate = () => run();

  RegisterScript(MelonityMCPBridgeScript, "Melonity MCP Runtime Bridge");
}
