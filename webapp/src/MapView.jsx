import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import MapboxDraw from "@mapbox/mapbox-gl-draw"; // maplibre compatible
import "maplibre-gl/dist/maplibre-gl.css";
import "@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css";

const API_KEY = "tiziR6gDGmKfFLW6h0Qv"; // Your MapTiler API Key

export default function MapView() {
  const mapRef = useRef(null);
  const mapEl = useRef(null);
  const drawRef = useRef(null);
  const [start, setStart] = useState("2024-06-01");
  const [end, setEnd] = useState("2024-08-01");
  const [cloud, setCloud] = useState(20);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (mapEl.current && !mapRef.current) {
      const map = new maplibregl.Map({
        container: mapEl.current,
        style: `https://api.maptiler.com/maps/streets/style.json?key=${API_KEY}`,
        center: [-60, -8],
        zoom: 4,
      });
      map.addControl(new maplibregl.NavigationControl(), "top-right");

      const draw = new MapboxDraw({
        displayControlsDefault: false,
        controls: { polygon: true, trash: true }
      });
      map.addControl(draw, "top-left");

      mapRef.current = map;
      drawRef.current = draw;
    }
    return () => mapRef.current && mapRef.current.remove();
  }, []);

  const submitJob = async () => {
    if (!drawRef.current || !mapRef.current) return;
    const fc = drawRef.current.getAll();
    if (!fc || !fc.features || fc.features.length === 0) {
      setStatus("Please draw a polygon first.");
      return;
    }
    const geom = fc.features[0].geometry;
    setStatus("Submitting...");
    try {
      const r = await fetch("/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aoi: { type: "Feature", geometry: geom, properties: {} },
          start_date: start,
          end_date: end,
          max_cloud: Number(cloud),
          collection: "sentinel-2-l2a"
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(JSON.stringify(data));
      setStatus(`Job queued: ${data.job_id}`);
    } catch (e) {
      setStatus(`Error: ${e}`);
    }
  };

  return (
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>
      <div ref={mapEl} style={{ height: "100%", width: "100%" }} />
      <div style={{
        position: "absolute", top: 10, right: 10, background: "#111a",
        color: "#fff", padding: 12, borderRadius: 8, fontSize: 14, backdropFilter: "blur(6px)"
      }}>
        <div style={{ marginBottom: 6 }}>
          <label>Start: </label>
          <input type="date" value={start} onChange={e=>setStart(e.target.value)} />
        </div>
        <div style={{ marginBottom: 6 }}>
          <label>End: </label>
          <input type="date" value={end} onChange={e=>setEnd(e.target.value)} />
        </div>
        <div style={{ marginBottom: 6 }}>
          <label>Max cloud: </label>
          <input type="number" min="0" max="100" value={cloud} onChange={e=>setCloud(e.target.value)} />
        </div>
        <button onClick={submitJob}>Submit STAC Job</button>
        <div style={{ marginTop: 8 }}>{status}</div>
      </div>
    </div>
  );
}
