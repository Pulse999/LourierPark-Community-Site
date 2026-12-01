
import { useState } from "react";
import {
  ArrowUpRight,
  Camera,
  MapPin,
  Trees,
  X,
  ChevronLeft,
  ChevronRight,
  Images,
} from "lucide-react";
import { Link } from "react-router-dom";

type Destination = {
  id: string;
  number: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  story: string;
  importance: string;
  facts: string[];
  highlights: string[];
  images: string[];
  location: string;
};

const destinations: Destination[] = [
  {
    id: "play-park",
    number: "01",
    name: "LourierPark Play Park",
    category: "PLAY • FAMILY • OUTDOORS",
    tagline: "A little space for play, laughter and growing up.",
    description:
      "Located in the heart of LourierPark, the Play Park offers children and families an open space to enjoy the outdoors, spend time together and create lasting memories. From playground adventures to peaceful afternoons surrounded by nature, it is a shared neighbourhood space where everyday moments bring our community closer together.",
    story:
      "Every neighbourhood has places that bring people together, and the LourierPark Play Park is one of those special spaces. It provides an opportunity for children to enjoy outdoor activities while families connect and neighbours share moments together. We are working to preserve the story of this space by gathering photographs, memories and contributions from residents. Whether you have visited the park for years or recently discovered it, your memories and experiences form part of its story.",
    importance:
      "Community spaces play an important role in creating neighbourhoods where people feel connected and welcome. Parks give children room to explore, play and develop, while offering parents and families an opportunity to spend meaningful time outdoors.",
    facts: [
      "A neighbourhood recreational space for children and families.",
      "An opportunity to enjoy outdoor activities close to home.",
      "A place whose memories and history can be shared by residents.",
    ],
    highlights: [
      "Outdoor play and recreation",
      "Family time and community memories",
      "A shared neighbourhood space",
    ],
    images: [
      "/images/LP-Park.jpg",
      "/images/Park/Park1.png",
      "/images/Park/Park2.png",
      "/images/Park/Park3.png",
      "/images/Park/Park4.png",
      "/images/Park/Park5.png",
      "/images/Park/Park6.png",
      "/images/Park/Park7.png",
    ],
    location:
      "https://www.google.com/maps/search/?api=1&query=-29.181384912617236%2C26.17524752054181",
  },
  {
    id: "rooidam",
    number: "02",
    name: "Rooidam",
    category: "NATURE • SCENERY • RECREATION",
    tagline: "A local outdoor destination with its own character.",
    description:
      "Rooidam is a local dam and outdoor area near LourierPark, offering a different side of the neighbourhood to explore and appreciate.",
    story:
      "Every neighbourhood has places that become part of its identity. Rooidam is one of the local places we want to document through photographs, resident memories and stories about its connection to the surrounding area.",
    importance:
      "Local outdoor spaces give residents opportunities to appreciate their surroundings, connect with nature and create lasting memories.",
    facts: [
      "A local dam and outdoor area near LourierPark.",
      "A distinctive part of the area's surrounding landscape.",
      "A place where residents can contribute photographs and memories.",
    ],
    highlights: [
      "Local scenery and surroundings",
      "Outdoor exploration",
      "Community memories and stories",
    ],
    images: [
      "/images/Rooidam-2.jpg",
    ],
    location:
      "https://www.google.com/maps/search/?api=1&query=-29.188060029480564%2C26.1790743818408",
  },
];

export default function ParksAndRecreationPage() {
  const [activeDestination, setActiveDestination] = useState("play-park");
  const [activePhoto, setActivePhoto] = useState<string | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const selected =
    destinations.find((item) => item.id === activeDestination) ??
    destinations[0];

  const openPhoto = (index: number) => {
    setActivePhotoIndex(index);
    setActivePhoto(selected.images[index]);
  };

  const changePhoto = (direction: number) => {
    const nextIndex =
      (activePhotoIndex + direction + selected.images.length) %
      selected.images.length;

    setActivePhotoIndex(nextIndex);
    setActivePhoto(selected.images[nextIndex]);
  };

  return (
    <main className="overflow-hidden bg-[#f7f8f5] text-[#092b40]">
      {/* HERO */}
      <section className="relative flex min-h-[430px] items-end overflow-hidden bg-[#092b40]">
        <img
          src="/images/LP-Park.jpg"
          alt="LourierPark outdoor recreation area"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#092b40]/95 via-[#092b40]/60 to-transparent" />

        <div className="container relative z-10 mx-auto px-6 pb-20 pt-36 md:px-12 lg:px-20">
          <span className="eyebrow">EXPLORE THE OUTDOORS</span>

          <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-tight text-white md:text-7xl">
            Room to play.
            <br />
            <em className="text-[#eca02c]">Places to explore.</em>
          </h1>

          <p className="mt-6 max-w-xl text-sm leading-7 text-white/75 md:text-base">
            Discover the outdoor spaces and recreational destinations that
            form part of life in LourierPark.
          </p>

          <div className="mt-8 flex items-center gap-3 text-xs tracking-[0.16em] text-white/70">
            <Trees size={19} className="text-[#eca02c]" />
            PARKS & RECREATION · LOURIERPARK
          </div>
        </div>

        <div className="absolute bottom-0 left-0 h-1 w-full bg-[#eca02c]" />
      </section>

      {/* INTRODUCTION AND DESTINATION SELECTOR */}
      <section className="section-pad">
        <div className="container mx-auto">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-end">
            <div>
              <span className="eyebrow">MORE THAN PLACES</span>
              <h2 className="interior-heading mt-5">
                Discover our
                <br />
                <em>outdoor spaces.</em>
              </h2>
            </div>

            <p className="max-w-xl text-sm leading-8 text-[#667780]">
              From spaces where children can play to local outdoor destinations
              worth discovering, these places are part of what makes our
              neighbourhood special. Explore their stories and help us
              preserve their memories.
            </p>
          </div>

          <div className="mt-14 grid gap-4 md:grid-cols-2">
            {destinations.map((destination) => (
              <button
                key={destination.id}
                type="button"
                onClick={() => setActiveDestination(destination.id)}
                className={`group flex items-center justify-between border bg-white p-6 text-left transition-all duration-300 ${
                  activeDestination === destination.id
                    ? "border-[#277a43] shadow-lg"
                    : "border-[#dce3dc] hover:-translate-y-1 hover:border-[#277a43]"
                }`}
              >
                <div className="flex items-center gap-5">
                  <span className="flex h-12 w-12 items-center justify-center bg-[#e9efea] text-[#277a43]">
                    {destination.id === "play-park" ? (
                      <Trees size={22} />
                    ) : (
                      <MapPin size={22} />
                    )}
                  </span>

                  <div>
                    <span className="eyebrow">
                      {destination.number} / DESTINATION
                    </span>
                    <h3 className="mt-1 font-serif text-xl">
                      {destination.name}
                    </h3>
                  </div>
                </div>

                <ArrowUpRight
                  size={19}
                  className="text-[#277a43] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* DESTINATION PROFILE */}
      <section className="border-t border-[#dce3dc] py-20 md:py-28">
        <div className="container mx-auto px-6 md:px-12 lg:px-20">
          <div
            key={selected.id}
            className="grid gap-12 lg:grid-cols-2 lg:gap-20"
          >
            {/* PHOTO GALLERY */}
            <div>
              <div className="group relative overflow-hidden bg-[#e9efea]">
                <img
                  src={selected.images[0]}
                  alt={selected.name}
                  className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />

                <button
                  type="button"
                  onClick={() => openPhoto(0)}
                  className="absolute bottom-5 right-5 flex items-center gap-2 bg-[#092b40] px-5 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#277a43]"
                >
                  <Images size={16} />
                  View photographs
                </button>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-3">
                {selected.images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => openPhoto(index)}
                    className="overflow-hidden border border-transparent transition hover:border-[#277a43]"
                    aria-label={`View photograph ${index + 1}`}
                  >
                    <img
                      src={image}
                      alt={`${selected.name} photograph ${index + 1}`}
                      className="aspect-square w-full object-cover transition-transform duration-500 hover:scale-110"
                    />
                  </button>
                ))}
              </div>

              <p className="mt-3 text-xs text-[#82908e]">
                {selected.images.length} photograph
                {selected.images.length === 1 ? "" : "s"} in this gallery
              </p>
            </div>

            {/* STORY AND INFORMATION */}
            <div>
              <span className="eyebrow">
                {selected.number} / {selected.category}
              </span>

              <div className="mt-5 flex items-center gap-2 text-[#277a43]">
                <Trees size={19} />
                <span className="text-[10px] font-bold tracking-[0.17em]">
                  PARKS & RECREATION
                </span>
              </div>

              <h2 className="mt-5 font-serif text-4xl leading-tight md:text-5xl">
                {selected.name}
              </h2>

              <p className="mt-5 font-serif text-lg leading-8 text-[#277a43]">
                {selected.tagline}
              </p>

              <p className="mt-6 text-sm leading-8 text-[#718087]">
                {selected.description}
              </p>

              <div className="my-8 border-t border-[#dce3dc]" />

              <h3 className="font-serif text-2xl">Its story</h3>
              <p className="mt-3 text-sm leading-8 text-[#718087]">
                {selected.story}
              </p>

              <div className="my-8 border-t border-[#dce3dc]" />

              <h3 className="font-serif text-2xl">Why it matters</h3>
              <p className="mt-3 text-sm leading-8 text-[#718087]">
                {selected.importance}
              </p>

              <div className="mt-9 grid gap-8 sm:grid-cols-2">
                <div>
                  <h3 className="font-serif text-xl">Did you know?</h3>
                  <ul className="mt-4 space-y-3">
                    {selected.facts.map((fact) => (
                      <li
                        key={fact}
                        className="flex gap-3 text-xs leading-6 text-[#718087]"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#eca02c]" />
                        {fact}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-serif text-xl">Community highlights</h3>
                  <ul className="mt-4 space-y-3">
                    {selected.highlights.map((highlight) => (
                      <li
                        key={highlight}
                        className="flex gap-3 text-xs leading-6 text-[#718087]"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#277a43]" />
                        {highlight}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <a
                href={selected.location}
                target="_blank"
                rel="noreferrer"
                className="mt-10 inline-flex items-center gap-2 border-b border-[#277a43] pb-2 text-sm font-semibold text-[#277a43] transition-colors hover:text-[#eca02c]"
              >
                <MapPin size={16} />
                Find this destination
                <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* COMMUNITY CONTRIBUTION */}
      <section className="bg-[#092b40] px-6 py-20 text-white md:px-12 md:py-24">
        <div className="container mx-auto grid gap-10 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <span className="eyebrow text-[#eca02c]">
              HELP US PRESERVE OUR MEMORIES
            </span>

            <h2 className="mt-5 max-w-2xl font-serif text-3xl leading-tight md:text-5xl">
              Have a photograph, memory or story to share?
            </h2>

            <p className="mt-5 max-w-xl text-sm leading-7 text-white/65">
              Help us build a more complete picture of LourierPark. We welcome
              photographs, interesting facts and memories from residents.
            </p>
          </div>

          <Link
            to="/contact"
            className="inline-flex w-fit items-center gap-3 bg-[#eca02c] px-7 py-4 text-sm font-semibold text-[#092b40] transition hover:bg-white"
          >
            Share with us
            <ArrowUpRight size={17} />
          </Link>
        </div>
      </section>

      {/* PHOTO VIEWER */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#061b28]/95 p-5"
          onClick={() => setActivePhoto(null)}
        >
          <button
            type="button"
            onClick={() => setActivePhoto(null)}
            className="absolute right-6 top-6 text-white transition hover:text-[#eca02c]"
            aria-label="Close photo viewer"
          >
            <X size={30} />
          </button>

          {selected.images.length > 1 && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                changePhoto(-1);
              }}
              className="absolute left-4 text-white hover:text-[#eca02c]"
              aria-label="Previous photograph"
            >
              <ChevronLeft size={34} />
            </button>
          )}

          <img
            src={activePhoto}
            alt={selected.name}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[85vh] max-w-[90vw] object-contain shadow-2xl"
          />

          {selected.images.length > 1 && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                changePhoto(1);
              }}
              className="absolute right-4 text-white hover:text-[#eca02c]"
              aria-label="Next photograph"
            >
              <ChevronRight size={34} />
            </button>
          )}

          <span className="absolute bottom-5 text-xs tracking-widest text-white/70">
            {selected.name.toUpperCase()} · {activePhotoIndex + 1} /{" "}
            {selected.images.length}
          </span>
        </div>
      )}
    </main>
  );
}
