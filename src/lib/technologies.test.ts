import assert from "node:assert/strict";
import { test } from "node:test";
import { findTechnologies, TECH_IDS, type TechId } from "@lib/technologies";

// Each phrase lists ids it must find and ids it must not: the second list holds the traps,
// words that are also everyday English or a substring of another technology.
const CASES: [phrase: string, found: TechId[], notFound: TechId[]][] = [
  ["Senior React Engineer (TypeScript, Node.js)", ["react", "typescript", "nodejs"], []],
  ["We react fast to incidents", [], ["react"]],
  ["JavaScript and HTML", ["javascript"], ["java"]],
  ["Java 21 with Spring Boot", ["java", "spring"], []],
  ["spring into action", [], ["spring"]],
  ["Backend in Go (Golang)", ["go"], []],
  ["Go-to-market manager", [], ["go"]],
  ["let's go", [], ["go"]],
  ["Swift and SwiftUI", ["swift"], []],
  ["a swift hiring process", [], ["swift"]],
  ["Node.js and Express", ["express"], []],
  ["express your ideas", [], ["express"]],
  ["C# / .NET", ["csharp", "dotnet"], []],
  ["C++17", ["cpp"], []],
  ["k8s", ["kubernetes"], []],
  ["Postgres", ["postgresql"], []],
  ["Rust", ["rust"], []],
  ["rust-proof", [], ["rust"]],
];

for (const [phrase, found, notFound] of CASES) {
  test(`findTechnologies: "${phrase}"`, () => {
    const ids = findTechnologies(phrase);
    for (const id of found) assert.ok(ids.includes(id), `expected ${id} in [${ids}]`);
    for (const id of notFound) assert.ok(!ids.includes(id), `did not expect ${id} in [${ids}]`);
  });
}

test("findTechnologies lists a repeated technology once", () => {
  assert.deepEqual(findTechnologies("React, React and more React"), ["react"]);
});

test("every technology id is a URL-safe slug", () => {
  for (const id of TECH_IDS) assert.match(id, /^[a-z0-9-]+$/);
});
