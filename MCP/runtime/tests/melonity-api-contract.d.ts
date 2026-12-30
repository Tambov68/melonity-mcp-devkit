/**
 * Test-only surface copied from the official Melonity template declarations.
 * Verified against melonity-public/template-custom-scripts main at
 * b8a7fa99feb34d9ce219c888e9047fb08a5306d4 (2026-12-09).
 * Do not use this file as a replacement for the declarations in a user's template.
 */
interface Vector { x: number; y: number; z: number; }

declare class Entity {
  GetIndex(): number;
  GetClassName(): string;
  GetEntityName(): string;
  GetAbsOrigin(): Vector;
  GetTeamNum(): number;
  GetHealth(): number;
  GetMaxHealth(): number;
  IsAlive(): boolean;
  IsDormant(): boolean;
  IsNPC(): this is NPC;
}

declare class NPC extends Entity {
  GetUnitName(): string;
  GetCurrentLevel(): number;
  GetMana(): number;
  GetMaxMana(): number;
}

declare class Hero extends NPC {}

declare namespace EntitySystem {
  function GetEntitiesList(): Entity[];
  function GetNPCsList(): NPC[];
  function GetHeroesList(): Hero[];
  function GetByIndex<T = Entity>(index: number): T | null;
  function GetByHandle<T = Entity>(handle: number): T | null;
  function GetLocalHeroIndex(): number;
  function GetLocalHero(): Hero | null;
}

declare namespace Renderer {
  function GetScreenSize(): [number, number];
}

declare namespace GameRules {
  function GetTickCount(): number;
}

declare namespace Engine {
  function IsInGame(): boolean;
  function ReloadScripts(): void;
}

declare class HTTPConnection {
  IsResolved(): boolean;
  GetBody(): string;
  GetStatusCode(): number;
  GetHeaders(): { [key: string]: string };
  GetID(): number;
}

declare interface HTTPRequestInfo {
  headers?: { [key: string]: string };
  parameters?: { [key: string]: string };
  data?: string;
  ssl?: boolean;
  port?: number;
  readTimeout?: number;
  writeTimeout?: number;
  onResolve?: (obj: HTTPConnection) => void;
}

declare namespace HTTP {
  function Request(url: string, path: string, method: string, optInfo?: HTTPRequestInfo): HTTPConnection;
}

declare interface ScriptDescription {
  OnScriptLoad?: () => void;
  OnScriptUnload?: () => void;
  OnUpdate?: () => void;
}

declare function RegisterScript(scriptDeclaration: ScriptDescription, scriptName?: string): void;

declare type LocaleVariant = "en" | "ru" | "cn" | "es";
declare type MenuLocale = LocaleVariant;

declare interface MenuOptionChange<T> {
  index: MenuOption<T>;
  oldValue: T;
  newValue: T;
}

declare type MenuOptionChangeCallback<T> = (state: MenuOptionChange<T>) => void;

declare class MenuOption<T> {
  OnChange(func: MenuOptionChangeCallback<T>, initCall?: boolean): this;
  SetImage(imagePath: string): this;
  SetOrdering(value: number): this;
  SetMergeWithNext(value: boolean): this;
  SetGeneral(value: boolean): this;
  SetNotStrictAlign(value: boolean): this;
  GetSlotValueByIndex(index: number): boolean;
  SetSlotValueByIndex(index: number, value: boolean): this;
  SetNameLocale(locale: MenuLocale, name: string): this;
  SetTip(text: string, locale?: MenuLocale): this;
  SetTip2(text: string, locale?: MenuLocale): this;
  SetValue(value: T): this;
  GetValue(): T;
}

declare namespace Menu {
  function AddToggle(whereAt: string[], name: string, defaultValue: boolean): MenuOption<boolean>;
  function AddSlider(whereAt: string[], name: string, minValue: number, maxValue: number, defaultValue: number, step?: number): MenuOption<number>;
  function AddComboBox(whereAt: string[], name: string, values: string[], defaultValueIndex: number): MenuOption<number>;
  function AddMultiSelect(whereAt: string[], name: string, images: string[], defaultState: boolean[] | boolean, reservedSlots?: number): MenuOption<boolean[]>;
  function AddToggleBlock(whereAt: string[], names: string[], state: boolean[] | boolean, vertical?: boolean): MenuOption<boolean[]>;
  function AddInputBox(whereAt: string[], name: string, defaultValue: string): MenuOption<string>;
}
