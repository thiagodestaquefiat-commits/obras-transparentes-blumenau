import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the complete EngeGOV catalog experience", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Obras Transparentes \| Blumenau<\/title>/i);
  assert.match(html, /483<!-- --> obras cadastradas/);
  assert.match(html, /Escolha o período/);
  assert.match(html, /Data inicial/);
  assert.match(html, /Data final/);
  assert.match(html, /Data de referência/);
  assert.match(html, /<b>106<\/b><small>Em andamento<\/small>/);
  assert.match(html, /<b>371<\/b><small>Concluídas<\/small>/);
  assert.match(html, /<b>6<\/b><small>Paralisadas<\/small>/);
  assert.match(html, /Mapa das obras/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);
});

test("keeps the imported EngeGOV data complete and source-backed", async () => {
  const raw = await readFile(new URL("../app/data/engegov-obras.json", import.meta.url), "utf8");
  const data = JSON.parse(raw);
  assert.equal(data.total, 483);
  assert.equal(data.works.length, 483);
  assert.equal(data.works.filter((work) => work.referenceDate).length, 465);
  assert.equal(data.works.filter((work) => !work.referenceDate).length, 18);
  assert.match(data.source, /^https:\/\/engegov\.blumenau\.sc\.gov\.br\//);
  assert.ok(data.works.every((work) => work.id && work.title && work.status));
});
