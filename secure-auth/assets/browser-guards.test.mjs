import assert from "node:assert/strict";
import test from "node:test";
import { hasTrustedOrigin, postLoginPath } from "./browser-guards.ts";

const trusted = [
  new URL("https://app.example.org/"),
  new URL("https://admin.example.org:8443/"),
];

test("accepts only configured combinations of scheme, host and port", () => {
  assert.equal(hasTrustedOrigin("https://app.example.org", trusted), true);
  assert.equal(hasTrustedOrigin("https://admin.example.org:8443", trusted), true);
  for (const value of [
    "http://app.example.org",
    "https://admin.example.org",
    "https://app.example.org.other.test",
    "https://other.example.org",
    "https://app.example.org/path",
    "https://app.example.org, https://other.test",
  ]) {
    assert.equal(hasTrustedOrigin(value, trusted), false, value);
  }
});

test("rejects absent and opaque origins and an empty allowlist", () => {
  for (const value of [undefined, null, "", "null"]) {
    assert.equal(hasTrustedOrigin(value, trusted), false);
  }
  assert.equal(hasTrustedOrigin("null", [new URL("about:blank")]), false);
  assert.equal(hasTrustedOrigin("https://app.example.org", []), false);
});

test("maps known destination IDs to fixed paths", () => {
  assert.equal(postLoginPath("account"), "/account");
  assert.equal(postLoginPath("settings"), "/settings");
});

test("defaults to home for unknown IDs, URLs and non-string values", () => {
  for (const value of [
    null, undefined, ["account"], "constructor", "unknown", "/settings",
    "https://other.test", "//other.test", "account?next=//other.test",
  ]) {
    assert.equal(postLoginPath(value), "/");
  }
});
