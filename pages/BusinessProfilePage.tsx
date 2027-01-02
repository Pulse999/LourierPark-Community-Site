
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Facebook,
  Globe,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Store,
  X,
} from "lucide-react";

import { apiRequest } from "../src/api/client";

interface BusinessCategory {
  id: string;
  name: string;
  slug: string;
  icon?: string | null;
}

interface BusinessImage {
  id: string;
  url: string;
  altText: string | null;
  sortOrder: number;
}

interface BusinessHour {
  day: string;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
}

interface BusinessRecord {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string;
  coverImage: string | null;
  logo: string | null;
  services: string[];
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  facebook: string | null;
  instagram: string | null;
  isFeatured: boolean;
  category: BusinessCategory;
  images: BusinessImage[];
  hours: BusinessHour[];
}

interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
}

export default function BusinessProfilePage() {
  const { categoryId, businessSlug } = useParams<{
    categoryId: string;
    businessSlug: string;
  }>();

  const [business, setBusiness] = useState<BusinessRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(
    null
  );

  // Load the published business directly from the database API.
  useEffect(() => {
    let active = true;

    const loadBusiness = async () => {
      if (!businessSlug) {
        setError("The business address is invalid.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");
        setBusiness(null);
        setActiveImageIndex(null);

        const response = await apiRequest<ApiResponse<BusinessRecord>>(
          `/businesses/${encodeURIComponent(businessSlug)}`
        );

        if (active) {
          setBusiness(response.data ?? null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load this business profile."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadBusiness();

    return () => {
      active = false;
    };
  }, [businessSlug]);

  // Use the gallery images supplied by the backend.
  const gallery = useMemo(
    () =>
      [...(business?.images ?? [])]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .filter((image) => Boolean(image.url)),
    [business]
  );

  const closeGallery = () => setActiveImageIndex(null);

  const showPreviousImage = () => {
    setActiveImageIndex((current) => {
      if (current === null || gallery.length === 0) return null;

      return (current - 1 + gallery.length) % gallery.length;
    });
  };

  const showNextImage = () => {
    setActiveImageIndex((current) => {
      if (current === null || gallery.length === 0) return null;

      return (current + 1) % gallery.length;
    });
  };

  // Keyboard navigation for the image gallery.
  useEffect(() => {
    if (activeImageIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveImageIndex(null);
      }

      if (event.key === "ArrowLeft") {
        showPreviousImage();
      }

      if (event.key === "ArrowRight") {
        showNextImage();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeImageIndex, gallery.length]);

  const hasContactDetails = Boolean(
    business?.phone ||
    business?.whatsapp ||
    business?.email ||
    business?.website
  );

  const formatTime = (value: string | null) => {
    if (!value) return "";

    // Support both HH:mm and ISO date/time values.
    const match = value.match(/T?(\d{2}):(\d{2})/);

    if (!match) return value;

    const hours = Number(match[1]);
    const minutes = match[2];
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;

    return `${displayHours}:${minutes} ${period}`;
  };

  const getOpeningHours = (item: BusinessHour) => {
    if (item.isClosed) return "Closed";

    if (!item.opensAt || !item.closesAt) {
      return "Hours not provided";
    }

    return `${formatTime(item.opensAt)} – ${formatTime(item.closesAt)}`;
  };

  // Loading state.
  if (loading) {
    return (
      <main className="interior-page business-profile-page">
        <section className="business-profile-not-found section-pad">
          <div className="container">
            <Store size={36} />

            <span className="eyebrow">LOCAL DIRECTORY</span>

            <h1>Loading business profile...</h1>

            <p>
              We're retrieving the latest published business information.
            </p>
          </div>
        </section>
      </main>
    );
  }

  // Business not found or API error.
  if (error || !business) {
    return (
      <main className="interior-page business-profile-page">
        <section className="business-profile-not-found section-pad">
          <div className="container">
            <Store size={36} />

            <span className="eyebrow">LOCAL DIRECTORY</span>

            <h1>Business not found.</h1>

            <p>
              {error ||
                "This business listing is unavailable or has not yet been published."}
            </p>

            <Link to="/local-businesses" className="button button-gold">
              <ArrowLeft size={16} />
              Back to directory
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const category = business.category;

  // Ensure the profile belongs to the category in the URL.
  if (
    categoryId &&
    category.id !== categoryId &&
    category.slug !== categoryId
  ) {
    return (
      <main className="interior-page business-profile-page">
        <section className="business-profile-not-found section-pad">
          <div className="container">
            <Store size={36} />

            <span className="eyebrow">LOCAL DIRECTORY</span>

            <h1>Business category mismatch.</h1>

            <p>
              This business belongs to a different category. Please return to
              the directory and open the listing again.
            </p>

            <Link to="/local-businesses" className="button button-gold">
              <ArrowLeft size={16} />
              Back to directory
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="interior-page business-profile-page">
      {/* COVER IMAGE */}
      <section className="business-profile-hero">
        {business.coverImage ? (
          <img
            src={business.coverImage}
            alt={`${business.name} cover`}
            className="business-profile-cover-image"
          />
        ) : (
          <div className="business-profile-cover-image business-profile-cover-placeholder">
            <Store size={55} strokeWidth={1.2} />
          </div>
        )}

        <div className="business-profile-cover-overlay" />

        <div className="container business-profile-hero-content">
          <nav
            className="business-breadcrumb business-profile-breadcrumb"
            aria-label="Breadcrumb"
          >
            <Link to="/">Home</Link>
            <span>/</span>
            <Link to="/local-businesses">Local Businesses</Link>
            <span>/</span>
            <Link to={`/local-businesses/${category.id}`}>
              {category.name}
            </Link>
            <span>/</span>
            <span aria-current="page">{business.name}</span>
          </nav>

          <div className="business-profile-identity">
            <div className="business-profile-logo">
              {business.logo ? (
                <img src={business.logo} alt={`${business.name} logo`} />
              ) : (
                <Store size={30} strokeWidth={1.5} />
              )}
            </div>

            <div>
              <span className="eyebrow">
                {category.name.toUpperCase()} · LOURIERPARK
              </span>

              <h1>{business.name}</h1>
            </div>
          </div>

          {business.tagline && <p>{business.tagline}</p>}
        </div>
      </section>

      {/* PROFILE CONTENT */}
      <section className="business-profile-content section-pad">
        <div className="container">
          <Link
            to={`/local-businesses/${category.id}`}
            className="business-back-link"
          >
            <ArrowLeft size={16} />
            Back to {category.name}
          </Link>

          <div className="business-profile-layout">
            {/* MAIN COLUMN */}
            <div className="business-profile-main">
              {/* ABOUT */}
              <section className="business-profile-section">
                <span className="eyebrow">GET TO KNOW THEM</span>

                <h2>
                  About the <em>business.</em>
                </h2>

                <p>{business.description}</p>
              </section>

              {/* SERVICES */}
              {business.services.length > 0 && (
                <section className="business-profile-section">
                  <span className="eyebrow">WHAT THEY OFFER</span>

                  <h2>
                    Products & <em>services.</em>
                  </h2>

                  <div className="business-profile-services">
                    {business.services.map((service) => (
                      <div key={service}>
                        <span />
                        {service}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* GALLERY */}
              {gallery.length > 0 && (
                <section className="business-profile-section">
                  <span className="eyebrow">A CLOSER LOOK</span>

                  <h2>
                    Business <em>gallery.</em>
                  </h2>

                  <div className="business-profile-gallery">
                    {gallery.map((image, index) => (
                      <button
                        type="button"
                        className="business-profile-gallery-item"
                        key={image.id}
                        onClick={() => setActiveImageIndex(index)}
                        aria-label={`View image ${index + 1} of ${business.name}`}
                      >
                        <img
                          src={image.url}
                          alt={
                            image.altText ||
                            `${business.name} gallery image ${index + 1}`
                          }
                          loading="lazy"
                        />

                        <span className="business-profile-gallery-zoom">
                          <ArrowUpRight size={20} />
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* SIDEBAR */}
            <aside className="business-profile-sidebar">
              {/* CONTACT */}
              <div className="business-profile-card">
                <span className="eyebrow">GET IN TOUCH</span>

                <h3>Contact details</h3>

                {hasContactDetails ? (
                  <div className="business-profile-contact-list">
                    {business.phone && (
                      <a href={`tel:${business.phone}`}>
                        <Phone size={17} />
                        {business.phone}
                      </a>
                    )}

                    {business.whatsapp && (
                      <a
                        href={`https://wa.me/${business.whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Phone size={17} />
                        WhatsApp
                        <ArrowUpRight size={14} />
                      </a>
                    )}

                    {business.email && (
                      <a href={`mailto:${business.email}`}>
                        <Mail size={17} />
                        {business.email}
                      </a>
                    )}

                    {business.website && (
                      <a
                        href={business.website}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Globe size={17} />
                        Visit website
                        <ArrowUpRight size={14} />
                      </a>
                    )}
                  </div>
                ) : (
                  <p>Contact information will be added soon.</p>
                )}
              </div>

              {/* LOCATION */}
              {business.address && (
                <div className="business-profile-card">
                  <span className="eyebrow">FIND THEM</span>

                  <h3>Location</h3>

                  <div className="business-profile-detail">
                    <MapPin size={18} />
                    <span>{business.address}</span>
                  </div>
                </div>
              )}

              {/* OPENING HOURS */}
              {business.hours.length > 0 && (
                <div className="business-profile-card">
                  <span className="eyebrow">WHEN TO VISIT</span>

                  <h3>Opening hours</h3>

                  <div className="business-profile-hours-heading">
                    <Clock3 size={17} />
                    <span>Operating hours</span>
                  </div>

                  <div className="business-profile-hours">
                    {business.hours.map((item) => (
                      <div key={item.day}>
                        <span>{item.day}</span>
                        <span
                          className={item.isClosed ? "is-closed" : ""}
                        >
                          {getOpeningHours(item)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SOCIAL LINKS */}
              {(business.facebook || business.instagram) && (
                <div className="business-profile-card">
                  <span className="eyebrow">FOLLOW ALONG</span>

                  <h3>Social media</h3>

                  <div className="business-profile-socials">
                    {business.facebook && (
                      <a
                        href={business.facebook}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Facebook"
                      >
                        <Facebook size={19} />
                      </a>
                    )}

                    {business.instagram && (
                      <a
                        href={business.instagram}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Instagram"
                      >
                        <Instagram size={19} />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </aside>
          </div>

          {/* CATEGORY RETURN */}
          <div className="business-profile-return">
            <Link
              to={`/local-businesses/${category.id}`}
              className="business-text-link"
            >
              <ArrowLeft size={15} />
              Explore more in {category.name}
            </Link>
          </div>
        </div>
      </section>

      {/* IMAGE GALLERY LIGHTBOX */}
      {activeImageIndex !== null && gallery.length > 0 && (
        <div
          className="business-gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${business.name} photo gallery`}
          onClick={closeGallery}
        >
          <button
            type="button"
            className="business-gallery-close"
            onClick={closeGallery}
            aria-label="Close gallery"
          >
            <X size={24} />
          </button>

          {gallery.length > 1 && (
            <button
              type="button"
              className="business-gallery-navigation previous"
              onClick={(event) => {
                event.stopPropagation();
                showPreviousImage();
              }}
              aria-label="Previous image"
            >
              <ChevronLeft size={28} />
            </button>
          )}

          <div
            className="business-gallery-lightbox-content"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={gallery[activeImageIndex].url}
              alt={
                gallery[activeImageIndex].altText ||
                `${business.name} gallery image ${activeImageIndex + 1}`
              }
            />

            <span>
              {activeImageIndex + 1} / {gallery.length}
            </span>
          </div>

          {gallery.length > 1 && (
            <button
              type="button"
              className="business-gallery-navigation next"
              onClick={(event) => {
                event.stopPropagation();
                showNextImage();
              }}
              aria-label="Next image"
            >
              <ChevronRight size={28} />
            </button>
          )}
        </div>
      )}
    </main>
  );
}
