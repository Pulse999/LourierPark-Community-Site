import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Users,
  Search,
  X,
  Sparkles,
  HeartHandshake,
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
  website: string | null;
  isFeatured: boolean;
};

type OrganisationsResponse = {
  status: string;
  results?: number;
  data: Organisation[];
  message?: string;
};

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function getPublishedOrganisations(): Promise<Organisation[]> {
  const response = await fetch(`${API_URL}/organisations`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  const payload = (await response.json().catch(() => ({}))) as
    | OrganisationsResponse
    | { message?: string };

  if (!response.ok) {
    throw new Error(
      "message" in payload && payload.message
        ? payload.message
        : "We couldn't load the community organisations."
    );
  }

  if (
    !("data" in payload) ||
    !Array.isArray(payload.data)
  ) {
    throw new Error("The organisations response was not in the expected format.");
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

function OrganisationCard({ organisation }: { organisation: Organisation }) {
  return (
    <article className="community-org-card">
      <Link
        to={`/community/organisations/${organisation.slug}`}
        className="community-org-card-link"
        aria-label={`Discover ${organisation.name}`}
      >
        <div className="community-org-card-image">
          {organisation.coverImage ? (
            <img
              src={organisation.coverImage}
              alt=""
              loading="lazy"
            />
          ) : (
            <div className="community-org-card-image-placeholder">
              <Users size={34} strokeWidth={1.25} />
            </div>
          )}
          <span className="community-org-card-image-shade" />
          {organisation.isFeatured && (
            <span className="community-org-featured">
              <Sparkles size={13} />
              Featured
            </span>
          )}
          <span className="community-org-card-arrow" aria-hidden="true">
            <ArrowUpRight size={19} />
          </span>
        </div>

        <div className="community-org-card-body">
          <div className="community-org-card-identity">
            <div className="community-org-card-logo">
              {organisation.logo ? (
                <img src={organisation.logo} alt="" loading="lazy" />
              ) : (
                <span>{getInitials(organisation.name)}</span>
              )}
            </div>
            <div className="community-org-card-heading">
              {organisation.category && (
                <span className="community-org-category">
                  {organisation.category}
                </span>
              )}
              <h3>{organisation.name}</h3>
            </div>
          </div>

          <p className="community-org-card-description">
            {organisation.description}
          </p>

          <span className="community-org-card-cta">
            Discover organisation <ArrowRight size={15} />
          </span>
        </div>
      </Link>
    </article>
  );
}

export default function CommunityOrganisationsPage() {
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  useEffect(() => {
    let active = true;

    getPublishedOrganisations()
      .then((data) => {
        if (active) setOrganisations(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading organisations."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(
          organisations
            .map((organisation) => organisation.category?.trim())
            .filter((category): category is string => Boolean(category))
        )
      ).sort((a, b) => a.localeCompare(b)),
    ],
    [organisations]
  );

  const filteredOrganisations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return organisations.filter((organisation) => {
      const matchesCategory =
        selectedCategory === "All" ||
        organisation.category === selectedCategory;

      const searchable = [
        organisation.name,
        organisation.description,
        organisation.category ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return matchesCategory && (!query || searchable.includes(query));
    });
  }, [organisations, search, selectedCategory]);

  const featuredOrganisations = filteredOrganisations.filter(
    (organisation) => organisation.isFeatured
  );

  return (
    <main className="interior-page community-organisations-page">
      <section className="community-org-hero">
        <div className="community-org-hero-pattern" aria-hidden="true" />
        <div className="container community-org-hero-inner">
          <nav className="community-org-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span>/</span>
            <span aria-current="page">Community organisations</span>
          </nav>

          <div className="community-org-hero-copy">
            <span className="eyebrow">PEOPLE · PURPOSE · COMMUNITY</span>
            <h1>
              Stronger <em>together.</em>
            </h1>
            <p>
              Meet the groups, associations and initiatives helping make
              LourierPark a connected and caring place to call home.
            </p>
            <a href="#organisation-directory" className="button button-gold">
              Explore our organisations <ArrowRight size={16} />
            </a>
          </div>

          <div className="community-org-hero-art" aria-hidden="true">
            <div className="community-org-hero-art-ring community-org-hero-art-ring-one" />
            <div className="community-org-hero-art-ring community-org-hero-art-ring-two" />
            <div className="community-org-hero-art-icon">
              <HeartHandshake size={76} strokeWidth={1.05} />
            </div>
            <span className="community-org-hero-art-caption">
              OUR NEIGHBOURHOOD, OUR HOME
            </span>
          </div>
        </div>
      </section>

      <section className="community-org-intro section-pad">
        <div className="container community-org-intro-grid">
          <div>
            <span className="eyebrow">THE HEART OF OUR NEIGHBOURHOOD</span>
            <h2>
              Community is built by <em>people who care.</em>
            </h2>
          </div>
          <p>
            From looking out for one another to creating opportunities,
            activities and shared experiences, local organisations play an
            important role in the life of LourierPark. Explore the groups
            contributing to our neighbourhood and learn more about what they do.
          </p>
        </div>
      </section>

      <section
        className="community-org-directory section-pad"
        id="organisation-directory"
      >
        <div className="container">
          <div className="community-org-section-heading">
            <div>
              <span className="eyebrow">FIND YOUR COMMUNITY</span>
              <h2>
                Our community <em>organisations.</em>
              </h2>
              <p>
                Discover the people and initiatives bringing neighbours
                together.
              </p>
            </div>
            {!loading && !error && (
              <span className="community-org-count">
                {filteredOrganisations.length.toString().padStart(2, "0")}{" "}
                {filteredOrganisations.length === 1 ? "ORGANISATION" : "ORGANISATIONS"}
              </span>
            )}
          </div>

          <div className="community-org-toolbar">
            <label className="community-org-search">
              <Search size={18} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search organisations, activities or causes..."
                aria-label="Search community organisations"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </label>

            <div className="community-org-category-filters" aria-label="Filter by category">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category}
                  className={
                    selectedCategory === category
                      ? "community-org-filter is-active"
                      : "community-org-filter"
                  }
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="community-org-state" role="status">
              <RefreshCw className="community-org-spinner" size={25} />
              <h3>Discovering our community...</h3>
              <p>Loading published organisations.</p>
            </div>
          )}

          {!loading && error && (
            <div className="community-org-state community-org-state-error" role="alert">
              <Users size={32} />
              <h3>We couldn't load the directory.</h3>
              <p>{error}</p>
              <button
                type="button"
                className="button button-gold"
                onClick={() => window.location.reload()}
              >
                Try again <RefreshCw size={15} />
              </button>
            </div>
          )}

          {!loading && !error && filteredOrganisations.length === 0 && (
            <div className="community-org-state">
              <Users size={36} strokeWidth={1.2} />
              <h3>
                {organisations.length === 0
                  ? "Our directory is growing."
                  : "No organisations found."}
              </h3>
              <p>
                {organisations.length === 0
                  ? "Published community organisation profiles will appear here as they are added."
                  : "Try another search term or choose a different category."}
              </p>
              {(search || selectedCategory !== "All") && (
                <button
                  type="button"
                  className="community-org-reset"
                  onClick={() => {
                    setSearch("");
                    setSelectedCategory("All");
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {!loading && !error && featuredOrganisations.length > 0 && (
            <div className="community-org-featured-section">
              <div className="community-org-subheading">
                <span className="eyebrow">IN THE SPOTLIGHT</span>
                <h3>Featured in our <em>community.</em></h3>
              </div>
              <div className="community-org-grid community-org-grid-featured">
                {featuredOrganisations.map((organisation) => (
                  <OrganisationCard
                    key={organisation.id}
                    organisation={organisation}
                  />
                ))}
              </div>
            </div>
          )}

          {!loading &&
            !error &&
            filteredOrganisations.some((organisation) => !organisation.isFeatured) && (
              <div className="community-org-all-section">
                <div className="community-org-subheading">
                  <span className="eyebrow">
                    {featuredOrganisations.length > 0
                      ? "MORE TO DISCOVER"
                      : "THE COMMUNITY DIRECTORY"}
                  </span>
                  <h3>
                    {featuredOrganisations.length > 0
                      ? "Explore more organisations."
                      : "Find your people."}
                  </h3>
                </div>
                <div className="community-org-grid">
                  {filteredOrganisations
                    .filter((organisation) => !organisation.isFeatured)
                    .map((organisation) => (
                      <OrganisationCard
                        key={organisation.id}
                        organisation={organisation}
                      />
                    ))}
                </div>
              </div>
            )}
        </div>
      </section>

      <section className="community-org-cta">
        <div className="container community-org-cta-inner">
          <div>
            <span className="eyebrow">BE PART OF THE STORY</span>
            <h2>
              Have a community initiative? <em>Let's connect.</em>
            </h2>
            <p>
              If your group is making a difference in LourierPark, we'd love
              to learn more about it.
            </p>
          </div>
          <Link to="/contact" className="button button-gold">
            Get in touch <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
    </main>
  );
}
