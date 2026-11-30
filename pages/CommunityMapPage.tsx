import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  MapPin,
  Search,
  Satellite,
  LocateFixed,
} from "lucide-react";

import GoogleCommunityMap, {
  type MapLocation,
} from "../src/components/maps/GoogleCommunityMap";

type CommunityLocation = MapLocation & {
  image: string;
};

const categories = [
  "All places",
  "Community",
  "Education",
  "Faith",
  "Recreation",
  "Local services",
];

const locations: CommunityLocation[] = [
  {
  name: "LourierPark Clinic",
  category: "Local services",
  description:
    "A local healthcare facility serving the LourierPark community.",
  image: "/images/Lourier_Park_Community_Center_Image006.jpg",
  coordinates: {
    lat: -29.181019620797063,
    lng: 26.170085839156062,
  },
},
  {
    name: "LourierPark Public Library",
    category: "Community",
    description:
      "The local public library serving residents of LourierPark and the surrounding community.",
    image: "/images/Lourier_Park_Community_Center_Image013.jpg",
    coordinates: {
      lat: -29.181081404415355,
      lng: 26.16975704236451,
    },
  },
  {
    name: "Community centre",
    category: "Community",
    description: "Community facility information will be added here.",
    image: "/images/Lourier_Park_Community_Center_Image016.jpg",
    coordinates: {
      lat: -29.181124809092754,
      lng: 26.16974710275582,
    },
  },
  {
    name: "LourierPark Primary School.",
    category: "Education",
    description:
      "Verified school details and contact information will appear here.",
    image: "/images/LP-primary-school.jpg",
    coordinates: {
      lat: -29.18042421131598,
      lng: 26.177046887216154,
    },
  },
  {
    name: "Bloemfontein School of Autism",
    category: "Education",
    description:
      "A special education school serving learners with autism in LourierPark.",
    image: "/images/LP-autism-center.png",
    coordinates: {
      lat: -29.180838710204384,
      lng: 26.17696642092147,
    },
  },
  {
    name: "Place of worship",
    category: "Faith",
    description: "A place of worship serving the LourierPark community.",
    image: "/images/LP-Church.jpg",
    coordinates: {
      lat: -29.17840512928573,
      lng: 26.17614240741463,
    },
  },
  {
    name: "Lourie Park Assemblies of God - Back To God",
    category: "Faith",
    description:
      "A local Assemblies of God church serving the LourierPark community.",
    image: "/images/Lourie Park Assemblies of God -Back To God.jpg",
    coordinates: {
      lat: -29.177663965397223,
      lng: 26.175416257220114,
    },
  },
  {
    name: "LourierPark Recreation Area & Play Park",
    category: "Recreation",
    description:
      "A neighbourhood outdoor space for children, families and community recreation.",
    image: "/images/LP-Park.jpg",
    coordinates: {
      lat: -29.181384912617236,
      lng: 26.17524752054181,
    },
  },
  {
    name: "LourierPark Sports Field",
    category: "Recreation",
    description:
      "A local sports field for outdoor activities, sports and community recreation.",
    image: "/images/LP-Soccer-ground.jpg",
    coordinates: {
      lat: -29.18170150540338,
      lng: 26.178422132292223,
    },
  },
  {
  name: "Rooidam",
  category: "Recreation",
  description:
    "A local dam and outdoor area near LourierPark, Bloemfontein.",
  image: "/images/Rooidam-2.jpg",
  coordinates: {
    lat: -29.188060029480564,
    lng: 26.1790743818408,
  },
},
  {
  name: "Boabab Tree Guest House",
  category: "Local services",
  description:
    "A guest house in LourierPark offering accommodation to visitors.",
  image: "/images/LP Guesthouse.jpg",
  coordinates: {
    lat: -29.180025050867364,
    lng: 26.168271467656268,
  },
},
];

export default function CommunityMapPage() {
  const [activeCategory, setActiveCategory] = useState("All places");
  const [search, setSearch] = useState("");
  const [selectedLocation, setSelectedLocation] =
    useState<CommunityLocation | null>(null);
  const [resetKey, setResetKey] = useState(0);

  const filteredLocations = locations.filter((location) => {
    const matchesCategory =
      activeCategory === "All places" || location.category === activeCategory;

    const searchTerm = search.trim().toLowerCase();

    const matchesSearch =
      location.name.toLowerCase().includes(searchTerm) ||
      location.description.toLowerCase().includes(searchTerm) ||
      location.category.toLowerCase().includes(searchTerm);

    return matchesCategory && matchesSearch;
  });

  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>("[data-reveal]");

    document.documentElement.classList.add("has-scroll-reveal");

    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      elements.forEach((element) => element.classList.add("is-visible"));

      return () => {
        document.documentElement.classList.remove("has-scroll-reveal");
      };
    }

    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            currentObserver.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -60px 0px",
      },
    );

    elements.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("has-scroll-reveal");
    };
  }, []);

  const mapSearchUrl =
    "https://www.google.com/maps/search/?api=1&query=LourierPark%2C+Bloemfontein%2C+South+Africa";

  const handleLocationClick = (location: CommunityLocation) => {
    if (!location.coordinates) return;
    setSelectedLocation(location);
  };

  const resetMap = () => {
    setSelectedLocation(null);
    setResetKey((previous) => previous + 1);
  };

  return (
    <main className="interior-page overflow-hidden bg-[#f7f8f5] text-[#092b40]">
      {/* HERO */}
      <section className="interior-hero map-page-hero group relative isolate flex min-h-[620px] items-end overflow-hidden bg-[#092b40]">
        <div className="interior-hero-image absolute inset-0 overflow-hidden">
          <img
            src="/images/LP-Road.jpg"
            alt="A street in LourierPark"
            className="h-full w-full object-cover transition-transform duration-[1800ms] ease-out group-hover:scale-105"
          />
        </div>

        <div className="interior-hero-overlay absolute inset-0" />

        <div className="container interior-hero-content relative z-10 mx-auto w-full px-6 pb-24 pt-32 md:px-12 lg:px-20">
          <span className="eyebrow" data-reveal="up">
            FIND YOUR WAY AROUND
          </span>

          <h1 data-reveal="up">
            Your community.
            <br />
            <em>On the map.</em>
          </h1>

          <p className="mt-6 max-w-xl" data-reveal="up">
            Explore LourierPark through satellite imagery, local streets and
            community facilities.
          </p>

          <div className="mt-10 flex items-center gap-3 text-white/70">
            <Satellite size={18} className="text-[#eca02c]" />
            <span className="text-xs tracking-[0.15em]">
              GOOGLE MAPS SATELLITE EXPERIENCE
            </span>
          </div>
        </div>

        <span className="interior-hero-index absolute bottom-7 right-6 z-10 md:right-12 lg:right-20">
          03 / COMMUNITY MAP
        </span>

        <div className="pointer-events-none absolute bottom-0 left-0 h-1 w-full bg-[#eca02c]" />
      </section>

      {/* DIRECTORY AND MAP */}
      <section className="section-pad community-map-page relative overflow-hidden">
        <div className="container relative z-10 mx-auto">
          <div className="section-topline" data-reveal="up">
            <div>
              <span className="eyebrow">LOCAL DIRECTORY</span>

              <h2 className="interior-heading">
                Find a place.
                <em> Find your way.</em>
              </h2>
            </div>

            <span className="listing-count">COMMUNITY PLACE FINDER</span>
          </div>

          {/* SEARCH */}
          <div className="map-search group" data-reveal="up">
            <Search size={19} className="shrink-0" />

            <input
              type="search"
              placeholder="Search places and facilities..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search community places"
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="mr-2 text-xs text-[#277a43]"
              >
                CLEAR
              </button>
            )}
          </div>

          {/* CATEGORY FILTERS */}
          <div className="map-category-filters" data-reveal="up">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className={activeCategory === category ? "active" : ""}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="map-directory-layout">
            {/* PLACES */}
            <div className="map-directory-list" data-reveal="left">
              <div className="map-results-heading">
                <span>PLACES & FACILITIES</span>
                <span className="tabular-nums">
                  {filteredLocations.length} RESULTS
                </span>
              </div>

              <div className="space-y-3">
                {filteredLocations.length > 0 ? (
                  filteredLocations.map((location, index) => (
                    <button
                      type="button"
                      key={location.name}
                      onClick={() => handleLocationClick(location)}
                      disabled={!location.coordinates}
                      aria-label={
                        location.coordinates
                          ? `Show ${location.name} on map`
                          : `${location.name} map position not yet verified`
                      }
                      className={`map-location-card group relative w-full overflow-hidden text-left transition-all duration-500 ${
                        location.coordinates
                          ? "cursor-pointer hover:-translate-y-1 hover:shadow-xl"
                          : "cursor-not-allowed opacity-80"
                      } ${
                        selectedLocation?.name === location.name
                          ? "ring-2 ring-[#277a43]"
                          : ""
                      }`}
                      style={{
                        animation:
                          "mapCardEnter 650ms cubic-bezier(.22,1,.36,1) both",
                        animationDelay: `${index * 90}ms`,
                      }}
                    >
                      <div className="relative shrink-0 overflow-hidden">
                        <img
                          src={location.image}
                          alt=""
                          loading="lazy"
                          className="transition-transform duration-700 ease-out group-hover:scale-110"
                        />
                      </div>

                      <div className="min-w-0">
                        <span className="eyebrow">{location.category}</span>

                        <h3 className="transition-colors duration-300 group-hover:text-[#277a43]">
                          {location.name}
                        </h3>

                        <p>{location.description}</p>

                        <span className="map-location-status">
                          <MapPin size={13} />
                          {location.coordinates
                            ? "View on satellite map"
                            : "Position awaiting verification"}
                        </span>
                      </div>

                      <div className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-0 bg-[#eca02c] transition-all duration-700 group-hover:w-full" />
                    </button>
                  ))
                ) : (
                  <div className="map-empty">
                    <Search
                      size={25}
                      className="mx-auto mb-4 text-[#277a43]/50"
                    />
                    <p>No matching places found.</p>
                  </div>
                )}
              </div>
            </div>

            {/* GOOGLE MAP */}
            <div
              className="map-placeholder group relative overflow-hidden"
              data-reveal="right"
            >
              <div className="relative h-[650px] w-full overflow-hidden">
                <GoogleCommunityMap
                  locations={locations}
                  selectedLocation={selectedLocation}
                  resetKey={resetKey}
                />

                <div className="pointer-events-none absolute left-4 top-4 z-[500] flex items-center gap-2 bg-[#092b40]/90 px-4 py-3 text-white shadow-lg">
                  <Satellite size={16} className="text-[#eca02c]" />
                  <span className="text-[10px] font-bold tracking-[0.15em]">
                    LOURIERPARK SATELLITE VIEW
                  </span>
                </div>

                <button
                  type="button"
                  onClick={resetMap}
                  className="absolute right-4 top-4 z-[500] flex items-center gap-2 bg-white px-4 py-3 text-xs font-semibold text-[#092b40] shadow-lg transition-colors hover:bg-[#e9efea]"
                >
                  <LocateFixed size={16} />
                  Neighbourhood view
                </button>
              </div>

              <div className="map-placeholder-footer">
                <div>
                  <strong>Explore LourierPark</strong>

                  <p>
                    Explore satellite imagery, street names and Google Maps
                    points of interest.
                  </p>
                </div>

                <a
                  href={mapSearchUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open LourierPark in Google Maps"
                  className="transition-all duration-300 hover:-translate-y-1 hover:bg-[#277a43] hover:text-white"
                >
                  <ArrowUpRight size={19} />
                </a>
              </div>
            </div>
          </div>

          <p className="map-disclaimer" data-reveal="up">
            Map imagery, street labels and points of interest are provided by
            Google Maps. Community facility positions will be added after
            verification.
          </p>
        </div>
      </section>
    </main>
  );
}
