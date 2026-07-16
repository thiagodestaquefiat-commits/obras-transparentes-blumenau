"use client";

import { useEffect, useRef } from "react";

type MapWork = {
  id: string;
  title: string;
  address: string;
  status: "Em andamento" | "Concluída" | "Paralisada";
  latitude: number;
  longitude: number;
};

type Props = {
  works: MapWork[];
  onSelect: (work: MapWork) => void;
  compact?: boolean;
};

const statusColors = { "Em andamento": "#0878ca", "Concluída": "#16835f", "Paralisada": "#c66018" };

function escapeMapText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export default function WorksMap({ works, onSelect, compact = false }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);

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
      for (const work of works) {
        if (!Number.isFinite(work.latitude) || !Number.isFinite(work.longitude)) continue;
        bounds.push([work.latitude, work.longitude]);
        L.circleMarker([work.latitude, work.longitude], { radius: compact ? 8 : 6, color: "#ffffff", weight: 2, fillColor: statusColors[work.status], fillOpacity: 0.9 })
          .bindTooltip(`<strong>Obra #${escapeMapText(work.id)}</strong><br>${escapeMapText(work.title)}<br><small>${escapeMapText(work.address || "Endereço não informado")}</small>`, { direction: "top" })
          .on("click", () => onSelect(work))
          .addTo(group);
      }
      if (bounds.length === 1) mapRef.current.setView(bounds[0], 16);
      else if (bounds.length > 1) mapRef.current.fitBounds(bounds, { padding: [25, 25], maxZoom: 15 });
      setTimeout(() => mapRef.current?.invalidateSize(), 0);
    }
    renderMap();
    return () => { cancelled = true; };
  }, [works, onSelect, compact]);

  useEffect(() => () => {
    layerRef.current?.remove();
    mapRef.current?.remove();
    layerRef.current = null;
    mapRef.current = null;
  }, []);

  return <div ref={containerRef} className={compact ? "works-map-canvas compact" : "works-map-canvas"} aria-label={`Mapa interativo com ${works.length} obras`} />;
}
