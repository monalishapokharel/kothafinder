// All Leaflet code lives here so it can be lazy-loaded only on pages with a map.
import { useEffect } from "react";
import { Link } from "react-router";
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { npr } from "../api.jsx";

export const KATHMANDU = [27.7, 85.33];

const Tiles = () => (
  <TileLayer
    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    maxZoom={19}
  />
);

// A CSS pin, so we don't depend on Leaflet's marker image files.
const pin = L.divIcon({
  className: "",
  html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;background:#047857;transform:rotate(-45deg);border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 22],
});

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 15);
    else if (points.length > 1) map.fitBounds(points, { padding: [30, 30], maxZoom: 15 });
  }, [map, points]);
  return null;
}

/** Search results: one dot per listing that has a location. */
export function ResultsMap({ listings, className = "h-96" }) {
  const located = listings.filter((l) => l.lat != null && l.lng != null);
  const points = located.map((l) => [l.lat, l.lng]);
  return (
    <div className={`relative overflow-hidden rounded-lg border border-stone-200 ${className}`}>
      <MapContainer center={KATHMANDU} zoom={12} scrollWheelZoom={false} className="h-full w-full">
        <Tiles />
        <FitBounds points={points} />
        {located.map((l) => (
          <CircleMarker key={l.id} center={[l.lat, l.lng]} radius={9}
            pathOptions={{ color: "#fff", weight: 2, fillColor: "#047857", fillOpacity: 0.9 }}>
            <Popup>
              <Link to={`/listings/${l.id}`} className="font-medium">{l.title}</Link>
              <br />
              {npr(l.rentNpr)} / month
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      {listings.length > 0 && located.length < listings.length && (
        <p className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded bg-white/90 px-2 py-0.5 text-xs text-stone-600">
          {listings.length - located.length} result(s) have no map pin
        </p>
      )}
    </div>
  );
}

/** Listing page: one pin. */
export function SpotMap({ lat, lng, className = "h-64" }) {
  return (
    <div className={`overflow-hidden rounded-lg border border-stone-200 ${className}`}>
      <MapContainer center={[lat, lng]} zoom={15} scrollWheelZoom={false} className="h-full w-full">
        <Tiles />
        <Marker position={[lat, lng]} icon={pin} />
      </MapContainer>
    </div>
  );
}

function ClickToSet({ onChange }) {
  useMapEvents({ click: (e) => onChange({ lat: round(e.latlng.lat), lng: round(e.latlng.lng) }) });
  return null;
}

const round = (n) => Math.round(n * 1e6) / 1e6;

/** Listing form: click or drag to set the location. */
export function LocationPicker({ value, onChange }) {
  const has = value.lat != null && value.lng != null;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-medium text-stone-700">Location on map (click to place the pin)</span>
        {has && (
          <button type="button" onClick={() => onChange({ lat: null, lng: null })} className="text-stone-500 hover:underline">
            Clear
          </button>
        )}
      </div>
      <div className="h-72 overflow-hidden rounded-lg border border-stone-300">
        <MapContainer center={has ? [value.lat, value.lng] : KATHMANDU} zoom={has ? 15 : 12} className="h-full w-full">
          <Tiles />
          <ClickToSet onChange={onChange} />
          {has && (
            <Marker position={[value.lat, value.lng]} icon={pin} draggable
              eventHandlers={{
                dragend: (e) => {
                  const p = e.target.getLatLng();
                  onChange({ lat: round(p.lat), lng: round(p.lng) });
                },
              }} />
          )}
        </MapContainer>
      </div>
      <p className="mt-1 text-xs text-stone-500">
        Renters see this pin. Place it on the street or chowk if you'd rather not show the exact house.
      </p>
    </div>
  );
}
