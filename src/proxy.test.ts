import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import proxy from "./proxy";

test("a prefixed URL stores the language for a year and redirects to the bare URL, commas kept", () => {
  // Next's server hands the proxy the query already re-encoded, as /es/ai?tech=react,typescript arrives.
  const response = proxy(new NextRequest("http://x.test/es/ai?tech=react%2Ctypescript"));
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), "http://x.test/ai?tech=react,typescript");
  assert.match(response.headers.get("set-cookie") ?? "", /NEXT_LOCALE=es;.*Max-Age=31536000/i);
});
