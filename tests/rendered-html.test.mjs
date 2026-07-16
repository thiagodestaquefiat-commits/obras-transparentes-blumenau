import assert from "node:assert/strict";
import { haversineDistanceKm } from "../app/lib/haversine.mjs";
import { buildExcelXml, buildPrintableReport, buildWorkPrintableReport } from "../app/lib/exports.mjs";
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
  assert.match(html, /Resumo das obras no período escolhido/);
  assert.match(html, /<b>106<\/b><small>Em andamento<\/small>/);
  assert.match(html, /<b>371<\/b><small>Concluídas<\/small>/);
  assert.match(html, /<b>6<\/b><small>Paralisadas<\/small>/);
  assert.match(html, /Obras no período/);
  assert.match(html, /Baixar resultados/);
  assert.match(html, /Excel \(\.xls\)/);
  assert.match(html, /Obras próximas de você/);
  assert.match(html, /fórmula de Haversine/);
  assert.match(html, /Localização real das obras/);
  assert.match(html, /Mapa interativo com 483 obras/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);
});

test("calculates geographic distance with the Haversine formula", () => {
  assert.equal(haversineDistanceKm(-26.92, -49.06, -26.92, -49.06), 0);
  assert.ok(Math.abs(haversineDistanceKm(0, 0, 0, 1) - 111.195) < 0.01);
});

test("builds filtered Excel and printable PDF reports", () => {
  const sample = [{ id: "3913", status: "Em andamento", title: "Passarela", address: "Rua Paraguay", department: "SEPLAN", type: "Projeto", progress: 34, supplier: "Figueroa", supplierTaxId: "50.017.798/0001-52", contractNumber: "017/2026", totalContracted: 205000, executedValue: 70000, contractBalance: 135000, workStartDate: "30/03/2026", executionDeadline: "28/06/2026", contractEndDate: "22/12/2026", resourceType: "Recurso ordinário", latitude: -26.919, longitude: -49.06 }];
  const xls = buildExcelXml(sample, "1 obra; período de teste");
  const pdf = buildPrintableReport(sample, "1 obra; período de teste");
  const workPdf = buildWorkPrintableReport({ ...sample[0], procurementNumber: null, contractDate: "27/03/2026", serviceOrder: "001/2026", referenceDateLabel: "22/12/2026", measurements: 1 });
  assert.match(xls, /Excel\.Sheet/);
  assert.match(xls, /205000/);
  assert.match(pdf, /window\.print/);
  assert.match(pdf, /Passarela/);
  assert.match(workPdf, /Dados da contratação/);
  assert.match(workPdf, /R\$&nbsp;205\.000,00|R\$\s*205\.000,00/);
});

test("keeps the imported EngeGOV data complete and source-backed", async () => {
  const raw = await readFile(new URL("../app/data/engegov-obras.json", import.meta.url), "utf8");
  const data = JSON.parse(raw);
  assert.equal(data.total, 483);
  assert.equal(data.works.length, 483);
  assert.equal(data.works.filter((work) => work.referenceDate).length, 481);
  assert.equal(data.works.filter((work) => !work.referenceDate).length, 2);
  assert.equal(data.works.filter((work) => Number.isFinite(work.latitude) && Number.isFinite(work.longitude)).length, 483);
  assert.equal(data.works.filter((work) => work.contractNumber || Number.isFinite(work.totalContracted)).length, 481);
  const work3913 = data.works.find((work) => work.id === "3913");
  assert.equal(work3913.supplier, "FIGUEROA ARQUITETOS ASSOCIADOS LTDA.");
  assert.equal(work3913.supplierTaxId, "50.017.798/0001-52");
  assert.equal(work3913.contractNumber, "017/2026");
  assert.equal(work3913.totalContracted, 205000);
  assert.equal(work3913.executedValue, 70000);
  assert.equal(work3913.contractBalance, 135000);
  assert.match(data.source, /^https:\/\/engegov\.blumenau\.sc\.gov\.br\//);
  assert.ok(data.works.every((work) => work.id && work.title && work.status));
});
