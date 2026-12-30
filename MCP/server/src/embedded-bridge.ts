/**
 * Embedded Bridge Module
 * Manages command embedding in melonity-bridge.js and reads results from melonity.log
 */

import * as fs from 'fs';
import * as path from 'path';
import { Tail } from 'tail';

interface EmbeddedCommand {
  id: string;
  method: string;
  args?: Record<string, any>;
}

interface CommandResult {
  id: string;
  ok: boolean;
  result?: any;
  error?: string;
}

export class EmbeddedBridge {
  private bridgeScriptPath: string;
  private logPath: string;
  private pendingCommands = new Map<string, {
    resolve: (result: CommandResult) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }>();
  private logTail: any = null;
  private commandCounter = 0;

  constructor(
    bridgeScriptPath: string = 'C:\\Melonity\\launcher_files\\melonity_dota2\\scripts\\melonity-bridge.js',
    logPath: string = 'C:\\Melonity\\launcher_files\\melonity_dota2\\melonity.log'
  ) {
    this.bridgeScriptPath = bridgeScriptPath;
    this.logPath = logPath;
  }

  /**
   * Start monitoring melonity.log for results
   */
  public startMonitoring(): void {
    if (this.logTail) return;

    try {
      this.logTail = new Tail(this.logPath, {
        fromBeginning: false,
        follow: true,
        useWatchFile: true
      });

      this.logTail.on('line', (line: string) => {
        this.processLogLine(line);
      });

      this.logTail.on('error', (error: Error) => {
        console.error('[embedded-bridge] Log tail error:', error);
      });

      console.error('[embedded-bridge] Started monitoring melonity.log');
    } catch (error) {
      console.error('[embedded-bridge] Failed to start log monitoring:', error);
    }
  }

  /**
   * Stop monitoring melonity.log
   */
  public stopMonitoring(): void {
    if (this.logTail) {
      this.logTail.unwatch();
      this.logTail = null;
      console.error('[embedded-bridge] Stopped monitoring melonity.log');
    }
  }

  /**
   * Execute a command by embedding it in the bridge script
   */
  public async executeCommand(
    method: string,
    args?: Record<string, any>,
    timeoutMs: number = 10000
  ): Promise<CommandResult> {
    const commandId = `cmd_${Date.now()}_${++this.commandCounter}`;
    const command: EmbeddedCommand = { id: commandId, method, args };

    return new Promise<CommandResult>((resolve, reject) => {
      // Set up timeout
      const timeout = setTimeout(() => {
        this.pendingCommands.delete(commandId);
        reject(new Error(`Command ${commandId} timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      // Store pending command
      this.pendingCommands.set(commandId, { resolve, reject, timeout });

      // Embed command in script
      try {
        this.embedCommands([command]);
      } catch (error) {
        clearTimeout(timeout);
        this.pendingCommands.delete(commandId);
        reject(error);
      }
    });
  }

  /**
   * Embed commands in melonity-bridge.js
   */
  private embedCommands(commands: EmbeddedCommand[]): void {
    try {
      // Read current script
      let scriptContent = fs.readFileSync(this.bridgeScriptPath, 'utf8');

      // Find and replace EMBEDDED_COMMANDS array
      const commandsJson = JSON.stringify(commands);
      const pattern = /(\/\/ EMBEDDED_COMMANDS_START\s*\n)const EMBEDDED_COMMANDS = \[.*?\];(\s*\n\/\/ EMBEDDED_COMMANDS_END)/s;

      const replacement = `$1const EMBEDDED_COMMANDS = ${commandsJson};$2`;

      if (!pattern.test(scriptContent)) {
        throw new Error('EMBEDDED_COMMANDS markers not found in bridge script');
      }

      scriptContent = scriptContent.replace(pattern, replacement);

      // Write back to file
      fs.writeFileSync(this.bridgeScriptPath, scriptContent, 'utf8');

      console.error(`[embedded-bridge] Embedded ${commands.length} command(s), waiting for auto-reload...`);
    } catch (error) {
      throw new Error(`Failed to embed commands: ${error}`);
    }
  }

  /**
   * Process a line from melonity.log
   */
  private processLogLine(line: string): void {
    // Look for [MCP-RESULT] pattern
    const resultMatch = line.match(/\[MCP-RESULT\]\s*(\{.*\})/);
    if (!resultMatch) return;

    try {
      const result = JSON.parse(resultMatch[1]) as CommandResult;

      const pending = this.pendingCommands.get(result.id);
      if (pending) {
        clearTimeout(pending.timeout);
        this.pendingCommands.delete(result.id);
        pending.resolve(result);
      }
    } catch (error) {
      console.error('[embedded-bridge] Failed to parse result:', error);
    }
  }

  /**
   * Clear embedded commands (set to empty array)
   */
  public clearCommands(): void {
    this.embedCommands([]);
  }

  /**
   * Get status
   */
  public getStatus(): {
    monitoring: boolean;
    pendingCommands: number;
    bridgeScriptPath: string;
    logPath: string;
  } {
    return {
      monitoring: !!this.logTail,
      pendingCommands: this.pendingCommands.size,
      bridgeScriptPath: this.bridgeScriptPath,
      logPath: this.logPath
    };
  }
}
