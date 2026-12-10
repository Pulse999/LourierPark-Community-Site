
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Newspaper,
  Search,
  ShieldAlert,
  PawPrint,
  UserRoundSearch,
  Megaphone,
  RefreshCw,
} from "lucide-react";

import { apiRequest } from "../src/api/client";

type ContentType =
  | "NEWS"
  | "ANNOUNCEMENT"
  | "MISSING_PERSON"
  | "MISSING_PET"
  | "SAFETY_ALERT";

type AlertStatus = "ACTIVE" | "SIGHTED" | "FOUND" | "REUNITED" | "CLOSED";

interface CommunityPost {
  id: string;
  type: ContentType;
  title: string;
  slug: string;
  excerpt: string | null;
  coverImage: string | null;
  isFeatured: boolean;
  publishedAt: string | null;
  alertStatus: AlertStatus | null;
  lastSeenAt: string | null;
  lastSeenLocation: string | null;
  personAge: number | null;
  personDescription: string | null;
  clothingDescription: string | null;
  petName: string | null;
  petSpecies: string | null;
  petBreed: string | null;
  petColor: string | null;
  petDescription: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
}

interface NewsApiResponse {
  status: string;
  results: number;
  data: CommunityPost[];
}

const categories: {
  label: string;
  value: ContentType | "ALL";
  icon: typeof Newspaper;
}[] = [
  { label: "All updates", value: "ALL", icon: Newspaper },
  { label: "News", value: "NEWS", icon: Newspaper },
  { label: "Announcements", value: "ANNOUNCEMENT", icon: Megaphone },
  { label: "Missing persons", value: "MISSING_PERSON", icon: UserRoundSearch },
  { label: "Missing pets", value: "MISSING_PET", icon: PawPrint },
  { label: "Safety alerts", value: "SAFETY_ALERT", icon: ShieldAlert },
];

const typeLabels: Record<ContentType, string> = {
  NEWS: "Community News",
  ANNOUNCEMENT: "Announcement",
  MISSING_PERSON: "Missing Person",
  MISSING_PET: "Missing Pet",
  SAFETY_ALERT: "Safety Alert",
};

function formatDate(date: string | null) {
  if (!date) return "Recently published";

  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

function getTypeIcon(type: ContentType) {
  switch (type) {
    case "ANNOUNCEMENT":
      return Megaphone;
    case "MISSING_PERSON":
      return UserRoundSearch;
    case "MISSING_PET":
      return PawPrint;
    case "SAFETY_ALERT":
      return ShieldAlert;
    default:
      return Newspaper;
  }
}

function getAlertLabel(status: AlertStatus | null) {
  if (!status) return null;

  const labels: Record<AlertStatus, string> = {
    ACTIVE: "Active alert",
    SIGHTED: "Sighted",
    FOUND: "Found",
    REUNITED: "Reunited",
    CLOSED: "Closed",
  };

  return labels[status];
}

export default function CommunityNewsPage() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [activeCategory, setActiveCategory] =
    useState<ContentType | "ALL">("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadPosts() {
      try {
        setLoading(true);
        setError("");

        const endpoint =
          activeCategory === "ALL"
            ? "/news"
            : `/news?type=${activeCategory}`;

        const response = await apiRequest<NewsApiResponse>(endpoint);

        if (isMounted) {
          setPosts(response.data ?? []);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "We couldn't load community updates. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadPosts();

    return () => {
      isMounted = false;
    };
  }, [activeCategory]);

  const featuredPost = posts.find(
    (post) => post.isFeatured && post.type === "NEWS"
  );

  const remainingPosts = posts.filter(
    (post) => post.id !== featuredPost?.id
  );

  const isAlert = (type: ContentType) =>
    type === "MISSING_PERSON" ||
    type === "MISSING_PET" ||
    type === "SAFETY_ALERT";

  return (
    <div className="community-news-page">
      {/* PAGE HERO */}
      <section className="community-news-hero">
        <div className="community-news-hero-image" />

        <div className="community-news-hero-overlay">
          <div className="community-news-container">
            <span className="community-news-eyebrow">
              OUR COMMUNITY. OUR STORIES.
            </span>

            <h1>
              The latest from
              <br />
              <em>LourierPark.</em>
            </h1>

            <p>
              Community stories, important announcements and updates
              that keep our neighbourhood connected.
            </p>

            <a href="#latest-updates" className="community-news-hero-link">
              Explore community updates
              <ArrowRight size={18} />
            </a>
          </div>
        </div>
      </section>

      {/* NEWS CONTENT */}
      <section
        className="community-news-content"
        id="latest-updates"
      >
        <div className="community-news-container">
          <div className="community-news-heading">
            <div>
              <span className="community-news-eyebrow">
                STAY CONNECTED
              </span>

              <h2>News & announcements</h2>

              <p>
                Everything happening in and around our neighbourhood.
              </p>
            </div>

            <div className="community-news-heading-mark">
              <Newspaper size={30} />
            </div>
          </div>

          {/* CATEGORY FILTERS */}
          <div className="community-news-filters">
            {categories.map((category) => {
              const Icon = category.icon;
              const active = activeCategory === category.value;

              return (
                <button
                  key={category.value}
                  type="button"
                  className={`community-news-filter ${
                    active ? "active" : ""
                  }`}
                  onClick={() => setActiveCategory(category.value)}
                  aria-pressed={active}
                >
                  <Icon size={16} />
                  {category.label}
                </button>
              );
            })}
          </div>

          {/* LOADING */}
          {loading && (
            <div className="community-news-state">
              <RefreshCw className="community-news-spinner" size={28} />
              <h3>Gathering community updates</h3>
              <p>Please wait while we load the latest stories.</p>
            </div>
          )}

          {/* ERROR */}
          {!loading && error && (
            <div className="community-news-state community-news-error">
              <ShieldAlert size={30} />
              <h3>We couldn't load the updates</h3>
              <p>{error}</p>

              <button
                type="button"
                onClick={() => setActiveCategory(activeCategory)}
                className="community-news-retry"
              >
                Try again
              </button>
            </div>
          )}

          {/* FEATURED STORY */}
          {!loading && !error && featuredPost && (
            <article className="community-news-featured">
              <Link
                to={`/community/news/${featuredPost.slug}`}
                className="community-news-featured-image"
                style={{
                  backgroundImage: `url("${
                    featuredPost.coverImage ||
                    "/images/adventures-in-the-hood.jpg"
                  }")`,
                }}
                aria-label={`Read ${featuredPost.title}`}
              >
                <span className="community-news-featured-label">
                  FEATURED STORY
                </span>
              </Link>

              <div className="community-news-featured-copy">
                <span className="community-news-category">
                  {typeLabels[featuredPost.type]}
                </span>

                <h2>
                  <Link to={`/community/news/${featuredPost.slug}`}>
                    {featuredPost.title}
                  </Link>
                </h2>

                <p>
                  {featuredPost.excerpt ||
                    "Discover the latest story from our community."}
                </p>

                <div className="community-news-meta">
                  <span>
                    <CalendarDays size={15} />
                    {formatDate(featuredPost.publishedAt)}
                  </span>
                </div>

                <Link
                  to={`/community/news/${featuredPost.slug}`}
                  className="community-news-read-more"
                >
                  Read full story <ArrowRight size={17} />
                </Link>
              </div>
            </article>
          )}

          {/* LATEST POSTS */}
          {!loading && !error && remainingPosts.length > 0 && (
            <div className="community-news-listing">
              <div className="community-news-listing-heading">
                <div>
                  <span className="community-news-eyebrow">
                    FROM THE NEIGHBOURHOOD
                  </span>
                  <h2>
                    {activeCategory === "ALL"
                      ? "Latest updates"
                      : categories.find(
                          (item) => item.value === activeCategory
                        )?.label}
                  </h2>
                </div>

                <span className="community-news-count">
                  {posts.length} {posts.length === 1 ? "story" : "stories"}
                </span>
              </div>

              <div className="community-news-grid">
                {remainingPosts.map((post) => {
                  const Icon = getTypeIcon(post.type);

                  return (
                    <article
                      className={`community-news-card ${
                        isAlert(post.type) ? "is-alert" : ""
                      }`}
                      key={post.id}
                    >
                      <Link
                        to={`/community/news/${post.slug}`}
                        className="community-news-card-image"
                        style={{
                          backgroundImage: `url("${
                            post.coverImage ||
                            "/images/adventures-in-the-hood.jpg"
                          }")`,
                        }}
                        aria-label={`Read ${post.title}`}
                      >
                        <span className="community-news-card-category">
                          <Icon size={13} />
                          {typeLabels[post.type]}
                        </span>
                      </Link>

                      <div className="community-news-card-copy">
                        <div className="community-news-card-date">
                          <CalendarDays size={14} />
                          {formatDate(post.publishedAt)}
                        </div>

                        <h3>
                          <Link to={`/community/news/${post.slug}`}>
                            {post.title}
                          </Link>
                        </h3>

                        <p>
                          {post.excerpt ||
                            "Read more about this update from LourierPark."}
                        </p>

                        {isAlert(post.type) && post.alertStatus && (
                          <span className="community-news-alert-status">
                            {getAlertLabel(post.alertStatus)}
                          </span>
                        )}

                        <Link
                          to={`/community/news/${post.slug}`}
                          className="community-news-card-link"
                        >
                          Read more <ArrowRight size={16} />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* EMPTY STATE */}
          {!loading && !error && posts.length === 0 && (
            <div className="community-news-state community-news-empty">
              <div className="community-news-empty-icon">
                {activeCategory === "ALL" ? (
                  <Search size={30} />
                ) : (
                  <Newspaper size={30} />
                )}
              </div>

              <h3>No updates just yet</h3>

              <p>
                There are currently no published updates in this category.
                Please check back soon.
              </p>

              {activeCategory !== "ALL" && (
                <button
                  type="button"
                  onClick={() => setActiveCategory("ALL")}
                  className="community-news-retry"
                >
                  View all updates
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
