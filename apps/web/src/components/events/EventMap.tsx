import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { divIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';

// We use leaflet with the OpenStreetMap raster tiles
const pin = divIcon({
  className: '',
  html: `
    <span style="
      display:flex;align-items:center;justify-content:center;
      width:28px;height:28px;border-radius:9999px;
      background:#b07d25;border:3px solid #fff;
      box-shadow:0 3px 10px rgba(20,22,31,.35);
    ">
      <span style="width:8px;height:8px;border-radius:9999px;background:#fff;"></span>
    </span>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -16],
});

export function EventMap({
  latitude,
  longitude,
  venue,
  address,
  city,
}: {
  latitude: number;
  longitude: number;
  venue: string;
  address: string;
  city: string;
}) {
  return (
    <div className="relative isolate z-0 overflow-hidden rounded-xl ring-1 ring-ink-100">
      <MapContainer
        center={[latitude, longitude]}
        zoom={15}
        scrollWheelZoom={false}
        style={{ height: '320px', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[latitude, longitude]} icon={pin}>
          <Popup>
            <span className="block text-[13px] font-semibold">{venue}</span>
            <span className="block text-xs text-ink-500">
              {address}, {city}
            </span>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}

// Placeholder that is shown when an event has not coordinates (geolocation)
export function EventMapPlaceholder({ address, city }: { address: string; city: string }) {
  return (
    <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-ink-200 bg-white/60 px-6 text-center">
      <p className="text-sm font-medium text-ink-700">
        {address}, {city}
      </p>
      <p className="mt-1 text-xs text-ink-400">No map coordinates were provided for this venue.</p>
    </div>
  );
}