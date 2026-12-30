/**
 * Runtime Bridge Adapter - provides unified interface for HTTP and Embedded bridges
 */

import { EmbeddedBridge } from './embedded-bridge.js';
import type { RuntimeToolSpec } from './runtime-bridge.js';

export interface IBridgeAdapter {
  executeCommand(method: string, args?: Record<string, any>): Promise<any>;
  isOnline(): boolean;
  getRegisteredTools(): RuntimeToolSpec[];
  start(): void;
  stop(): void;
}

/**
 * Adapter for EmbeddedBridge to match RuntimeBridge interface
 */
export class EmbeddedBridgeAdapter implements IBridgeAdapter {
  private bridge: EmbeddedBridge;
  private registeredTools: RuntimeToolSpec[] = [];
  private online: boolean = false;
  private logs: string[] = [];
  public onToolsChanged?: (specs: RuntimeToolSpec[]) => void;

  constructor(
    bridgeScriptPath?: string,
    logPath?: string
  ) {
    this.bridge = new EmbeddedBridge(bridgeScriptPath, logPath);
  }

  public start(): void {
    this.bridge.startMonitoring();
    this.online = true;

    // Set default registered tools (these are always available)
    this.registeredTools = [
      {
        name: 'ping',
        description: 'Checks whether the Melonity bridge script is responding',
        params: []
      },
      {
        name: 'get_heroes',
        description: 'Returns visible runtime information for heroes',
        params: []
      },
      {
        name: 'get_entity_list',
        description: 'Returns game indexes for entities currently known to the Dota 2 client',
        params: [
          { name: 'class_name', type: 'string', description: 'Exact entity class name', optional: true }
        ]
      },
      {
        name: 'get_entities_name',
        description: 'Returns the unit name and class name for the requested entity indexes',
        params: [
          { name: 'indexes', type: 'number[]', description: 'Array of entity indexes', optional: false }
        ]
      },
      {
        name: 'get_entities_position',
        description: 'Returns absolute world positions for the requested entity indexes',
        params: [
          { name: 'indexes', type: 'number[]', description: 'Array of entity indexes', optional: false }
        ]
      },
      {
        name: 'reload_scripts',
        description: 'Reloads local Melonity scripts',
        params: []
      }
    ];

    this.logs.push(`[embedded-bridge-adapter] Started with ${this.registeredTools.length} tools`);
    console.error('[embedded-bridge-adapter] Started with', this.registeredTools.length, 'tools');

    // Notify about registered tools
    if (this.onToolsChanged) {
      this.onToolsChanged(this.registeredTools);
    }
  }

  public stop(): void {
    this.bridge.stopMonitoring();
    this.online = false;
  }

  public async executeCommand(method: string, args?: Record<string, any>): Promise<any> {
    if (!this.online) {
      throw new Error('Bridge is offline');
    }

    const result = await this.bridge.executeCommand(method, args, 15000);

    if (!result.ok) {
      throw new Error(result.error || 'Command failed');
    }

    return result.result;
  }

  public isOnline(): boolean {
    return this.online;
  }

  public getRegisteredTools(): RuntimeToolSpec[] {
    return this.registeredTools;
  }

  public getStatus(): any {
    return this.status();
  }

  /**
   * RuntimeBridge-compatible dispatch method
   */
  public async dispatch(method: string, args: Record<string, unknown>, timeoutSeconds: number = 15): Promise<any> {
    if (!this.online) {
      throw new Error('Bridge is offline');
    }

    const result = await this.bridge.executeCommand(method, args, timeoutSeconds * 1000);

    if (!result.ok) {
      throw new Error(result.error || 'Command failed');
    }

    return result.result;
  }

  /**
   * RuntimeBridge-compatible status method
   */
  public status(): any {
    const bridgeStatus = this.bridge.getStatus();
    return {
      online: this.online,
      registered: this.online,
      game: 'Dota 2',
      tools: this.registeredTools.map(t => t.name),
      pending: bridgeStatus.pendingCommands,
      mode: 'embedded',
      ...bridgeStatus
    };
  }

  /**
   * RuntimeBridge-compatible consumeLogs method
   */
  public consumeLogs(): string[] {
    const result = [...this.logs];
    this.logs = [];
    return result;
  }

  /**
   * RuntimeBridge-compatible reloadScripts method
   */
  public async reloadScripts(): Promise<{ success: boolean; message: string }> {
    try {
      const result = await this.dispatch('reload_scripts', {}, 10);
      return {
        success: true,
        message: 'Scripts reload triggered via embedded bridge'
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message: `Reload failed: ${msg}`
      };
    }
  }
}
