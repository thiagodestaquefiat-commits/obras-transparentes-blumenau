"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type MapWork = {
  id: string;
  title: string;
  address: string;
  department: string;
  type: string;
  status: "Em andamento" | "Concluída" | "Paralisada";
  latitude: number;
  longitude: number;
};

type Props = {
  works: MapWork[];
  onSelect: (work: MapWork) => void;
  compact?: boolean;
};

const mapStatuses = ["Todas", "Em andamento", "Concluída", "Paralisada"] as const;
const statusMarker = {
  "Em andamento": { symbol: "↗", className: "andamento", label: "Em andamento" },
  "Concluída": { symbol: "✓", className: "concluida", label: "Concluída" },
  "Paralisada": { symbol: "×", className: "paralisada", label: "Paralisada" },
};

function normalized(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

function establishmentCategory(work: MapWork) {
  const text = normalized(`${work.title} ${work.address}`);
  if (/mercado|feira|comerc|abastecimento/.test(text)) return "Mercados e comércio";
  if (/escola|educa|creche|cei\b|ebm\b|quadra escolar|centro infantil/.test(text)) return "Escolas e educação";
  if (/saude|hospital|ambulator|ubs\b|esf\b|policlin|farmacia/.test(text)) return "Saúde";
  if (/parque|praca|esport|ginasio|campo|lazer|pista|ciclov/.test(text)) return "Lazer e esporte";
  if (/rua|ponte|passarela|viaduto|paviment|drenagem|calcada|sinaliza|terminal|corredor|ribeirao/.test(text)) return "Mobilidade e infraestrutura";
  if (/centro comunit|assistencia|cras\b|abrigo|habitacao/.test(text)) return "Atendimento social";
  if (/museu|teatro|cultura|turismo|biblioteca/.test(text)) return "Cultura e turismo";
  if (/sede|predio|administr|secretaria|arquivo publico/.test(text)) return "Prédios públicos";
  return "Outros estabelecimentos";
}

function escapeMapText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export default function WorksMap({ works, onSelect, compact = false }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const [mapStatus, setMapStatus] = useState<(typeof mapStatuses)[number]>("Todas");
  const [department, setDepartment] = useState("Todas");
  const [category, setCategory] = useState("Todas");
  const [maximized, setMaximized] = useState(false);

  const departments = useMemo(() => ["Todas", ...Array.from(new Set(works.map((work) => work.department).filter(Boolean))).sort()], [works]);
  const categories = useMemo(() => ["Todas", ...Array.from(new Set(works.map(establishmentCategory))).sort()], [works]);
  const statusCounts = useMemo(() => works.reduce<Record<string, number>>((counts, work) => {
    counts[work.status] = (counts[work.status] ?? 0) + 1;
    return counts;
  }, {}), [works]);
  const visibleMapWorks = useMemo(() => works.filter((work) =>
    (mapStatus === "Todas" || work.status === mapStatus)
    && (department === "Todas" || work.department === department)
    && (category === "Todas" || establishmentCategory(work) === category)), [works, mapStatus, department, category]);

  useEffect(() => {
    if (!departments.includes(department)) setDepartment("Todas");
    if (!categories.includes(category)) setCategory("Todas");
  }, [departments, categories, department, category]);

  useEffect(() => {
    let cancelled = false;
    async function renderMap() {
      if (!containerRef.current) return;
      const module = await import("leaflet");
      if (cancelled || !containerRef.current) return;
      const L = module.default;
      if (!mapRef.current) {
        mapRef.current = L.map(containerRef.current, { scrollWheelZoom: true, zoomControl: true, touchZoom: true, doubleClickZoom: true }).setView([-26.915, -49.07], 12);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 }).addTo(mapRef.current);
      }
      if (layerRef.current) layerRef.current.remove();
      const group = L.layerGroup().addTo(mapRef.current);
      layerRef.current = group;
      const bounds: Array<[number, number]> = [];
      for (const work of visibleMapWorks) {
        if (!Number.isFinite(work.latitude) || !Number.isFinite(work.longitude)) continue;
        bounds.push([work.latitude, work.longitude]);
        const marker = statusMarker[work.status];
        L.marker([work.latitude, work.longitude], {
          icon: L.divIcon({
            className: `status-map-marker status-map-marker--${marker.className}`,
            html: `<span aria-hidden="true">${marker.symbol}</span>`,
            iconSize: compact ? [34, 34] : [30, 30],
            iconAnchor: compact ? [17, 17] : [15, 15],
          }),
          title: `${marker.label}: obra ${work.id}`,
        })
          .bindTooltip(`<strong>${marker.symbol} Obra #${escapeMapText(work.id)} · ${escapeMapText(marker.label)}</strong><br>${escapeMapText(work.title)}<br><small>${escapeMapText(work.department)} · ${escapeMapText(establishmentCategory(work))}</small>`, { direction: "top" })
          .on("click", () => onSelect(work))
          .addTo(group);
      }
      if (bounds.length === 1) mapRef.current.setView(bounds[0], 16);
      else if (bounds.length > 1) mapRef.current.fitBounds(bounds, { padding: [25, 25], maxZoom: 15 });
      setTimeout(() => mapRef.current?.invalidateSize(), 0);
    }
    renderMap();
    return () => { cancelled = true; };
  }, [visibleMapWorks, onSelect, compact]);

  useEffect(() => () => {
    layerRef.current?.remove();
    mapRef.current?.remove();
    layerRef.current = null;
    mapRef.current = null;
  }, []);

  useEffect(() => {
    if (compact) return;
    const previousOverflow = document.body.style.overflow;
    if (maximized) document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMaximized(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    const resizeTimer = window.setTimeout(() => mapRef.current?.invalidateSize(), 120);
    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [maximized, compact]);

  const mapCanvas = <div ref={containerRef} className={compact ? "works-map-canvas compact" : "works-map-canvas"} aria-label={`Mapa interativo com ${visibleMapWorks.length} obras`} />;
  if (compact) return mapCanvas;

  return <div className={`works-map-shell ${maximized ? "maximized" : ""}`}>
    <div className="map-filter-panel" aria-label="Filtros do mapa">
      <div className="map-status-buttons" role="group" aria-label="Separar obras por status">
        {mapStatuses.map((item) => {
          const marker = item === "Todas" ? null : statusMarker[item];
          const count = item === "Todas" ? works.length : (statusCounts[item] ?? 0);
          return <button key={item} className={mapStatus === item ? "active" : ""} data-map-status={item} onClick={() => setMapStatus(item)}>
            {marker && <i className={`map-filter-icon ${marker.className}`} aria-hidden="true">{marker.symbol}</i>}
            <span>{item}<small>{count}</small></span>
          </button>;
        })}
      </div>
      <div className="map-select-filters">
        <label><span>Secretaria</span><select value={department} onChange={(event) => setDepartment(event.target.value)}>{departments.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label><span>Tipo de estabelecimento</span><select value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select><small>Categoria estimada pelo nome da obra.</small></label>
        <button className="map-fullscreen-button" aria-pressed={maximized} aria-label={maximized ? "Sair da tela cheia do mapa" : "Abrir mapa em tela cheia"} onClick={() => setMaximized((value) => !value)}><span aria-hidden="true">{maximized ? "×" : "⛶"}</span>{maximized ? "Sair da tela cheia" : "Tela cheia"}</button>
        <button className="map-clear-filters" onClick={() => { setMapStatus("Todas"); setDepartment("Todas"); setCategory("Todas"); }}>Limpar filtros</button>
        <strong className="map-visible-count" aria-live="polite">{visibleMapWorks.length} no mapa</strong>
      </div>
    </div>
    {mapCanvas}
  </div>;
}
