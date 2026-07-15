"use client";

import { useMemo, useState } from "react";

type Work = {
  id: number;
  title: string;
  address: string;
  department: string;
  type: string;
  status: "Em andamento" | "Concluída" | "Paralisada";
  progress: number;
  updated: string;
  year: number;
};

const works: Work[] = [
  { id: 3913, title: "Passarela para pedestres e ciclistas da Prainha", address: "Rua Paraguay · Centro", department: "SEPLAN", type: "Projeto", status: "Em andamento", progress: 42, updated: "12 jul 2026", year: 2026 },
  { id: 3857, title: "Projetos de macrodrenagem — Lote 04", address: "Várias regiões", department: "SEMOB", type: "Projeto", status: "Em andamento", progress: 68, updated: "10 jul 2026", year: 2026 },
  { id: 3856, title: "Projetos de macrodrenagem — Lote 03", address: "Várias regiões", department: "SEMOB", type: "Projeto", status: "Em andamento", progress: 31, updated: "9 jul 2026", year: 2026 },
  { id: 3852, title: "Projetos de macrodrenagem — Lote 02", address: "Várias regiões", department: "SEMOB", type: "Projeto", status: "Em andamento", progress: 55, updated: "8 jul 2026", year: 2026 },
  { id: 3849, title: "Requalificação viária da Rua Santa Terezinha", address: "Rua Santa Terezinha", department: "SEMOB", type: "Execução de obra", status: "Em andamento", progress: 76, updated: "7 jul 2026", year: 2026 },
  { id: 3721, title: "Reforma da praça do bairro Velha", address: "Rua dos Caçadores · Velha", department: "SEMUDES", type: "Execução de obra", status: "Concluída", progress: 100, updated: "18 nov 2025", year: 2025 },
  { id: 3618, title: "Contenção de encosta e drenagem urbana", address: "Rua Hermann Tribess · Fortaleza", department: "SEMOB", type: "Execução de obra", status: "Paralisada", progress: 27, updated: "28 jun 2024", year: 2024 },
];

const statuses = ["Todas", "Em andamento", "Concluída", "Paralisada"];

export default function Home() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Todas");
  const [year, setYear] = useState(2026);
  const [selected, setSelected] = useState<Work | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return works.filter((work) => {
      const matchesStatus = status === "Todas" || work.status === status;
      const matchesQuery = !term || `${work.id} ${work.title} ${work.address} ${work.department}`.toLocaleLowerCase("pt-BR").includes(term);
      return matchesStatus && matchesQuery && work.year === year;
    });
  }, [query, status, year]);

  const termStart = year - ((year - 1) % 4);
  const termEnd = termStart + 3;

  function explore(targetStatus = "Todas") {
    setStatus(targetStatus);
    document.querySelector("#obras")?.scrollIntoView({ behavior: "smooth" });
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
            <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && explore()} placeholder="Busque por rua, bairro, obra ou código" aria-label="Buscar obras" />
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
          <div className="hero-card-content"><span className="live-dot" /> Dados públicos em um só lugar <strong>482 obras cadastradas</strong></div>
        </div>
      </section>

      <section className="summary" aria-label="Resumo por situação">
        <button onClick={() => explore("Em andamento")}><span className="stat-icon blue">↗</span><span><b>106</b><small>Em andamento</small></span><strong>21,99%</strong></button>
        <button onClick={() => explore("Concluída")}><span className="stat-icon green">✓</span><span><b>370</b><small>Concluídas</small></span><strong>76,76%</strong></button>
        <button onClick={() => explore("Paralisada")}><span className="stat-icon orange">Ⅱ</span><span><b>6</b><small>Paralisadas</small></span><strong>1,24%</strong></button>
        <button onClick={() => document.querySelector("#mapa")?.scrollIntoView({ behavior: "smooth" })}><span className="stat-icon purple">⌖</span><span><b>482</b><small>No mapa</small></span><strong>Ver mapa →</strong></button>
      </section>

      <section className="works-section" id="obras">
        <div className="section-heading">
          <div><span className="eyebrow">Consulta pública</span><h2>Encontre uma obra</h2><p>Use os filtros ou pesquise para ver apenas o que interessa.</p></div>
          <div className="updated"><span>↻</span><small>Dados demonstrativos</small><strong>Atualizados em 15 jul 2026</strong></div>
        </div>

        <div className="period-filter" aria-label="Período obrigatório de consulta">
          <div className="period-intro"><span>12</span><div><strong>Período obrigatório</strong><small>A consulta sempre considera uma janela de 12 meses.</small></div></div>
          <label><span>Ano de referência *</span><select required value={year} onChange={(event) => setYear(Number(event.target.value))} aria-required="true"><option value={2026}>jan–dez 2026</option><option value={2025}>jan–dez 2025</option><option value={2024}>jan–dez 2024</option><option value={2023}>jan–dez 2023</option><option value={2022}>jan–dez 2022</option><option value={2021}>jan–dez 2021</option><option value={2020}>jan–dez 2020</option><option value={2019}>jan–dez 2019</option><option value={2018}>jan–dez 2018</option></select></label>
          <div className="government-term"><span>Mandato municipal · 4 anos</span><strong>{termStart}–{termEnd}</strong><small>O ano selecionado pertence a este período de governo.</small></div>
        </div>

        <div className="filters">
          <label className="filter-search"><span>⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar nesta lista" aria-label="Buscar nesta lista" /></label>
          <div className="status-tabs" aria-label="Filtrar por situação">
            {statuses.map((item) => <button key={item} className={status === item ? "active" : ""} onClick={() => setStatus(item)}>{item}</button>)}
          </div>
        </div>

        <div className="result-count"><strong>{filtered.length}</strong> resultados em {year} · mandato {termStart}–{termEnd}</div>
        <div className="work-list">
          {filtered.map((work) => (
            <article className="work-card" key={work.id}>
              <div className="work-id"><span>Obra</span><strong>#{work.id}</strong></div>
              <div className="work-main">
                <div className={`badge ${work.status.toLowerCase().replace(" ", "-").normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`}>{work.status}</div>
                <h3>{work.title}</h3>
                <p>⌖ {work.address} <span>·</span> {work.department} <span>·</span> {work.type}</p>
                <div className="progress-row"><div className="progress"><i style={{ width: `${work.progress}%` }} /></div><strong>{work.progress}%</strong></div>
              </div>
              <div className="work-action"><small>Atualizada em {work.updated}</small><button onClick={() => setSelected(work)}>Ver detalhes <span>→</span></button></div>
            </article>
          ))}
          {!filtered.length && <div className="empty"><strong>Nenhuma obra encontrada neste período</strong><p>Tente retirar outro filtro ou escolher um novo período de 12 meses.</p><button onClick={() => { setQuery(""); setStatus("Todas"); }}>Limpar busca e situação</button></div>}
        </div>
      </section>

      <section className="map-section" id="mapa">
        <div className="map-copy"><span className="eyebrow">Visão por território</span><h2>Obras por toda Blumenau</h2><p>Veja onde os investimentos estão acontecendo e filtre por bairro ou situação.</p><button onClick={() => explore()}>Explorar lista completa →</button></div>
        <div className="large-map" aria-label="Representação visual do mapa de Blumenau"><span className="river" /><span className="district d1">Velha</span><span className="district d2">Centro</span><span className="district d3">Itoupava</span><i className="map-pin p1">106</i><i className="map-pin p2">64</i><i className="map-pin p3">32</i></div>
      </section>

      <section className="explain" id="entenda">
        <div><span className="eyebrow">Transparência sem complicação</span><h2>Entenda cada situação</h2></div>
        <div className="explain-grid">
          <article><span className="stat-icon blue">↗</span><h3>Em andamento</h3><p>Contrato assinado, obra iniciada ou prestes a começar, em execução ou aguardando quitação.</p></article>
          <article><span className="stat-icon green">✓</span><h3>Concluída</h3><p>Execução finalizada, pagamento concluído e obra entregue à comunidade.</p></article>
          <article><span className="stat-icon orange">Ⅱ</span><h3>Paralisada</h3><p>Obra com ordem de paralisação por pendência financeira, administrativa ou judicial.</p></article>
        </div>
        <div className="accountability-note"><span>4 anos</span><p><strong>Comparação por período de governo</strong>Cada mandato municipal é agrupado em quatro anos. Dentro dele, o cidadão consulta os dados ano a ano, sempre em intervalos obrigatórios de 12 meses.</p></div>
      </section>

      <section className="help" id="ajuda"><div><span>?</span><p><strong>Não encontrou o que procura?</strong> Fale com a equipe responsável pela transparência de obras.</p></div><a href="tel:+554733816931">Ligar (47) 3381-6931</a></section>

      <footer><div className="brand inverse"><span className="brand-mark">B</span><span><strong>Blumenau</strong><small>Prefeitura Municipal</small></span></div><p>Praça Victor Konder, 2 · Centro · Blumenau — SC · CEP 89010-904</p><p>Protótipo acadêmico de interface · Dados ilustrativos baseados no portal EngeGOV</p></footer>

      {selected && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close" onClick={() => setSelected(null)} aria-label="Fechar detalhes">×</button><span className="eyebrow">Obra #{selected.id}</span><h2 id="modal-title">{selected.title}</h2><div className={`badge ${selected.status.toLowerCase().replace(" ", "-").normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`}>{selected.status}</div><dl><div><dt>Localização</dt><dd>{selected.address}</dd></div><div><dt>Secretaria</dt><dd>{selected.department}</dd></div><div><dt>Tipo de intervenção</dt><dd>{selected.type}</dd></div><div><dt>Progresso informado</dt><dd>{selected.progress}%</dd></div></dl><p className="modal-note">Neste protótipo, os dados são demonstrativos. Em uma versão integrada, esta área exibiria contrato, valores, cronograma, medições, empresa responsável e documentos públicos.</p><button className="primary" onClick={() => setSelected(null)}>Entendi</button></section></div>}
    </main>
  );
}
