import test from "node:test";
import assert from "node:assert/strict";
import {
  diagnoseError,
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

test("safeRelativePath blocks traversal and absolute paths", () => {
  assert.equal(safeRelativePath("src/main.ts"), "src/main.ts");
  assert.throws(() => safeRelativePath("../secrets.txt"));
  assert.throws(() => safeRelativePath("C:\\Windows\\file.txt"));
});

test("diagnoseError returns relevant hints", () => {
  const notes = diagnoseError("error TS2339: Property 'DoThing' does not exist on type 'Hero'.");
  assert.ok(notes.some((note) => note.includes("Свойство или метод")));
});
