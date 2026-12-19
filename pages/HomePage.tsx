
import { useEffect, useState } from "react";

import {
  imageUrls,
  newsItems,
  exploreItems,
  heroImages,
  communityImages,
} from "../src/data/content";

import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  MapPin,
} from "lucide-react";

import { Link } from "react-router-dom";
import { SectionHeading } from "../src/components/SectionHeading";
import { apiRequest } from "../src/api/client";

type HeroSlideState = {
  current: string;
  previous: string | null;
  transition: number;
};

type PublicHomepageImage = {
  id: string;
  sortOrder: number;
  media: {
    id: string;
    filename: string;
    url: string;
    altText: string | null;
  };
};

type PublicHomepageResponse = {
  status: string;
  data: {
    hero: PublicHomepageImage[];
    communityBelt: PublicHomepageImage[];
  };
};

export default function HomePage() {
  const [configuredHeroImages, setConfiguredHeroImages] =
    useState<string[]>([]);

  const [configuredCommunityImages, setConfiguredCommunityImages] =
    useState<string[]>([]);

  const [heroSlide, setHeroSlide] = useState<HeroSlideState>(() => {
    const initialImages = heroImages.length > 0 ? heroImages : [];
    const randomIndex = initialImages.length > 0
      ? Math.floor(Math.random() * initialImages.length)
      : 0;

    return {
      current: initialImages[randomIndex] ?? "",
      previous: null,
      transition: 0,
    };
  });

  // Load the administrator-configured homepage images.
  useEffect(() => {
    let isMounted = true;

    const loadHomepageImages = async () => {
      try {
        const response =
          await apiRequest<PublicHomepageResponse>("/homepage");

        if (!isMounted || !response?.data) {
          return;
        }

        const heroUrls = [...(response.data.hero ?? [])]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((slide) => slide.media.url)
          .filter((url) => typeof url === "string" && url.length > 0);

        const communityUrls = [...(response.data.communityBelt ?? [])]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((slide) => slide.media.url)
          .filter((url) => typeof url === "string" && url.length > 0);

        setConfiguredHeroImages(heroUrls);
        setConfiguredCommunityImages(communityUrls);

        // Start with a random configured hero image when available.
        if (heroUrls.length > 0) {
          const randomIndex = Math.floor(
            Math.random() * heroUrls.length
          );

          setHeroSlide({
            current: heroUrls[randomIndex],
            previous: null,
            transition: 0,
          });
        }
      } catch (error) {
        console.error(
          "Unable to load homepage media configuration:",
          error
        );
      }
    };

    void loadHomepageImages();

    return () => {
      isMounted = false;
    };
  }, []);

  // Use configured images when available; otherwise use local fallbacks.
  const activeHeroImages =
    configuredHeroImages.length > 0
      ? configuredHeroImages
      : heroImages;

  const activeCommunityImages =
    configuredCommunityImages.length > 0
      ? configuredCommunityImages
      : communityImages;

  // Keep the hero image valid when the configured image list changes.
  useEffect(() => {
    if (activeHeroImages.length === 0) {
      return;
    }

    setHeroSlide((current) => {
      if (activeHeroImages.includes(current.current)) {
        return current;
      }

      const randomIndex = Math.floor(
        Math.random() * activeHeroImages.length
      );

      return {
        current: activeHeroImages[randomIndex],
        previous: null,
        transition: current.transition + 1,
      };
    });
  }, [configuredHeroImages]);

  // Preload hero images and rotate them automatically.
  useEffect(() => {
    activeHeroImages.forEach((src) => {
      const image = new window.Image();
      image.src = src;
    });

    if (activeHeroImages.length <= 1) {
      return;
    }

    const interval = window.setInterval(() => {
      setHeroSlide((current) => {
        const availableImages = activeHeroImages.filter(
          (src) => src !== current.current
        );

        if (availableImages.length === 0) {
          return current;
        }

        const nextImage =
          availableImages[
            Math.floor(Math.random() * availableImages.length)
          ];

        return {
          current: nextImage,
          previous: current.current,
          transition: current.transition + 1,
        };
      });
    }, 7500);

    return () => window.clearInterval(interval);
  }, [activeHeroImages]);

  // Remove the outgoing image after its animation finishes.
  useEffect(() => {
    if (!heroSlide.previous) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setHeroSlide((current) => ({
        ...current,
        previous: null,
      }));
    }, 1800);

    return () => window.clearTimeout(timeout);
  }, [heroSlide.transition, heroSlide.previous]);

  // Scroll-triggered reveal animations.
  useEffect(() => {
    const elements =
      document.querySelectorAll<HTMLElement>("[data-reveal]");

    document.documentElement.classList.add("has-scroll-reveal");

    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => {
        element.classList.add("is-visible");
      });

      return () => {
        document.documentElement.classList.remove("has-scroll-reveal");
      };
    }

    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const element = entry.target as HTMLElement;

            element.classList.add("is-visible");
            currentObserver.unobserve(element);
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -65px 0px",
      }
    );

    elements.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("has-scroll-reveal");
    };
  }, []);

  return (
    <>
      {/* =====================================================
          HERO SECTION
      ===================================================== */}

      <section className="hero">
        {heroSlide.previous && (
          <div
            className="hero-image hero-image--exit"
            style={{
              backgroundImage: `url(${heroSlide.previous})`,
            }}
            aria-hidden="true"
          />
        )}

        <div
          key={heroSlide.transition}
          className="hero-image hero-image--enter"
          style={{
            backgroundImage: heroSlide.current
              ? `url(${heroSlide.current})`
              : "none",
          }}
          aria-hidden="true"
        />

        <div className="hero-shade" />

        <div className="hero-content container">
          <span className="hero-kicker">
            <i /> A COMMUNITY IN BLOEMFONTEIN, SOUTH AFRICA
          </span>

          <h1>
            More Than a
            <br />
            Neighbourhood.
            <br />
            <em>A Community.</em>
          </h1>

          <p>
            Discover LourierPark. Explore our community, meet the people
            behind it and stay connected with everything happening around us.
          </p>

          <div className="hero-actions">
            <Link to="/explore" className="button button-gold">
              Explore LourierPark <ArrowUpRight size={17} />
            </Link>

            <Link to="/community" className="hero-text-link">
              Discover our community <ArrowRight size={17} />
            </Link>
          </div>
        </div>

        <div className="hero-bottom">
          <span>01 / THE PLACE WE CALL HOME</span>

          <span className="hero-scroll">
            SCROLL TO EXPLORE <ArrowDown size={14} />
          </span>
        </div>

        <div className="hero-side-note">
          LOURIERPARK · FREE STATE
        </div>
      </section>

      {/* =====================================================
          COMMUNITY IMAGE BELT
      ===================================================== */}

      <section
        className="image-belt-section"
        aria-label="Community-inspired photography"
        data-reveal="up"
      >
        <div className="belt-label">
          <span>THE FEEL OF COMMUNITY</span>

          <span>
            01 — {activeCommunityImages.length
              .toString()
              .padStart(2, "0")}
          </span>
        </div>

        <div className="image-belt">
          {[...activeCommunityImages, ...activeCommunityImages].map(
            (src, i) => (
              <div className="belt-image" key={`${src}-${i}`}>
                <img
                  src={src}
                  alt="LourierPark community and neighbourhood scene"
                  loading="lazy"
                />

                <span>LOURierPARK LIFE</span>
              </div>
            )
          )}
        </div>

        <p className="belt-caption">
          A PLACE TO BELONG. A COMMUNITY TO BE PART OF.
        </p>
      </section>

      {/* =====================================================
          OUR STORY SECTION
      ===================================================== */}

      <section className="story-section section-pad">
        <div className="container story-grid">
          <div className="story-visual" data-reveal="left">
            <img
              className="story-main-image"
              src={imageUrls.people}
              alt="People spending time together outdoors"
              loading="lazy"
            />

            <div className="story-stamp">
              <span>OUR</span>
              <strong>PLACE</strong>
              <span>OUR PEOPLE</span>
            </div>

            <div className="story-image-caption">
              THE BEST PART OF ANY PLACE IS ITS PEOPLE.
            </div>
          </div>

          <div className="story-copy" data-reveal="right">
            <span className="eyebrow">A PLACE TO CALL HOME</span>

            <h2>
              It’s the little things that make a{" "}
              <em>community.</em>
            </h2>

            <p className="story-lead">
              The familiar faces. The local places. The moments that bring
              neighbours a little closer.
            </p>

            <p>
              LourierPark is a neighbourhood with a story still being written.
              This is a place to discover what’s around us, celebrate the
              people who make a difference and keep up with the things that
              matter locally.
            </p>

            <Link to="/about" className="text-link">
              Get to know LourierPark <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* =====================================================
          COMMUNITY NEWS SECTION
      ===================================================== */}

      <section className="news-section section-pad">
        <div className="container">
          <div className="section-topline" data-reveal="up">
            <SectionHeading
              eyebrow="THE LATEST FROM AROUND US"
              title={
                <>
                  Stories worth
                  <br />
                  <em>sharing.</em>
                </>
              }
              text="A place for local stories, community updates and the moments worth celebrating."
            />

            <Link
              to="/community"
              className="text-link desktop-only"
            >
              All community stories <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="news-grid">
            {newsItems.map((item, i) => (
              <article
                className={`news-card ${i === 0 ? "featured" : ""}`}
                key={item.title}
                data-reveal="up"
              >
                <Link to="/community" className="news-image">
                  <img
                    src={item.image}
                    alt="Illustrative community scene"
                    loading="lazy"
                  />

                  <span>{item.category}</span>
                </Link>

                <div className="news-card-copy">
                  <small>
                    {item.date} <i /> {item.tag}
                  </small>

                  <h3>
                    <Link to="/community">{item.title}</Link>
                  </h3>

                  <Link
                    to="/community"
                    className="circle-link"
                    aria-label="Read community story"
                  >
                    <ArrowUpRight size={18} />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <Link
            to="/community"
            className="text-link mobile-only"
          >
            All community stories <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      {/* =====================================================
          COMMUNITY EVENTS SECTION
      ===================================================== */}

      <section className="events-section section-pad">
        <div className="container events-layout">
          <div className="events-intro" data-reveal="left">
            <span className="eyebrow">MAKE A DATE OF IT</span>

            <h2>
              Good things
              <br />
              happen when
              <br />
              <em>we get together.</em>
            </h2>

            <p>
              From community gatherings to local activities, this is where
              you’ll find what’s coming up in LourierPark.
            </p>

            <Link
              to="/community"
              className="button button-outline"
            >
              Explore community <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="event-feature" data-reveal="right">
            <img
              src={imageUrls.market}
              alt="Outdoor market scene"
              loading="lazy"
            />

            <div className="event-overlay">
              <span className="event-label">
                <CalendarDays size={14} /> COMMUNITY CALENDAR
              </span>

              <h3>
                There’s room for
                <br />
                something wonderful.
              </h3>

              <p>
                Community events and gatherings will appear here as they
                are confirmed.
              </p>

              <Link to="/community">
                Discover events <ArrowRight size={16} />
              </Link>
            </div>

            <span className="event-corner">L.</span>
          </div>
        </div>
      </section>

      {/* =====================================================
          EXPLORE SECTION
      ===================================================== */}

      <section className="explore-section section-pad">
        <div className="container">
          <div className="section-topline" data-reveal="up">
            <SectionHeading
              eyebrow="GET TO KNOW YOUR SURROUNDINGS"
              title={
                <>
                  There’s more to
                  <br />
                  <em>discover.</em>
                </>
              }
              text="From the people behind local businesses to the places that bring us together, start exploring."
            />

            <Link
              to="/explore"
              className="text-link desktop-only"
            >
              Explore everything <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="explore-grid">
            {exploreItems.map((item) => (
              <Link
                to={item.href}
                className="explore-card"
                key={item.title}
                data-reveal="up"
              >
                <img
                  src={item.image}
                  alt=""
                  loading="lazy"
                />

                <div className="explore-card-shade" />

                <span className="explore-number">
                  {item.number}
                </span>

                <div className="explore-card-copy">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>

                <span className="explore-arrow">
                  <ArrowUpRight size={18} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================
          COMMUNITY MAP SECTION
      ===================================================== */}

      <section className="map-section section-pad">
        <div className="container map-layout">
          <div className="map-copy" data-reveal="left">
            <span className="eyebrow">FIND YOUR WAY AROUND</span>

            <h2>
              Closer to
              <br />
              <em>your community.</em>
            </h2>

            <p>
              Get to know the local places, services and spaces that make
              up everyday life in LourierPark.
            </p>

            <Link to="/map" className="text-link">
              Explore the neighbourhood <ArrowUpRight size={16} />
            </Link>

            <span className="map-footnote">
              Map locations and neighbourhood boundaries will be added
              after geographic details are verified.
            </span>
          </div>

          <div
            className="map-art"
            data-reveal="zoom"
            role="img"
            aria-label="Decorative map-inspired illustration. Not a geographic map."
          >
            <div className="map-art-top">
              <span>
                <MapPin size={14} /> LOURIERPARK / THE NEIGHBOURHOOD
              </span>

              <span>MAP PREVIEW</span>
            </div>

            <div className="map-lines">
              <i />
              <i />
              <i />
              <i />
              <i />
              <b />
              <b />
              <b />
            </div>

            <div className="map-center">
              <span className="map-pin">
                <MapPin size={19} />
              </span>

              <strong>YOUR COMMUNITY</strong>
              <small>PLACEHOLDER MAP ARTWORK</small>
            </div>

            <div className="map-legend">
              <span>
                <i className="legend-dot green" /> COMMUNITY
              </span>

              <span>
                <i className="legend-dot gold" /> PLACES TO DISCOVER
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================
          GET INVOLVED SECTION
      ===================================================== */}

      <section className="participate-section">
        <div
          className="participate-bg"
          style={{
            backgroundImage: `url(${imageUrls.garden})`,
          }}
        />

        <div className="participate-overlay" />

        <div
          className="container participate-content"
          data-reveal="up"
        >
          <span className="eyebrow">
            THIS IS YOUR COMMUNITY, TOO
          </span>

          <h2>
            Your Neighbourhood.
            <br />
            <em>Your Voice.</em>
          </h2>

          <p>
            Know a local business? Have a story to share? Want to tell us
            about an event? Help us make this a place that reflects the
            people who call it home.
          </p>

          <Link
            to="/contact"
            className="button button-gold"
          >
            Get involved <ArrowUpRight size={17} />
          </Link>
        </div>

        <span className="participate-watermark">L.</span>
      </section>
    </>
  );
}
