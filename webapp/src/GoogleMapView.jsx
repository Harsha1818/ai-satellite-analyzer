import { useEffect, useRef, useState } from "react";
import { Loader } from "@googlemaps/js-api-loader";

const API_URL = import.meta.env.VITE_API_URL || "";
const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY || "";

export default function GoogleMapView() {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const drawingRef = useRef(null);
  const polygonRef = useRef(null);

  const [start, setStart] = useState("2024-06-01");
  const [end, setEnd] = useState("2024-08-01");
  const [cloud, setCloud] = useState(20);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;

    const loader = new Loader({
      apiKey: GOOGLE_KEY,
      version: "weekly",
      libraries: ["drawing"], // needed for DrawingManager
    });

    loader.load().then(() => {
      const google = window.google;

      const map = new google.maps.Map(mapEl.current, {
        center: { lat: -8, lng: -60 }, // Amazon-ish
        zoom: 4,
        mapTypeId: "terrain",
        streetViewControl: false,
        fullscreenControl: false,
      });
      mapRef.current = map;

      const drawingManager = new google.maps.drawing.DrawingManager({
        drawingMode: google.maps.drawing.OverlayType.POLYGON,
        drawingControl: true,
        drawingControlOptions: {
          position: google.maps.ControlPosition.TOP_LEFT,
          drawingModes: [google.maps.drawing.OverlayType.POLYGON],
        },
        polygonOptions: {
          fillColor: "#3b82f6",
          fillOpacity: 0.15,
          strokeWeight: 2,
          clickable: true,
          editable: true,
          zIndex: 1,
        },
      });
      drawingManager.setMap(map);
      drawingRef.current = drawingManager;

      google.maps.event.addListener(drawingManager, "overlaycomplete", (e) => {
        if (e.type === google.maps.drawing.OverlayType.POLYGON) {
          // remove previous polygon if any
          if (polygonRef.current) polygonRef.current.setMap(null);
          polygonRef.current = e.overlay;
          drawingManager.setDrawingMode(null); // stop drawing after first polygon
        }
      });
    });
  }, []);

  function polygonToGeoJSON() {
    const google = window.google;
    const poly = polygonRef.current;
    if (!poly) return null;

    const path = poly.getPath();
    const coords = [];
    for (let i = 0; i < path.getLength(); i++) {
      const p = path.getAt(i);
      coords.push([p.lng(), p.lat()]);
    }
    // close the ring
    if (coords.length && (coords[0][0] !== coords[coords.length-1][0] || coords[0][1] !== coords[coords.length-1][1])) {
      coords.push(coords[0]);
    }
    return {
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [coords],
      },
    };
  }

  const submitJob = async () => {
    const aoiFeature = polygonToGeoJSON();
    if (!aoiFeature) {
      setStatus("Please draw a polygon first.");
      return;
    }
    setStatus("Submitting...");
    try {
      const r = await fetch(`${API_URL}/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aoi: aoiFeature,
          start_date: start,
          end_date: end,
          max_cloud: Number(cloud),
          collection: "sentinel-2-l2a",
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.detail || JSON.stringify(data));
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
        color: "#fff", padding: 12, borderRadius: 8, fontSize: 14, backdropFilter: "blur(6px)", minWidth: 180
      }}>
        <div style={{ marginBottom: 6 }}>
          <label>Start: </label>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div style={{ marginBottom: 6 }}>
          <label>End: </label>
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <div style={{ marginBottom: 6 }}>
          <label>Max cloud: </label>
          <input type="number" min="0" max="100" value={cloud} onChange={(e) => setCloud(e.target.value)} />
        </div>
        <button onClick={submitJob}>Submit STAC Job</button>
        <div style={{ marginTop: 8 }}>{status}</div>
      </div>
    </div>
  );
}
