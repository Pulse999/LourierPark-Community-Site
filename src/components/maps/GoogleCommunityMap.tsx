
import { useEffect, useRef, useState } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";

export type MapLocation = {
  name: string;
  category: string;
  description: string;
  coordinates: {
    lat: number;
    lng: number;
  } | null;
};

type GoogleCommunityMapProps = {
  locations: MapLocation[];
  selectedLocation: MapLocation | null;
  resetKey: number;
};

const LOURIERPARK_CENTER = {
  lat: -29.1843713,
  lng: 26.1663131,
};

const DEFAULT_ZOOM = 16;

// Add verified community boundary coordinates here later.
const LOURIERPARK_BOUNDARY: google.maps.LatLngLiteral[] = [];

let mapsPromise: Promise<google.maps.MapsLibrary> | null = null;

function loadGoogleMaps() {
  if (!mapsPromise) {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
      throw new Error(
        "Google Maps API key is missing. Check your .env.local file."
      );
    }

    setOptions({ key: apiKey, v: "weekly" });

    mapsPromise = importLibrary("maps") as Promise<google.maps.MapsLibrary>;
  }

  return mapsPromise;
}

export default function GoogleCommunityMap({
  locations,
  selectedLocation,
  resetKey,
}: GoogleCommunityMapProps) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markers = useRef<
    { location: MapLocation; marker: google.maps.Marker }[]
  >([]);
  const infoWindow = useRef<google.maps.InfoWindow | null>(null);

  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function initializeMap() {
      try {
        const { Map } = await loadGoogleMaps();

        if (cancelled || !mapElement.current) return;

        const map = new Map(mapElement.current, {
          center: LOURIERPARK_CENTER,
          zoom: DEFAULT_ZOOM,
          minZoom: 13,
          maxZoom: 21,
          mapTypeId: "hybrid",
          mapTypeControl: true,
          streetViewControl: true,
          fullscreenControl: true,
          zoomControl: true,
          gestureHandling: "greedy",
          clickableIcons: true,
        });

        mapInstance.current = map;
        infoWindow.current = new google.maps.InfoWindow();

        if (LOURIERPARK_BOUNDARY.length >= 3) {
          new google.maps.Polygon({
            paths: LOURIERPARK_BOUNDARY,
            strokeColor: "#eca02c",
            strokeOpacity: 1,
            strokeWeight: 3,
            fillColor: "#eca02c",
            fillOpacity: 0.12,
            map,
          });
        }

        markers.current = locations
          .filter((location) => location.coordinates)
          .map((location) => {
            const marker = new google.maps.Marker({
              position: location.coordinates!,
              map,
              title: location.name,
              animation: google.maps.Animation.DROP,
            });

            marker.addListener("click", () => {
              infoWindow.current?.setContent(`
                <div style="padding:8px;max-width:220px">
                  <strong>${location.name}</strong>
                  <p>${location.category}</p>
                  <p>${location.description}</p>
                </div>
              `);

              infoWindow.current?.open({ map, anchor: marker });
            });

            return { location, marker };
          });

        setError("");
      } catch (err) {
        console.error("Google Maps loading error:", err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load Google Maps."
          );
        }
      }
    }

    void initializeMap();

    return () => {
      cancelled = true;

      markers.current.forEach(({ marker }) => marker.setMap(null));
      markers.current = [];
      mapInstance.current = null;
      infoWindow.current = null;
    };
  }, [locations]);

  // Focus the map on the selected directory entry.
  useEffect(() => {
    if (!selectedLocation?.coordinates || !mapInstance.current) return;

    const map = mapInstance.current;

    map.panTo(selectedLocation.coordinates);
    map.setZoom(19);

    const selectedMarker = markers.current.find(
      ({ location }) => location.name === selectedLocation.name
    );

    if (selectedMarker) {
      infoWindow.current?.setContent(`
        <div style="padding:8px">
          <strong>${selectedLocation.name}</strong>
          <p>${selectedLocation.category}</p>
          <p>${selectedLocation.description}</p>
        </div>
      `);

      infoWindow.current?.open({
        map,
        anchor: selectedMarker.marker,
      });
    }
  }, [selectedLocation]);

  // Return to the original neighbourhood view.
  useEffect(() => {
    if (!mapInstance.current || resetKey === 0) return;

    mapInstance.current.panTo(LOURIERPARK_CENTER);
    mapInstance.current.setZoom(DEFAULT_ZOOM);
    infoWindow.current?.close();
  }, [resetKey]);

  if (error) {
    return (
      <div className="flex h-[650px] items-center justify-center bg-[#e9efea] p-8 text-center">
        <div>
          <h3 className="mb-2 font-semibold text-[#092b40]">
            Map unavailable
          </h3>
          <p className="text-sm text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mapElement}
      className="h-[650px] w-full"
      aria-label="Interactive satellite map of LourierPark"
    />
  );
}
