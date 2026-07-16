"use client";

import { useMemo, useState } from "react";
import engegovData from "./data/engegov-obras.json";
import { haversineDistanceKm } from "./lib/haversine.mjs";
import { buildExcelXml, buildPrintableReport, buildWorkPrintableReport } from "./lib/exports.mjs";
import WorksMap from "./components/WorksMap";

type Work = {
  key: string;
  id: string;
  title: string;
  address: string;
  department: string;
  type: string;
  status: "Em andamento" | "Concluída" | "Paralisada";
  progress: number | null;
  measurements: number | null;
  referenceDate: string | null;
  referenceDateLabel: string | null;
  knownDates: string[];
  latitude: number;
  longitude: number;
  supplier: string | null;
  supplierTaxId: string | null;
  procurementNumber: string | null;
  contractNumber: string | null;
  contractDate: string | null;
  serviceOrder: string | null;
  totalContracted: number | null;
  executedValue: number | null;
  contractBalance: number | null;
  workStartDate: string | null;
  executionDeadline: string | null;
  contractEndDate: string | null;
  resourceType: string | null;
};

type UserLocation = { latitude: number; longitude: number };

const works = engegovData.works as Work[];
const undatedCount = works.filter((work) => !work.knownDates.length).length;

const statuses = ["Todas", "Em andamento", "Concluída", "Paralisada"];
const departments = ["Todas", ...Array.from(new Set(works.map((work) => work.department).filter(Boolean))).sort()];
const pageSize = 20;
const currentReferenceDate = "2026-07-15";
const officialCurrentSummary = { "Em andamento": 106, "Concluída": 371, Paralisada: 6 };

function governmentTerm(year: number) {
  const start = year - ((year - 1) % 4);
  return `${start}–${start + 3}`;
}

function percentage(value: number, total: number) {
  return total ? `${((value / total) * 100).toFixed(2).replace(".", ",")}%` : "0,00%";
}

function formatCurrency(value: number | null) {
  return value === null ? "Não informado" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Todas");
  const [department, setDepartment] = useState("Todas");
  const [dashboardStartDate, setDashboardStartDate] = useState("2022-01-01");
  const [dashboardEndDate, setDashboardEndDate] = useState(currentReferenceDate);
  const [dashboardIncludeUndated, setDashboardIncludeUndated] = useState(true);
  const [startDate, setStartDate] = useState("2022-01-01");
  const [endDate, setEndDate] = useState("2026-07-15");
  const [includeUndated, setIncludeUndated] = useState(true);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Work | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [nearbyEnabled, setNearbyEnabled] = useState(false);
  const [radiusKm, setRadiusKm] = useState(5);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("Sua localização fica somente no navegador e não é armazenada.");
  const [exportMessage, setExportMessage] = useState("");
  const periodValid = startDate <= endDate;
  const dashboardPeriodValid = dashboardStartDate <= dashboardEndDate;

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    const matches = works.filter((work) => {
      const matchesStatus = status === "Todas" || work.status === status;
      const matchesDepartment = department === "Todas" || work.department === department;
      const matchesQuery = !term || `${work.id} ${work.title} ${work.address} ${work.department}`.toLocaleLowerCase("pt-BR").includes(term);
      const matchesPeriod = work.knownDates.length
        ? work.knownDates.some((date) => date >= startDate && date <= endDate)
        : includeUndated;
      return periodValid && matchesStatus && matchesDepartment && matchesQuery && matchesPeriod;
    });
    if (!nearbyEnabled || !userLocation) return matches;
    return matches
      .map((work) => ({ work, distance: haversineDistanceKm(userLocation.latitude, userLocation.longitude, work.latitude, work.longitude) }))
      .filter(({ distance }) => distance <= radiusKm)
      .sort((first, second) => first.distance - second.distance)
      .map(({ work }) => work);
  }, [query, status, department, startDate, endDate, includeUndated, periodValid, nearbyEnabled, userLocation, radiusKm]);

  const isOfficialDashboard = dashboardStartDate === "2022-01-01" && dashboardEndDate === currentReferenceDate && dashboardIncludeUndated;
  const dashboardWorks = useMemo(() => works.filter((work) => work.knownDates.length
    ? work.knownDates.some((date) => date >= dashboardStartDate && date <= dashboardEndDate)
    : dashboardIncludeUndated),
  [dashboardStartDate, dashboardEndDate, dashboardIncludeUndated]);
  const dashboardCounts = useMemo(() => {
    if (isOfficialDashboard) return officialCurrentSummary;
    if (!dashboardPeriodValid) return { "Em andamento": 0, "Concluída": 0, Paralisada: 0 };
    return dashboardWorks.reduce<Record<string, number>>((counts, work) => {
      counts[work.status] = (counts[work.status] ?? 0) + 1;
      return counts;
    }, { "Em andamento": 0, "Concluída": 0, Paralisada: 0 });
  }, [dashboardWorks, isOfficialDashboard, dashboardPeriodValid]);
  const dashboardTotal = dashboardCounts["Em andamento"] + dashboardCounts["Concluída"] + dashboardCounts.Paralisada;
  const periodTerms = [...new Set(Array.from(
    { length: Math.max(0, Number(endDate.slice(0, 4)) - Number(startDate.slice(0, 4)) + 1) },
    (_, index) => governmentTerm(Number(startDate.slice(0, 4)) + index),
  ))];
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleWorks = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function explore(targetStatus = "Todas") {
    setStatus(targetStatus);
    setPage(1);
    document.querySelector("#obras")?.scrollIntoView({ behavior: "smooth" });
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Este navegador não oferece acesso à localização.");
      return;
    }
    setLocating(true);
    setLocationMessage("Obtendo sua localização…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setNearbyEnabled(true);
        setPage(1);
        setLocating(false);
        setLocationMessage(`Localização encontrada com precisão aproximada de ${Math.round(position.coords.accuracy)} metros.`);
      },
      (error) => {
        setLocating(false);
        setLocationMessage(error.code === error.PERMISSION_DENIED
          ? "Permissão de localização negada. Autorize o acesso no navegador e tente novamente."
          : "Não foi possível obter sua localização. Verifique o GPS ou a conexão e tente novamente.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  function distanceFromUser(work: Work) {
    if (!nearbyEnabled || !userLocation) return null;
    return haversineDistanceKm(userLocation.latitude, userLocation.longitude, work.latitude, work.longitude);
  }

  function exportMetadata() {
    const proximity = nearbyEnabled && userLocation ? `; raio de ${radiusKm} km` : "";
    return `${filtered.length} obras; período de ${startDate.split("-").reverse().join("/")} a ${endDate.split("-").reverse().join("/")}; situação: ${status}; secretaria: ${department}${query ? `; busca: ${query}` : ""}${proximity}. Gerado em 15/07/2026.`;
  }

  function exportExcel() {
    const blob = new Blob(["\ufeff", buildExcelXml(filtered, exportMetadata())], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `obras-blumenau-${startDate}-a-${endDate}.xls`;
    link.click();
    URL.revokeObjectURL(url);
    setExportMessage(`${filtered.length} obras exportadas para Excel.`);
  }

  function exportPdf() {
    const report = window.open("", "_blank");
    if (!report) {
      setExportMessage("O navegador bloqueou a janela do PDF. Autorize pop-ups e tente novamente.");
      return;
    }
    report.opener = null;
    report.document.write(buildPrintableReport(filtered, exportMetadata()));
    report.document.close();
    setExportMessage("Relatório preparado. Na janela de impressão, escolha ‘Salvar como PDF’. ");
  }

  function exportWorkPdf(work: Work) {
    const report = window.open("", "_blank");
    if (!report) {
      setExportMessage("O navegador bloqueou a janela do PDF. Autorize pop-ups e tente novamente.");
      return;
    }
    report.opener = null;
    report.document.write(buildWorkPrintableReport(work));
    report.document.close();
  }

  return (
    <main>
      <div className="prototype">Protótipo acadêmico · proposta de redesign, sem vínculo com o portal oficial</div>

      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Portal Obras Blumenau — início">
          <span className="brand-mark">B</span>
          <span><strong>Blumenau</strong><small>Obras transparentes</small></span>
        </a>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label="Abrir menu">☰</button>
        <nav className={menuOpen ? "nav open" : "nav"} aria-label="Navegação principal">
          <a href="#obras" onClick={() => setMenuOpen(false)}>Consultar obras</a>
          <a href="#mapa" onClick={() => setMenuOpen(false)}>Mapa</a>
          <a href="#entenda" onClick={() => setMenuOpen(false)}>Entenda os dados</a>
          <a className="nav-help" href="#ajuda" onClick={() => setMenuOpen(false)}>Precisa de ajuda?</a>
        </nav>
      </header>

      <section className="hero" id="inicio">
        <div className="hero-copy">
          <span className="eyebrow">Transparência em obras públicas</span>
          <h1>Acompanhe o que está sendo construído <em>perto de você.</em></h1>
          <p>Consulte prazos, andamento e localização das obras públicas de Blumenau de um jeito simples e direto.</p>
          <div className="hero-search" role="search">
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} onKeyDown={(e) => e.key === "Enter" && explore()} placeholder="Busque por rua, bairro, obra ou código" aria-label="Buscar obras" />
            <button onClick={() => explore()}>Buscar obra</button>
          </div>
          <p className="search-hint">Exemplos: “Rua Paraguay”, “drenagem” ou “3913”</p>
        </div>
        <div className="hero-card" aria-label="Resumo das obras públicas">
          <div className="mini-map">
            <span className="map-road road-one" />
            <span className="map-road road-two" />
            <i className="pin pin-one">●</i><i className="pin pin-two">●</i><i className="pin pin-three">●</i>
          </div>
          <div className="hero-card-content"><span className="live-dot" /> Catálogo oficial sincronizado <strong>{works.length} obras cadastradas</strong></div>
        </div>
      </section>

      <section className="dashboard-toolbar" aria-label="Período do painel principal">
        <div className="dashboard-intro"><span className="eyebrow">Dashboard principal</span><strong>Resumo das obras no período escolhido</strong><small>{isOfficialDashboard ? "Números oficiais atuais do EngeGOV." : "Classificação atual das obras que possuem algum registro dentro do período informado."}</small></div>
        <div className="dashboard-dates"><label><span>Data inicial *</span><input type="date" required value={dashboardStartDate} max={dashboardEndDate} onChange={(event) => setDashboardStartDate(event.target.value)} /></label><label><span>Data final *</span><input type="date" required value={dashboardEndDate} min={dashboardStartDate} max={currentReferenceDate} onChange={(event) => setDashboardEndDate(event.target.value)} /></label></div>
        <label className="dashboard-undated"><input type="checkbox" checked={dashboardIncludeUndated} onChange={(event) => setDashboardIncludeUndated(event.target.checked)} /><span>Incluir obras sem data</span></label>
        {!dashboardPeriodValid && <p className="dashboard-error" role="alert">A data inicial deve ser anterior à data final.</p>}
      </section>

      <section className="summary" aria-label="Resumo por situação">
        <button onClick={() => explore("Em andamento")}><span className="stat-icon blue">↗</span><span><b>{dashboardCounts["Em andamento"]}</b><small>Em andamento</small></span><strong>{percentage(dashboardCounts["Em andamento"], dashboardTotal)}</strong></button>
        <button onClick={() => explore("Concluída")}><span className="stat-icon green">✓</span><span><b>{dashboardCounts["Concluída"]}</b><small>Concluídas</small></span><strong>{percentage(dashboardCounts["Concluída"], dashboardTotal)}</strong></button>
        <button onClick={() => explore("Paralisada")}><span className="stat-icon orange">Ⅱ</span><span><b>{dashboardCounts.Paralisada}</b><small>Paralisadas</small></span><strong>{percentage(dashboardCounts.Paralisada, dashboardTotal)}</strong></button>
        <button onClick={() => explore()}><span className="stat-icon purple">≡</span><span><b>{dashboardTotal}</b><small>Obras no período</small></span><strong>Consultar →</strong></button>
      </section>

      <section className="works-section" id="obras">
        <div className="section-heading">
          <div><span className="eyebrow">Consulta pública</span><h2>Encontre uma obra</h2><p>Use os filtros ou pesquise para ver apenas o que interessa.</p></div>
          <div className="updated"><span>↻</span><small>Fonte: EngeGOV</small><strong>Sincronizado em 15 jul 2026</strong></div>
        </div>

        <div className="period-filter" aria-label="Escolha o período da consulta">
          <div className="period-intro"><span>↔</span><div><strong>Escolha o período</strong><small>Filtra por qualquer atividade registrada no EngeGOV.</small></div></div>
          <div className="date-fields"><label><span>Data inicial *</span><input type="date" required value={startDate} max={endDate} onChange={(event) => { setStartDate(event.target.value); setPage(1); }} /></label><label><span>Data final *</span><input type="date" required value={endDate} min={startDate} max="2026-07-15" onChange={(event) => { setEndDate(event.target.value); setPage(1); }} /></label></div>
          <div className="government-term"><span>Períodos de governo abrangidos</span><div className="term-chips">{periodTerms.map((term) => <strong key={term}>{term}</strong>)}</div><small>Cada mandato municipal é agrupado em quatro anos.</small></div>
          <label className="undated-toggle"><input type="checkbox" checked={includeUndated} onChange={(event) => { setIncludeUndated(event.target.checked); setPage(1); }} /><span>Incluir as {undatedCount} obras sem data informada pelo EngeGOV</span></label>
        </div>
        {!periodValid && <p className="period-error" role="alert">A data inicial deve ser anterior à data final.</p>}

        <div className={`nearby-filter ${nearbyEnabled ? "active" : ""}`} aria-label="Encontrar obras próximas">
          <div className="nearby-intro"><span aria-hidden="true">⌖</span><div><strong>Obras próximas de você</strong><small>Calculamos a distância em linha reta pela fórmula de Haversine usando as coordenadas do EngeGOV.</small></div></div>
          <button className="location-button" onClick={useMyLocation} disabled={locating}>{locating ? "Localizando…" : userLocation ? "Atualizar localização" : "Usar minha localização"}</button>
          <label><span>Raio de busca</span><select value={radiusKm} disabled={!userLocation} onChange={(event) => { setRadiusKm(Number(event.target.value)); setNearbyEnabled(true); setPage(1); }}><option value={1}>Até 1 km</option><option value={3}>Até 3 km</option><option value={5}>Até 5 km</option><option value={10}>Até 10 km</option><option value={20}>Até 20 km</option></select></label>
          {userLocation && <button className="nearby-toggle" onClick={() => { setNearbyEnabled((value) => !value); setPage(1); }}>{nearbyEnabled ? "Mostrar todas" : "Ativar proximidade"}</button>}
          <p className="location-message" aria-live="polite">{locationMessage}</p>
        </div>

        <div className="filters">
          <label className="filter-search"><span>⌕</span><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Buscar nas 483 obras" aria-label="Buscar nas obras" /></label>
          <div className="status-tabs" aria-label="Filtrar por situação">
            {statuses.map((item) => <button key={item} className={status === item ? "active" : ""} onClick={() => { setStatus(item); setPage(1); }}>{item}</button>)}
          </div>
          <label className="department-filter"><span>Secretaria</span><select value={department} onChange={(event) => { setDepartment(event.target.value); setPage(1); }} aria-label="Filtrar por secretaria">{departments.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        </div>

        <div className="export-bar"><div><strong>Baixar resultados</strong><small>O arquivo respeita todos os filtros e o período selecionado.</small></div><button onClick={exportPdf} disabled={!filtered.length}>PDF</button><button onClick={exportExcel} disabled={!filtered.length}>Excel (.xls)</button><span aria-live="polite">{exportMessage}</span></div>

        <div className="result-count"><strong>{filtered.length}</strong> de {works.length} obras encontradas · período de {startDate.split("-").reverse().join("/")} a {endDate.split("-").reverse().join("/")}{department !== "Todas" ? ` · secretaria ${department}` : ""}{nearbyEnabled && userLocation ? ` · até ${radiusKm} km de você` : ""}</div>
        <div className="work-list">
          {visibleWorks.map((work, index) => (
            <article className="work-card" key={`${work.id}-${(currentPage - 1) * pageSize + index}`}>
              <div className="work-id"><span>Obra</span><strong>#{work.id}</strong></div>
              <div className="work-main">
                <div className={`badge ${work.status.toLowerCase().replace(" ", "-").normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`}>{work.status}</div>
                <h3>{work.title}</h3>
                <p>⌖ {work.address} <span>·</span> {work.department} <span>·</span> {work.type}</p>
                {work.progress !== null ? <div className="progress-row"><div className="progress"><i style={{ width: `${work.progress}%` }} /></div><strong>{work.progress}%</strong></div> : <small className="missing-progress">Andamento percentual não informado</small>}
              </div>
              <div className="work-action">{distanceFromUser(work) !== null && <strong className="distance-label">⌖ {distanceFromUser(work)!.toFixed(1).replace(".", ",")} km de você</strong>}<small>{work.referenceDateLabel ? `Último registro em ${work.referenceDateLabel}` : "Data não informada"}</small><button onClick={() => setSelected(work)}>Ver detalhes <span>→</span></button></div>
            </article>
          ))}
          {!filtered.length && <div className="empty"><strong>Nenhuma obra encontrada neste período</strong><p>Tente ampliar as datas, retirar outro filtro ou incluir as obras sem data informada.</p><button onClick={() => { setQuery(""); setStatus("Todas"); setDepartment("Todas"); setIncludeUndated(true); setPage(1); }}>Limpar filtros</button></div>}
        </div>
        {filtered.length > pageSize && <nav className="pagination" aria-label="Paginação das obras"><button disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>← Anterior</button><span>Página <strong>{currentPage}</strong> de {totalPages}</span><button disabled={currentPage === totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Próxima →</button></nav>}
      </section>

      <section className="map-section" id="mapa">
        <div className="map-copy"><span className="eyebrow">Visão por território</span><h2>Localização real das obras</h2><p>Filtre o mapa por situação, secretaria ou tipo de estabelecimento. Use o zoom, mova o mapa e clique em um ícone para abrir os detalhes.</p><div className="map-legend"><span><i className="map-filter-icon andamento">↗</i>Em andamento</span><span><i className="map-filter-icon concluida">✓</i>Concluída</span><span><i className="map-filter-icon paralisada">×</i>Paralisada</span></div><button onClick={() => explore()}>Alterar filtros da consulta →</button></div>
        <div className="large-map"><WorksMap works={filtered} onSelect={(work) => setSelected(work as Work)} /></div>
      </section>

      <section className="explain" id="entenda">
        <div><span className="eyebrow">Transparência sem complicação</span><h2>Entenda cada situação</h2></div>
        <div className="explain-grid">
          <article><span className="stat-icon blue">↗</span><h3>Em andamento</h3><p>Contrato assinado, obra iniciada ou prestes a começar, em execução ou aguardando quitação.</p></article>
          <article><span className="stat-icon green">✓</span><h3>Concluída</h3><p>Execução finalizada, pagamento concluído e obra entregue à comunidade.</p></article>
          <article><span className="stat-icon orange">Ⅱ</span><h3>Paralisada</h3><p>Obra com ordem de paralisação por pendência financeira, administrativa ou judicial.</p></article>
        </div>
        <div className="accountability-note"><span>4 anos</span><p><strong>Comparação por período de governo</strong>Cada mandato municipal é agrupado em quatro anos. O cidadão pode escolher qualquer data inicial e final, inclusive um intervalo que atravesse mais de uma gestão.</p></div>
      </section>

      <section className="help" id="ajuda"><div><span>?</span><p><strong>Não encontrou o que procura?</strong> Fale com a equipe responsável pela transparência de obras.</p></div><a href="tel:+554733816931">Ligar (47) 3381-6931</a></section>

      <footer><div className="brand inverse"><span className="brand-mark">B</span><span><strong>Blumenau</strong><small>Prefeitura Municipal</small></span></div><p>Praça Victor Konder, 2 · Centro · Blumenau — SC · CEP 89010-904</p><p>Protótipo acadêmico de interface · Dados ilustrativos baseados no portal EngeGOV</p></footer>

      {selected && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}><section className="modal contract-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close" onClick={() => setSelected(null)} aria-label="Fechar detalhes">×</button><span className="eyebrow">Obra #{selected.id}</span><h2 id="modal-title">{selected.title}</h2><div className={`badge ${selected.status.toLowerCase().replace(" ", "-").normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`}>{selected.status}</div>
        <div className="financial-overview" aria-label="Resumo financeiro do contrato"><article><small>Valor total contratado</small><strong>{formatCurrency(selected.totalContracted)}</strong></article><article><small>Valor executado (medido)</small><strong>{formatCurrency(selected.executedValue)}</strong></article><article><small>Saldo do contrato</small><strong>{formatCurrency(selected.contractBalance)}</strong></article>{selected.totalContracted !== null && selected.executedValue !== null && <div className="financial-progress"><i style={{ width: `${Math.min(100, (selected.executedValue / selected.totalContracted) * 100)}%` }} /><span>{percentage(selected.executedValue, selected.totalContracted)} medido</span></div>}</div>
        <section className="contract-section"><h3>Fornecedor</h3><dl><div><dt>Empresa</dt><dd>{selected.supplier ?? "Não informado"}</dd></div><div><dt>CNPJ</dt><dd>{selected.supplierTaxId ?? "Não informado"}</dd></div></dl></section>
        <section className="contract-section"><h3>Dados da contratação</h3><dl><div><dt>Número da licitação</dt><dd>{selected.procurementNumber ?? "Não cadastrado"}</dd></div><div><dt>Número do contrato</dt><dd>{selected.contractNumber ?? "Não cadastrado"}</dd></div><div><dt>Data do contrato</dt><dd>{selected.contractDate ?? "Não informada"}</dd></div><div><dt>Ordem de serviço</dt><dd>{selected.serviceOrder ?? "Não informada"}</dd></div><div><dt>Início da obra</dt><dd>{selected.workStartDate ?? "Não informado"}</dd></div><div><dt>Limite de execução</dt><dd>{selected.executionDeadline ?? "Não informado"}</dd></div><div><dt>Término do contrato</dt><dd>{selected.contractEndDate ?? "Não informado"}</dd></div><div><dt>Tipo de recurso</dt><dd>{selected.resourceType ?? "Não informado"}</dd></div></dl></section>
        <section className="contract-section"><h3>Obra e acompanhamento</h3><dl><div><dt>Localização</dt><dd>{selected.address || "Não informada"}</dd></div><div><dt>Secretaria</dt><dd>{selected.department}</dd></div><div><dt>Tipo de intervenção</dt><dd>{selected.type || "Não informado"}</dd></div><div><dt>Progresso informado</dt><dd>{selected.progress !== null ? `${selected.progress}%` : "Não informado"}</dd></div><div><dt>Último registro</dt><dd>{selected.referenceDateLabel ?? "Data não informada"}</dd></div><div><dt>Medições registradas</dt><dd>{selected.measurements ?? "Não informado"}</dd></div></dl></section><section className="contract-section modal-location"><h3>Localização no mapa</h3><WorksMap works={[selected]} onSelect={() => {}} compact /></section>
        <p className="modal-note">Dados sincronizados diretamente do catálogo público EngeGOV. Valores, datas e informações contratuais são apresentados conforme o cadastro oficial.</p><a className="source-link" href={`https://www.google.com/maps?q=${selected.latitude},${selected.longitude}`} target="_blank" rel="noreferrer">Visualizar endereço no mapa ↗</a><a className="source-link" href="https://engegov.blumenau.sc.gov.br/portal-engegov/dashboard.xhtml?cidade=4898" target="_blank" rel="noreferrer">Consultar no EngeGOV ↗</a><div className="modal-actions"><button className="pdf-button" onClick={() => exportWorkPdf(selected)}>Gerar PDF</button><button className="primary" onClick={() => setSelected(null)}>Fechar</button></div></section></div>}
    </main>
  );
}
