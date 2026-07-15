function escapeXml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function escapeHtml(value) {
  return escapeXml(value).replaceAll("'", "&#39;");
}

function excelCell(value, type = "String", style = "Text") {
  if (value === null || value === undefined || value === "") return "<Cell/>";
  return `<Cell ss:StyleID="${style}"><Data ss:Type="${type}">${escapeXml(value)}</Data></Cell>`;
}

const columns = [
  ["Código", "id"], ["Situação", "status"], ["Obra", "title"], ["Endereço", "address"],
  ["Secretaria", "department"], ["Tipo", "type"], ["Progresso (%)", "progress"],
  ["Fornecedor", "supplier"], ["CNPJ", "supplierTaxId"], ["Contrato", "contractNumber"],
  ["Valor contratado", "totalContracted"], ["Valor executado", "executedValue"], ["Saldo", "contractBalance"],
  ["Início", "workStartDate"], ["Limite de execução", "executionDeadline"], ["Término", "contractEndDate"],
  ["Tipo de recurso", "resourceType"], ["Latitude", "latitude"], ["Longitude", "longitude"],
];

export function buildExcelXml(works, metadata) {
  const header = columns.map(([label]) => excelCell(label, "String", "Header")).join("");
  const rows = works.map((work) => `<Row>${columns.map(([, key]) => {
    const value = work[key];
    if (["progress", "totalContracted", "executedValue", "contractBalance", "latitude", "longitude"].includes(key) && Number.isFinite(value)) {
      return excelCell(value, "Number", ["totalContracted", "executedValue", "contractBalance"].includes(key) ? "Currency" : "Number");
    }
    return excelCell(value ?? "Não informado");
  }).join("")}</Row>`).join("");

  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet" xmlns:x="urn:schemas-microsoft-com:office:excel">
<Styles><Style ss:ID="Text"><Alignment ss:Vertical="Top" ss:WrapText="1"/><Font ss:FontName="Arial" ss:Size="10"/></Style><Style ss:ID="Title"><Font ss:FontName="Arial" ss:Size="16" ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#063A63" ss:Pattern="Solid"/></Style><Style ss:ID="Meta"><Font ss:FontName="Arial" ss:Size="10" ss:Color="#39566C"/><Interior ss:Color="#EAF5FA" ss:Pattern="Solid"/></Style><Style ss:ID="Header"><Alignment ss:Vertical="Center" ss:WrapText="1"/><Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0878CA" ss:Pattern="Solid"/></Style><Style ss:ID="Number"><Alignment ss:Horizontal="Right"/><NumberFormat ss:Format="0.00"/></Style><Style ss:ID="Currency"><Alignment ss:Horizontal="Right"/><NumberFormat ss:Format="Currency"/></Style></Styles>
<Worksheet ss:Name="Obras"><Table><Column ss:Width="70"/><Column ss:Width="90"/><Column ss:Width="300"/><Column ss:Width="180"/><Column ss:Width="85"/><Column ss:Width="110"/><Column ss:Width="80"/><Column ss:Width="210"/><Column ss:Width="120"/><Column ss:Width="90"/><Column ss:Width="100"/><Column ss:Width="100"/><Column ss:Width="100"/><Column ss:Width="85"/><Column ss:Width="95"/><Column ss:Width="85"/><Column ss:Width="220"/><Column ss:Width="90"/><Column ss:Width="90"/>
<Row ss:Height="28"><Cell ss:MergeAcross="18" ss:StyleID="Title"><Data ss:Type="String">Obras Transparentes - Blumenau</Data></Cell></Row>
<Row ss:Height="24"><Cell ss:MergeAcross="18" ss:StyleID="Meta"><Data ss:Type="String">${escapeXml(metadata)}</Data></Cell></Row>
<Row ss:Height="28">${header}</Row>${rows}</Table><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><FrozenNoSplit/><SplitHorizontal>3</SplitHorizontal><TopRowBottomPane>3</TopRowBottomPane><ActivePane>2</ActivePane></WorksheetOptions></Worksheet></Workbook>`;
}

function money(value) {
  return Number.isFinite(value) ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value) : "Não informado";
}

function detailItem(label, value) {
  return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value ?? "Não informado")}</dd></div>`;
}

export function buildWorkPrintableReport(work) {
  const measured = Number.isFinite(work.totalContracted) && work.totalContracted > 0 && Number.isFinite(work.executedValue)
    ? `${((work.executedValue / work.totalContracted) * 100).toFixed(2).replace(".", ",")}% medido`
    : "Percentual financeiro não informado";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Obra ${escapeHtml(work.id)} - Blumenau</title><style>@page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#092f4e;margin:0}header{border-bottom:3px solid #0878ca;padding-bottom:12px;margin-bottom:16px}.eyebrow{color:#0878ca;font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}h1{font-size:18px;line-height:1.25;margin:7px 0 8px}.status{display:inline-block;padding:5px 9px;border-radius:14px;background:#e7f4ff;color:#0878ca;font-size:9px;font-weight:700}.money{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px;background:#eef7fc;border:1px solid #c9e2f0;border-radius:10px;margin-bottom:16px}.money article{background:white;border:1px solid #d8e7ef;border-radius:8px;padding:10px}.money small,.money strong{display:block}.money small{font-size:7px;text-transform:uppercase;color:#536b7a;font-weight:700}.money strong{font-size:13px;margin-top:6px}.measured{grid-column:1/-1;font-size:8px;color:#536b7a;font-weight:700}section{margin:15px 0}h2{font-size:13px;border-left:3px solid #0878ca;padding-left:8px;margin:0 0 8px}dl{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:0}dl div{background:#f6f9fa;border:1px solid #dce6eb;border-radius:7px;padding:9px}dt{font-size:7px;text-transform:uppercase;color:#536b7a;font-weight:700}dd{font-size:10px;font-weight:700;margin:5px 0 0;overflow-wrap:anywhere}.note{font-size:8px;line-height:1.5;padding:10px;background:#fff8e6;border-left:3px solid #e8b237;color:#66551c}footer{margin-top:14px;border-top:1px solid #d7e2e8;padding-top:8px;font-size:7px;color:#607889}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><header><span class="eyebrow">Obra #${escapeHtml(work.id)}</span><h1>${escapeHtml(work.title)}</h1><span class="status">${escapeHtml(work.status)}</span></header><div class="money"><article><small>Valor total contratado</small><strong>${escapeHtml(money(work.totalContracted))}</strong></article><article><small>Valor executado (medido)</small><strong>${escapeHtml(money(work.executedValue))}</strong></article><article><small>Saldo do contrato</small><strong>${escapeHtml(money(work.contractBalance))}</strong></article><div class="measured">${escapeHtml(measured)}</div></div><section><h2>Fornecedor</h2><dl>${detailItem("Empresa", work.supplier)}${detailItem("CNPJ", work.supplierTaxId)}</dl></section><section><h2>Dados da contratação</h2><dl>${detailItem("Número da licitação", work.procurementNumber ?? "Não cadastrado")}${detailItem("Número do contrato", work.contractNumber ?? "Não cadastrado")}${detailItem("Data do contrato", work.contractDate)}${detailItem("Ordem de serviço", work.serviceOrder)}${detailItem("Início da obra", work.workStartDate)}${detailItem("Limite de execução", work.executionDeadline)}${detailItem("Término do contrato", work.contractEndDate)}${detailItem("Tipo de recurso", work.resourceType)}</dl></section><section><h2>Obra e acompanhamento</h2><dl>${detailItem("Localização", work.address)}${detailItem("Secretaria", work.department)}${detailItem("Tipo de intervenção", work.type)}${detailItem("Progresso informado", Number.isFinite(work.progress) ? `${work.progress}%` : "Não informado")}${detailItem("Último registro", work.referenceDateLabel)}${detailItem("Medições registradas", work.measurements)}</dl></section><p class="note">Dados sincronizados diretamente do catálogo público EngeGOV. Valores, datas e informações contratuais são apresentados conforme o cadastro oficial.</p><footer>Obras Transparentes - Blumenau | Fonte: https://engegov.blumenau.sc.gov.br/portal-engegov/</footer><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));</script></body></html>`;
}

export function buildPrintableReport(works, metadata) {
  const rows = works.map((work) => `<tr><td>${escapeHtml(work.id)}</td><td>${escapeHtml(work.status)}</td><td>${escapeHtml(work.title)}</td><td>${escapeHtml(work.address)}</td><td>${escapeHtml(work.department)}</td><td>${escapeHtml(work.contractNumber ?? "-")}</td><td>${escapeHtml(money(work.totalContracted))}</td><td>${escapeHtml(money(work.executedValue))}</td><td>${escapeHtml(money(work.contractBalance))}</td></tr>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório de obras - Blumenau</title><style>@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#173247;margin:0}header{border-bottom:3px solid #0878ca;margin-bottom:14px;padding-bottom:10px}h1{font-size:22px;margin:0 0 6px;color:#063a63}p{font-size:10px;margin:0;color:#536b7a}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:7.5px}th{background:#0878ca;color:white;text-align:left;padding:6px 4px}td{border-bottom:1px solid #d7e2e8;padding:5px 4px;vertical-align:top;overflow-wrap:anywhere}th:nth-child(1){width:6%}th:nth-child(2){width:8%}th:nth-child(3){width:25%}th:nth-child(4){width:14%}th:nth-child(5){width:7%}th:nth-child(6){width:8%}th:nth-child(n+7){width:10%}tr{break-inside:avoid}footer{margin-top:12px;font-size:8px;color:#607889}</style></head><body><header><h1>Obras Transparentes - Blumenau</h1><p>${escapeHtml(metadata)}</p></header><table><thead><tr><th>Código</th><th>Situação</th><th>Obra</th><th>Endereço</th><th>Secretaria</th><th>Contrato</th><th>Contratado</th><th>Executado</th><th>Saldo</th></tr></thead><tbody>${rows}</tbody></table><footer>Fonte: EngeGOV Blumenau. Relatório gerado pelo protótipo acadêmico Obras Transparentes.</footer><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));</script></body></html>`;
}
