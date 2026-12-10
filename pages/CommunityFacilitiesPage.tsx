
import { useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  HeartPulse,
  Images,
  MapPin,
  Users,
  X,
} from "lucide-react";

type Facility = {
  id: string;
  name: string;
  category: string;
  introduction: string;
  description: string;
  history: string;
  importance: string;
  facts: string[];
  highlights: string[];
  image: string;
  gallery: { src: string; caption: string }[];
  icon: typeof BookOpen;
};

const facilities: Facility[] = [
  {
    id: "library",
    name: "LourierPark Public Library",
    category: "Knowledge · Learning · Opportunity",
    introduction:
      "A place where curiosity grows and knowledge brings people together.",
    description:
      "The local public library is an important community resource, providing residents with a place to read, learn, explore information and develop a lifelong love of knowledge.",
    history:
      "The history of the LourierPark Public Library is being documented. We welcome photographs, memories and historical information from residents and people who have been part of its story.",
    importance:
      "Libraries offer more than books. They can provide opportunities for learning, research, literacy development and access to information for people of different ages.",
    facts: [
      "A local place for reading and learning.",
      "An important resource for learners and families.",
      "A space that encourages curiosity and lifelong learning.",
    ],
    highlights: [
      "Reading and access to books",
      "Learning and research opportunities",
      "A community resource for residents",
    ],
    image: "/images/Lourier_Park_Community_Center_Image013.jpg",
    gallery: [
      {
        src: "/images/Lourier_Park_Community_Center_Image013.jpg",
        caption: "LourierPark Public Library",
      },
    ],
    icon: BookOpen,
  },
  {
    id: "community-centre",
    name: "LourierPark Community Centre",
    category: "Connection · Participation · Community",
    introduction:
      "A shared space for the people, activities and stories that shape our neighbourhood.",
    description:
      "Community centres can play an important role in bringing residents together. They provide a place for gatherings, local activities, community programmes and shared experiences.",
    history:
      "We are collecting the history of the LourierPark Community Centre, including the events it has hosted, the people who have contributed to it and the role it has played in the neighbourhood.",
    importance:
      "A community becomes stronger when people have opportunities to meet, participate and support one another. Shared facilities help create those opportunities.",
    facts: [
      "A shared community facility.",
      "A potential venue for gatherings and activities.",
      "Part of the neighbourhood's community infrastructure.",
    ],
    highlights: [
      "Community gatherings",
      "Local activities and initiatives",
      "Opportunities for residents to connect",
    ],
    image: "/images/Lourier_Park_Community_Center_Image016.jpg",
    gallery: [
      {
        src: "/images/Lourier_Park_Community_Center_Image016.jpg",
        caption: "LourierPark Community Centre",
      },
    ],
    icon: Users,
  },
  {
    id: "clinic",
    name: "LourierPark Clinic",
    category: "Healthcare · Wellbeing · Care",
    introduction:
      "A local healthcare facility that forms part of the neighbourhood's essential services.",
    description:
      "Access to local healthcare is an important part of a healthy community. The LourierPark Clinic is one of the facilities residents can identify as part of the neighbourhood's local service landscape.",
    history:
      "We are gathering verified information about the clinic's history, services, operating arrangements and the people who have served the community.",
    importance:
      "Accessible healthcare facilities are important to individuals and families. They help bring essential health services closer to the communities they serve.",
    facts: [
      "A healthcare facility located in the LourierPark area.",
      "An important part of the local services landscape.",
      "Its verified services and operating details will be added here.",
    ],
    highlights: [
      "Local healthcare access",
      "A neighbourhood service facility",
      "An important community resource",
    ],
    image: "/images/Lourier_Park_Community_Center_Image006.jpg",
    gallery: [
      {
        src: "/images/Lourier_Park_Community_Center_Image006.jpg",
        caption: "LourierPark Clinic",
      },
    ],
    icon: HeartPulse,
  },
];

export default function CommunityFacilitiesPage() {
  const [activeImage, setActiveImage] = useState<{
    facility: Facility;
    index: number;
  } | null>(null);

  const showImage = (facility: Facility, index: number) => {
    setActiveImage({ facility, index });
  };

  const changeImage = (direction: number) => {
    if (!activeImage) return;

    const gallery = activeImage.facility.gallery;
    const nextIndex =
      (activeImage.index + direction + gallery.length) % gallery.length;

    setActiveImage({ ...activeImage, index: nextIndex });
  };

  return (
    <main className="interior-page overflow-hidden bg-[#f7f8f5] text-[#092b40]">
      {/* HERO */}
      <section className="group relative isolate flex min-h-[620px] items-end overflow-hidden bg-[#092b40]">
        <img
          src="/images/LP-Road.jpg"
          alt="A street in LourierPark"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1800ms] group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#061e2d]/90 via-[#092b40]/65 to-[#092b40]/15" />
        <div className="container relative z-10 mx-auto w-full px-6 pb-24 pt-32 md:px-12 lg:px-20">
          <span className="eyebrow">THE HEART OF OUR NEIGHBOURHOOD</span>
          <h1 className="mt-5 max-w-4xl text-5xl leading-[1.08] text-white md:text-7xl">
            Places that bring
            <br />
            <em className="font-normal text-[#eca02c]">
              us together.
            </em>
          </h1>
          <p className="mt-7 max-w-xl text-base leading-8 text-white/80 md:text-lg">
            Discover the facilities, shared spaces and essential services
            that form part of everyday life in LourierPark.
          </p>
          <a
            href="#our-facilities"
            className="mt-10 inline-flex items-center gap-3 bg-[#eca02c] px-6 py-4 text-sm font-semibold text-[#092b40] transition hover:bg-white"
          >
            Explore our facilities <ArrowDown size={17} />
          </a>
        </div>
        <span className="absolute bottom-7 right-6 z-10 text-[10px] tracking-[0.2em] text-white/70 md:right-12">
          LOURIERPARK · BLOEMFONTEIN
        </span>
        <div className="absolute bottom-0 left-0 h-1 w-full bg-[#eca02c]" />
      </section>

      {/* INTRODUCTION */}
      <section className="section-pad">
        <div className="container mx-auto">
          <div className="grid gap-10 md:grid-cols-[1.1fr_0.9fr] md:items-end">
            <div>
              <span className="eyebrow">MORE THAN BUILDINGS</span>
              <h2 className="interior-heading mt-4">
                Every place has
                <em> a purpose.</em>
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-8 text-[#60717b]">
              From places of learning to spaces for community connection and
              healthcare, these facilities play a part in the life of our
              neighbourhood. Explore their stories and discover why they
              matter.
            </p>
          </div>

          <div className="mt-14 grid gap-4 md:grid-cols-3">
            {facilities.map((facility, index) => {
              const Icon = facility.icon;

              return (
                <a
                  key={facility.id}
                  href={`#${facility.id}`}
                  className="group flex items-center gap-4 border border-[#dce4dd] bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-[#277a43] hover:shadow-lg"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[#e9efea] text-[#277a43]">
                    <Icon size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="mb-1 block text-[10px] tracking-[0.15em] text-[#277a43]">
                      0{index + 1} · FACILITY
                    </span>
                    <strong className="block font-serif text-lg">
                      {facility.name}
                    </strong>
                  </span>
                  <ArrowUpRight
                    size={18}
                    className="shrink-0 text-[#277a43] transition-transform group-hover:-translate-y-1 group-hover:translate-x-1"
                  />
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* FACILITY STORIES */}
      <section id="our-facilities" className="pb-24">
        {facilities.map((facility, index) => {
          const Icon = facility.icon;
          const reverse = index % 2 === 1;

          return (
            <article
              id={facility.id}
              key={facility.id}
              className="scroll-mt-24 border-t border-[#dce4dd] py-20 md:py-28"
            >
              <div className="container mx-auto px-6 md:px-12 lg:px-20">
                <div
                  className={`grid items-start gap-12 lg:grid-cols-2 lg:gap-20 ${
                    reverse ? "lg:[&>*:first-child]:order-2" : ""
                  }`}
                >
                  {/* PHOTOGRAPHS */}
                  <div>
                    <button
                      type="button"
                      onClick={() => showImage(facility, 0)}
                      className="group relative block w-full overflow-hidden bg-[#e9efea] text-left"
                      aria-label={`Open ${facility.name} photo gallery`}
                    >
                      <img
                        src={facility.image}
                        alt={facility.name}
                        loading="lazy"
                        className="aspect-[5/4] w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <span className="absolute bottom-4 right-4 flex items-center gap-2 bg-[#092b40]/90 px-4 py-3 text-xs font-semibold text-white">
                        <Images size={16} /> View photographs
                      </span>
                    </button>

                    <div className="mt-3 grid grid-cols-3 gap-3">
                      {facility.gallery.map((photo, photoIndex) => (
                        <button
                          key={photo.src}
                          type="button"
                          onClick={() => showImage(facility, photoIndex)}
                          className="overflow-hidden border border-[#dce4dd] bg-white"
                          aria-label={`View photograph ${photoIndex + 1} of ${facility.name}`}
                        >
                          <img
                            src={photo.src}
                            alt={photo.caption}
                            loading="lazy"
                            className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-110"
                          />
                        </button>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-[#7b898e]">
                      {facility.gallery.length}{" "}
                      {facility.gallery.length === 1 ? "photograph" : "photographs"}{" "}
                      in this gallery
                    </p>
                  </div>

                  {/* INFORMATION */}
                  <div className="pt-2">
                    <span className="eyebrow">
                      0{index + 1} / {facility.category}
                    </span>
                    <div className="mt-6 flex items-center gap-3 text-[#277a43]">
                      <Icon size={23} />
                      <span className="text-[10px] font-bold tracking-[0.18em]">
                        COMMUNITY FACILITY
                      </span>
                    </div>

                    <h2 className="mt-4 font-serif text-4xl leading-tight text-[#092b40] md:text-5xl">
                      {facility.name}
                    </h2>
                    <p className="mt-5 font-serif text-xl leading-relaxed text-[#277a43]">
                      {facility.introduction}
                    </p>
                    <p className="mt-6 text-sm leading-8 text-[#60717b]">
                      {facility.description}
                    </p>

                    <div className="mt-10 border-t border-[#dce4dd] pt-7">
                      <h3 className="font-serif text-2xl">Its story</h3>
                      <p className="mt-3 text-sm leading-8 text-[#60717b]">
                        {facility.history}
                      </p>
                    </div>

                    <div className="mt-8 border-t border-[#dce4dd] pt-7">
                      <h3 className="font-serif text-2xl">
                        Why it matters
                      </h3>
                      <p className="mt-3 text-sm leading-8 text-[#60717b]">
                        {facility.importance}
                      </p>
                    </div>

                    <div className="mt-8 grid gap-8 sm:grid-cols-2">
                      <div>
                        <h3 className="font-serif text-xl">Did you know?</h3>
                        <ul className="mt-4 space-y-3">
                          {facility.facts.map((fact) => (
                            <li
                              key={fact}
                              className="flex gap-3 text-sm leading-6 text-[#60717b]"
                            >
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#eca02c]" />
                              {fact}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="font-serif text-xl">
                          Community highlights
                        </h3>
                        <ul className="mt-4 space-y-3">
                          {facility.highlights.map((highlight) => (
                            <li
                              key={highlight}
                              className="flex gap-3 text-sm leading-6 text-[#60717b]"
                            >
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#277a43]" />
                              {highlight}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        facility.name + ", LourierPark, Bloemfontein, South Africa",
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-10 inline-flex items-center gap-2 border-b border-[#277a43] pb-2 text-sm font-semibold text-[#277a43] transition hover:text-[#eca02c]"
                    >
                      <MapPin size={16} /> Find this facility
                      <ArrowUpRight size={15} />
                    </a>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* COMMUNITY CONTRIBUTION */}
      <section className="bg-[#092b40] py-20 text-white md:py-24">
        <div className="container mx-auto grid gap-8 px-6 md:grid-cols-[1fr_auto] md:items-center md:px-12 lg:px-20">
          <div>
            <span className="eyebrow text-[#eca02c]">
              HELP US TELL THE STORY
            </span>
            <h2 className="mt-4 max-w-2xl font-serif text-4xl leading-tight md:text-5xl">
              Have a photograph, memory or story to share?
            </h2>
            <p className="mt-5 max-w-xl text-sm leading-8 text-white/65">
              Help us build a more complete picture of LourierPark. We welcome
              historical photographs, interesting facts and memories from
              residents.
            </p>
          </div>
          <a
            href="/contact"
            className="inline-flex w-fit items-center gap-3 bg-[#eca02c] px-6 py-4 text-sm font-semibold text-[#092b40] transition hover:bg-white"
          >
            Share with us <ArrowUpRight size={17} />
          </a>
        </div>
      </section>

      {/* IMAGE LIGHTBOX */}
      {activeImage && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#061722]/95 p-4 md:p-10"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeImage.facility.name} photo gallery`}
          onClick={() => setActiveImage(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setActiveImage(null);
            if (event.key === "ArrowLeft") changeImage(-1);
            if (event.key === "ArrowRight") changeImage(1);
          }}
          tabIndex={-1}
        >
          <button
            type="button"
            onClick={() => setActiveImage(null)}
            className="absolute right-5 top-5 z-10 flex h-11 w-11 items-center justify-center bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Close gallery"
          >
            <X size={22} />
          </button>

          <div
            className="w-full max-w-5xl"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={activeImage.facility.gallery[activeImage.index].src}
              alt={activeImage.facility.gallery[activeImage.index].caption}
              className="max-h-[75vh] w-full object-contain"
            />
            <div className="mt-5 flex items-center justify-between gap-4 text-white">
              <div>
                <p className="font-serif text-xl">
                  {activeImage.facility.gallery[activeImage.index].caption}
                </p>
                <p className="mt-1 text-xs text-white/50">
                  {activeImage.facility.name} · {activeImage.index + 1} of{" "}
                  {activeImage.facility.gallery.length}
                </p>
              </div>

              {activeImage.facility.gallery.length > 1 && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => changeImage(-1)}
                    className="flex h-11 w-11 items-center justify-center border border-white/30 hover:bg-white/10"
                    aria-label="Previous photograph"
                  >
                    <ArrowLeft size={19} />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeImage(1)}
                    className="flex h-11 w-11 items-center justify-center border border-white/30 hover:bg-white/10"
                    aria-label="Next photograph"
                  >
                    <ArrowRight size={19} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
