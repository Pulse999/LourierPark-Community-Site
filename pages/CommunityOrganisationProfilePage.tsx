import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Globe,
  Mail,
  MapPin,
  Phone,
  Users,
  Instagram,
  Facebook,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import "./CommunityOrganisationsPage.css";

type Organisation = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string | null;
  logo: string | null;
  coverImage: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  facebook: string | null;
  instagram: string | null;
  isFeatured: boolean;
  publishedAt: string | null;
};

type OrganisationResponse = {
  status: string;
  data: Organisation;
  message?: string;
};

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function getPublishedOrganisation(slug: string): Promise<Organisation> {
  const response = await fetch(
    `${API_URL}/organisations/${encodeURIComponent(slug)}`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
    }
  );

  const payload = (await response.json().catch(() => ({}))) as
    | OrganisationResponse
    | { message?: string };

  if (!response.ok || !("data" in payload) || !payload.data) {
    throw new Error(
      "message" in payload && payload.message
        ? payload.message
        : "This organisation could not be found or is not currently published."
    );
  }

  return payload.data;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function CommunityOrganisationProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    if (!slug) {
      setError("This organisation address is incomplete.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    getPublishedOrganisation(slug)
      .then((data) => {
        if (active) setOrganisation(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "This organisation could not be loaded."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="interior-page community-org-profile-page">
        <section className="community-org-profile-state section-pad">
          <RefreshCw className="community-org-spinner" size={26} />
          <h1>Loading organisation...</h1>
          <p>Please wait while we retrieve the community profile.</p>
        </section>
      </main>
    );
  }

  if (error || !organisation) {
    return (
      <main className="interior-page community-org-profile-page">
        <section className="community-org-profile-state section-pad">
          <div className="container">
            <Users size={38} strokeWidth={1.2} />
            <span className="eyebrow">COMMUNITY DIRECTORY</span>
            <h1>Organisation not found.</h1>
            <p>
              {error ||
                "This organisation may have been unpublished or the link may be incorrect."}
            </p>
            <Link
              to="/community/organisations"
              className="button button-gold"
            >
              <ArrowLeft size={16} />
              Back to organisations
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const contactItems = [
    organisation.phone
      ? {
          icon: Phone,
          label: "Phone",
          value: organisation.phone,
          href: `tel:${organisation.phone.replace(/[^\d+]/g, "")}`,
        }
      : null,
    organisation.email
      ? {
          icon: Mail,
          label: "Email",
          value: organisation.email,
          href: `mailto:${organisation.email}`,
        }
      : null,
    organisation.website
      ? {
          icon: Globe,
          label: "Website",
          value: organisation.website.replace(/^https?:\/\//, "").replace(/\/$/, ""),
          href: organisation.website,
        }
      : null,
    organisation.address
      ? {
          icon: MapPin,
          label: "Location",
          value: organisation.address,
          href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            organisation.address
          )}`,
        }
      : null,
  ].filter(
    (
      item
    ): item is {
      icon: typeof Phone;
      label: string;
      value: string;
      href: string;
    } => item !== null
  );

  return (
    <main className="interior-page community-org-profile-page">
      <section className="community-org-profile-hero">
        {organisation.coverImage ? (
          <img
            className="community-org-profile-cover"
            src={organisation.coverImage}
            alt=""
          />
        ) : (
          <div className="community-org-profile-cover community-org-profile-cover-placeholder">
            <Users size={90} strokeWidth={0.8} />
          </div>
        )}
        <div className="community-org-profile-cover-overlay" />

        <div className="container community-org-profile-hero-content">
          <nav className="community-org-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span>/</span>
            <Link to="/community/organisations">Community organisations</Link>
            <span>/</span>
            <span aria-current="page">{organisation.name}</span>
          </nav>

          <div className="community-org-profile-identity">
            <div className="community-org-profile-logo">
              {organisation.logo ? (
                <img
                  src={organisation.logo}
                  alt={`${organisation.name} logo`}
                />
              ) : (
                <span>{getInitials(organisation.name)}</span>
              )}
            </div>
            <div>
              <span className="eyebrow">
                {organisation.category || "COMMUNITY ORGANISATION"} · LOURIERPARK
              </span>
              <h1>{organisation.name}</h1>
            </div>
          </div>
        </div>
      </section>

      <section className="community-org-profile-content section-pad">
        <div className="container">
          <Link
            to="/community/organisations"
            className="community-org-back-link"
          >
            <ArrowLeft size={16} />
            Back to all organisations
          </Link>

          <div className="community-org-profile-layout">
            <article className="community-org-profile-main">
              <section className="community-org-profile-section">
                <span className="eyebrow">GET TO KNOW THE GROUP</span>
                <h2>
                  About the <em>organisation.</em>
                </h2>
                <p className="community-org-profile-description">
                  {organisation.description}
                </p>
              </section>

              <section className="community-org-profile-note">
                <div className="community-org-profile-note-icon">
                  <Users size={22} />
                </div>
                <div>
                  <span className="eyebrow">COMMUNITY · CONNECTION · PURPOSE</span>
                  <h3>Making a difference, together.</h3>
                  <p>
                    Community organisations help create opportunities for
                    neighbours to connect, contribute and support one another.
                    Learn more about this group and how it is involved in
                    LourierPark.
                  </p>
                </div>
              </section>
            </article>

            <aside className="community-org-profile-sidebar">
              <div className="community-org-contact-card">
                <span className="eyebrow">CONNECT WITH THEM</span>
                <h2>Get in <em>touch.</em></h2>

                {contactItems.length > 0 ? (
                  <div className="community-org-contact-list">
                    {contactItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <a
                          href={item.href}
                          key={item.label}
                          target={
                            item.href.startsWith("http") ? "_blank" : undefined
                          }
                          rel={
                            item.href.startsWith("http")
                              ? "noopener noreferrer"
                              : undefined
                          }
                        >
                          <span className="community-org-contact-icon">
                            <Icon size={17} />
                          </span>
                          <span>
                            <small>{item.label}</small>
                            <strong>{item.value}</strong>
                          </span>
                          <ArrowUpRight size={16} />
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <p className="community-org-no-contact">
                    Public contact details have not yet been provided for this
                    organisation.
                  </p>
                )}

                {(organisation.facebook || organisation.instagram) && (
                  <div className="community-org-socials">
                    {organisation.facebook && (
                      <a
                        href={organisation.facebook}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Facebook"
                      >
                        <Facebook size={18} />
                      </a>
                    )}
                    {organisation.instagram && (
                      <a
                        href={organisation.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Instagram"
                      >
                        <Instagram size={18} />
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="community-org-profile-help-card">
                <span className="eyebrow">WANT TO KNOW MORE?</span>
                <p>
                  Have a question about this organisation or want to share an
                  update with the community?
                </p>
                <Link to="/contact">
                  Contact LourierPark <ExternalLink size={15} />
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
