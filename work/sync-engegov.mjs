import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const origin = "https://engegov.blumenau.sc.gov.br";
const pageUrl = `${origin}/portal-engegov/dashboard.xhtml?cidade=4898`;
const root = dirname(dirname(fileURLToPath(import.meta.url)));

function decodeHtml(value) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeStatus(value) {
  const status = value.toLocaleLowerCase("pt-BR");
  if (status.includes("conclu")) return "Concluída";
  if (status.includes("paralis")) return "Paralisada";
  return "Em andamento";
}

function parseBrazilianDate(value) {
  const [day, month, year] = value.split("/").map(Number);
  if (!day || !month || !year) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isNaN(date.getTime()) ? null : date;
}

function valueByComponentId(text, id) {
  const value = text.match(new RegExp(`<label id="frmDadosContratoObra:${id}"[^>]*>([\\s\\S]*?)<\\/label>`))?.[1];
  const decoded = value ? decodeHtml(value) : "";
  return decoded && decoded !== "Não Cadastrado" ? decoded : null;
}

function parseBrazilianMoney(value) {
  if (!value) return null;
  const number = Number(value.replace(/[^\d,.-]/g, "").replaceAll(".", "").replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

async function createSession() {
  const response = await fetch(pageUrl);
  const html = await response.text();
  const form = html.match(/<form id="frmListaObras"[\s\S]*?<\/form>/)?.[0];
  if (!form) throw new Error("Formulário de obras não encontrado");
  const action = form.match(/action="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
  const viewState = form.match(/name="javax\.faces\.ViewState"[^>]*value="([^"]+)"/)?.[1];
  const cookie = response.headers.getSetCookie?.().map((value) => value.split(";", 1)[0]).join("; ") ?? response.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
  if (!action || !viewState) throw new Error("Estado da sessão não encontrado");
  return { action, cookie, viewState };
}

async function postAjax(session, params) {
  const response = await fetch(new URL(session.action, origin), {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
      "faces-request": "partial/ajax",
      "x-requested-with": "XMLHttpRequest",
      cookie: session.cookie,
      referer: pageUrl,
    },
    body: params,
  });
  const text = await response.text();
  const nextState = text.match(/<update id="j_id1:javax\.faces\.ViewState:[^"]+"><!\[CDATA\[([^\]]+)/)?.[1];
  if (nextState) session.viewState = nextState;
  if (!response.ok) throw new Error(`EngeGOV respondeu ${response.status}`);
  return text;
}

async function fetchCatalog() {
  const session = await createSession();
  const component = "frmListaObras:tblListaObras";
  const params = new URLSearchParams({
    "javax.faces.partial.ajax": "true",
    "javax.faces.source": component,
    "javax.faces.partial.execute": component,
    "javax.faces.partial.render": component,
    [component]: component,
    [`${component}_pagination`]: "true",
    [`${component}_first`]: "0",
    [`${component}_rows`]: "500",
    [`${component}_skipChildren`]: "true",
    [`${component}_encodeFeature`]: "true",
    frmListaObras: "frmListaObras",
    "javax.faces.ViewState": session.viewState,
  });
  const text = await postAjax(session, params);
  const rows = [];
  for (const match of text.matchAll(/<tr[^>]*data-rk="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...match[2].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) => decodeHtml(cell[1]));
    if (cells.length < 6) continue;
    rows.push({
      key: match[1],
      id: cells[0] || `Registro ${match[1]}`,
      department: cells[1],
      title: cells[2],
      address: cells[3],
      type: cells[4],
      status: normalizeStatus(cells[5]),
    });
  }
  return rows;
}

async function fetchDetail(session, work) {
  const component = "frmListaObras:tblListaObras";
  const params = new URLSearchParams({
    "javax.faces.partial.ajax": "true",
    "javax.faces.source": component,
    "javax.faces.partial.execute": component,
    "javax.faces.partial.render": "frmAndamentoObra frmDadosContratoObra frmDadosMedicoesObra frmInfObraEmRevisao",
    "javax.faces.behavior.event": "rowSelect",
    "javax.faces.partial.event": "rowSelect",
    [`${component}_instantSelectedRowKey`]: String(work.key),
    [`${component}_selection`]: String(work.key),
    [component]: component,
    frmListaObras: "frmListaObras",
    "javax.faces.ViewState": session.viewState,
  });
  const text = await postAjax(session, params);
  const dates = [...new Set(text.match(/\b\d{2}\/\d{2}\/\d{4}\b/g) ?? [])]
    .map((label) => ({ label, date: parseBrazilianDate(label) }))
    .filter((item) => item.date);
  dates.sort((a, b) => b.date - a.date);
  const progressLabel = text.match(/labelTemplate:"(\d+)%"/)?.[1];
  const measurements = text.match(/Nº de medições realizadas:\s*(\d+)/)?.[1];
  const totalContracted = parseBrazilianMoney(valueByComponentId(text, "j_idt193"));
  const executedValue = parseBrazilianMoney(text.match(/Executado \(Medido\)<\/span>\s*<span>R\$\s*([\d.,]+)/)?.[1]);
  const contractBalance = parseBrazilianMoney(text.match(/Saldo[\s\S]{0,160}?do Contrato<\/span>\s*<span>R\$\s*([\d.,]+)/)?.[1]);
  const latest = dates[0] ?? null;
  const mapText = await fetchMap(session);
  const coordinates = mapText.match(/center:new google\.maps\.LatLng\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)/);
  return {
    ...work,
    progress: progressLabel ? Number(progressLabel) : work.status === "Concluída" ? 100 : null,
    measurements: measurements ? Number(measurements) : null,
    referenceDate: latest ? latest.date.toISOString().slice(0, 10) : null,
    referenceDateLabel: latest?.label ?? null,
    knownDates: dates.map((item) => item.date.toISOString().slice(0, 10)),
    latitude: coordinates ? Number(coordinates[1]) : null,
    longitude: coordinates ? Number(coordinates[2]) : null,
    supplier: valueByComponentId(text, "j_idt170"),
    supplierTaxId: valueByComponentId(text, "j_idt172"),
    procurementNumber: valueByComponentId(text, "j_idt181"),
    contractNumber: valueByComponentId(text, "j_idt186"),
    contractDate: valueByComponentId(text, "j_idt189"),
    serviceOrder: valueByComponentId(text, "j_idt191"),
    totalContracted,
    executedValue,
    contractBalance,
    workStartDate: valueByComponentId(text, "j_idt195"),
    executionDeadline: valueByComponentId(text, "j_idt197"),
    contractEndDate: valueByComponentId(text, "j_idt199"),
    resourceType: valueByComponentId(text, "j_idt201"),
  };
}

async function fetchMap(session) {
  const source = "frmDadosContratoObra:j_idt207";
  const params = new URLSearchParams({
    "javax.faces.partial.ajax": "true",
    "javax.faces.source": source,
    "javax.faces.partial.execute": "@all",
    "javax.faces.partial.render": "frmEnderecoObra frmEnderecoObra:pnlEndereco frmEnderecoObra:gmapObra",
    [source]: source,
    frmDadosContratoObra: "frmDadosContratoObra",
    "javax.faces.ViewState": session.viewState,
  });
  return postAjax(session, params);
}

const catalog = await fetchCatalog();
if (catalog.length < 400) throw new Error(`Catálogo incompleto: ${catalog.length} obras`);
console.log(`Catálogo: ${catalog.length} obras`);

const results = new Array(catalog.length);
let completed = 0;
const workerCount = 6;
await Promise.all(Array.from({ length: workerCount }, async (_, workerIndex) => {
  const session = await createSession();
  for (let index = workerIndex; index < catalog.length; index += workerCount) {
    try {
      results[index] = await fetchDetail(session, catalog[index]);
    } catch (error) {
      results[index] = { ...catalog[index], progress: catalog[index].status === "Concluída" ? 100 : null, measurements: null, referenceDate: null, referenceDateLabel: null, knownDates: [], latitude: null, longitude: null, supplier: null, supplierTaxId: null, procurementNumber: null, contractNumber: null, contractDate: null, serviceOrder: null, totalContracted: null, executedValue: null, contractBalance: null, workStartDate: null, executionDeadline: null, contractEndDate: null, resourceType: null, syncError: String(error) };
    }
    completed += 1;
    if (completed % 25 === 0 || completed === catalog.length) console.log(`Detalhes: ${completed}/${catalog.length}`);
  }
}));

const payload = {
  source: pageUrl,
  syncedAt: new Date().toISOString(),
  total: results.length,
  works: results,
};
const outputDir = join(root, "app", "data");
await mkdir(outputDir, { recursive: true });
await writeFile(join(outputDir, "engegov-obras.json"), `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(JSON.stringify({
  output: join(outputDir, "engegov-obras.json"),
  total: results.length,
  withDate: results.filter((item) => item.referenceDate).length,
  withoutDate: results.filter((item) => !item.referenceDate).length,
  withCoordinates: results.filter((item) => item.latitude !== null && item.longitude !== null).length,
  withContractData: results.filter((item) => item.contractNumber || item.totalContracted !== null).length,
  errors: results.filter((item) => item.syncError).length,
}));
