import test from "node:test";
import assert from "node:assert/strict";
import {
  diagnoseError,
  extractApiMembers,
  extractGlobalFunctions,
  htmlToText,
  safeRelativePath,
  scoreSearch
} from "../src/core.js";

test("htmlToText removes scripts and converts headings", () => {
  const result = htmlToText("<h1>Menu API</h1><script>alert(1)</script><p>AddToggle &amp; Slider</p>");
  assert.match(result, /Menu API/);
  assert.match(result, /AddToggle & Slider/);
  assert.doesNotMatch(result, /alert/);
});

test("scoreSearch ranks a matching page", () => {
  assert.ok(scoreSearch("Menu AddToggle", "Melonity Menu API AddToggle") > scoreSearch("Menu AddToggle", "Renderer drawing"));
});

test("extractApiMembers finds namespace and class methods", () => {
  const source = `
    declare namespace Menu {
      function AddToggle(path: string[], name: string, value: boolean): void;
      function AddSlider(path: string[], name: string, min: number, max: number): void;
    }
    declare class Hero {
      GetHealth(): number;
    }
  `;
  const api = extractApiMembers(source);
  assert.ok(api.get("Menu")?.has("AddToggle"));
  assert.ok(api.get("Menu")?.has("AddSlider"));
  assert.ok(api.get("Hero")?.has("GetHealth"));
});

test("extractGlobalFunctions finds global declarations", () => {
  assert.ok(extractGlobalFunctions("declare function RegisterScript(x: object): void;").has("RegisterScript"));
});

test("safeRelativePath blocks traversal and absolute paths", () => {
  assert.equal(safeRelativePath("src/main.ts"), "src/main.ts");
  assert.throws(() => safeRelativePath("../secrets.txt"));
  assert.throws(() => safeRelativePath("C:\\Windows\\file.txt"));
});

test("diagnoseError returns relevant hints", () => {
  const notes = diagnoseError("error TS2339: Property 'DoThing' does not exist on type 'Hero'.");
  assert.ok(notes.some((note) => note.includes("Свойство или метод")));
});
