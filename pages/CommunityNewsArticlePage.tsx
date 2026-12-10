import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Clock,
  Phone,
  Mail,
  UserRound,
  PawPrint,
  ShieldAlert,
  Newspaper,
  UserRoundSearch,
  AlertCircle,
} from "lucide-react";
import DOMPurify from "dompurify";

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
  body: string;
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
  author: {
    name: string;
  } | null;
}

interface ArticleApiResponse {
  status: string;
  data: CommunityPost;
}

const typeLabels: Record<ContentType, string> = {
  NEWS: "Community News",
  ANNOUNCEMENT: "Announcement",
  MISSING_PERSON: "Missing Person",
  MISSING_PET: "Missing Pet",
  SAFETY_ALERT: "Safety Alert",
};

const alertStatusLabels: Record<AlertStatus, string> = {
  ACTIVE: "Active alert",
  SIGHTED: "Sighted",
  FOUND: "Found",
  REUNITED: "Reunited",
  CLOSED: "Closed",
};

function formatDate(date: string | null) {
  if (!date) return "Recently published";

  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

function formatDateTime(date: string | null) {
  if (!date) return null;

  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function getTypeIcon(type: ContentType) {
  switch (type) {
    case "ANNOUNCEMENT":
      return AlertCircle;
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

export default function CommunityNewsArticlePage() {
  const { slug } = useParams<{ slug: string }>();

  const [post, setPost] = useState<CommunityPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadArticle() {
      if (!slug) {
        setError("The requested article could not be identified.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");
        setPost(null);

        const response = await apiRequest<ArticleApiResponse>(
          `/news/${encodeURIComponent(slug)}`,
        );

        if (isMounted) {
          setPost(response.data);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "We couldn't load this community story.",
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadArticle();

    return () => {
      isMounted = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="community-article-page">
        <div className="community-article-state">
          <div className="community-article-loader" />
          <h2>Loading community story</h2>
          <p>Please wait while we retrieve this article.</p>
        </div>
      </main>
    );
  }

  if (error || !post) {
    return (
      <main className="community-article-page">
        <div className="community-article-state">
          <div className="community-article-state-icon">
            <AlertCircle size={32} />
          </div>

          <span className="community-article-eyebrow">COMMUNITY UPDATES</span>

          <h2>Story unavailable</h2>

          <p>
            {error ||
              "This story may have been removed or is no longer available."}
          </p>

          <Link to="/community/news" className="community-article-back-button">
            <ArrowLeft size={17} />
            Back to community news
          </Link>
        </div>
      </main>
    );
  }

  const TypeIcon = getTypeIcon(post.type);

  const isMissingPerson = post.type === "MISSING_PERSON";
  const isMissingPet = post.type === "MISSING_PET";
  const isSafetyAlert = post.type === "SAFETY_ALERT";
  const isMissingAlert = isMissingPerson || isMissingPet;

  return (
    <main className="community-article-page">
      {/* ARTICLE HERO */}
      <section className="community-article-hero">
        <div
          className="community-article-cover"
          style={{
            backgroundImage: `url("${
              post.coverImage || "/images/adventures-in-the-hood.jpg"
            }")`,
          }}
        />

        <div className="community-article-hero-overlay" />

        <div className="community-article-hero-content">
          <div className="community-article-container">
            <Link to="/community/news" className="community-article-back-link">
              <ArrowLeft size={16} />
              All community updates
            </Link>

            <span className="community-article-category">
              <TypeIcon size={15} />
              {typeLabels[post.type]}
            </span>

            <h1>{post.title}</h1>

            {post.excerpt && (
              <p className="community-article-excerpt">{post.excerpt}</p>
            )}

            <div className="community-article-meta">
              <span>
                <CalendarDays size={15} />
                {formatDate(post.publishedAt)}
              </span>

              {post.author?.name && (
                <span>
                  <UserRound size={15} />
                  {post.author.name}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ARTICLE BODY */}
      <section className="community-article-content">
        <div className="community-article-container">
          <div className="community-article-layout">
            <article className="community-article-main">
              {/* MISSING PERSON / PET ALERT */}
              {isMissingAlert && (
                <section className="community-alert-panel">
                  <div className="community-alert-heading">
                    <div className="community-alert-icon">
                      {isMissingPerson ? (
                        <UserRoundSearch size={24} />
                      ) : (
                        <PawPrint size={24} />
                      )}
                    </div>

                    <div>
                      <span>COMMUNITY ALERT</span>
                      <h2>
                        {isMissingPerson
                          ? "Missing person information"
                          : "Missing pet information"}
                      </h2>
                    </div>
                  </div>

                  {post.alertStatus && (
                    <div
                      className={`community-alert-status status-${post.alertStatus.toLowerCase()}`}
                    >
                      {alertStatusLabels[post.alertStatus]}
                    </div>
                  )}

                  <div className="community-alert-details">
                    {isMissingPerson && (
                      <>
                        {post.personAge !== null && (
                          <div className="community-alert-detail">
                            <span>Age</span>
                            <strong>{post.personAge} years old</strong>
                          </div>
                        )}

                        {post.personDescription && (
                          <div className="community-alert-detail">
                            <span>Description</span>
                            <strong>{post.personDescription}</strong>
                          </div>
                        )}

                        {post.clothingDescription && (
                          <div className="community-alert-detail">
                            <span>Clothing last seen wearing</span>
                            <strong>{post.clothingDescription}</strong>
                          </div>
                        )}
                      </>
                    )}

                    {isMissingPet && (
                      <>
                        {post.petName && (
                          <div className="community-alert-detail">
                            <span>Pet name</span>
                            <strong>{post.petName}</strong>
                          </div>
                        )}

                        {post.petSpecies && (
                          <div className="community-alert-detail">
                            <span>Animal</span>
                            <strong>{post.petSpecies}</strong>
                          </div>
                        )}

                        {post.petBreed && (
                          <div className="community-alert-detail">
                            <span>Breed</span>
                            <strong>{post.petBreed}</strong>
                          </div>
                        )}

                        {post.petColor && (
                          <div className="community-alert-detail">
                            <span>Colour</span>
                            <strong>{post.petColor}</strong>
                          </div>
                        )}

                        {post.petDescription && (
                          <div className="community-alert-detail">
                            <span>Description</span>
                            <strong>{post.petDescription}</strong>
                          </div>
                        )}
                      </>
                    )}

                    {post.lastSeenLocation && (
                      <div className="community-alert-detail">
                        <span>Last seen location</span>
                        <strong>
                          <MapPin size={15} />
                          {post.lastSeenLocation}
                        </strong>
                      </div>
                    )}

                    {post.lastSeenAt && (
                      <div className="community-alert-detail">
                        <span>Last seen</span>
                        <strong>
                          <Clock size={15} />
                          {formatDateTime(post.lastSeenAt)}
                        </strong>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* SAFETY ALERT */}
              {isSafetyAlert && (
                <section className="community-safety-panel">
                  <div className="community-safety-icon">
                    <ShieldAlert size={25} />
                  </div>

                  <div>
                    <span>COMMUNITY SAFETY NOTICE</span>
                    <h2>Important neighbourhood update</h2>
                    <p>
                      Please read the following information carefully and share
                      it responsibly with affected community members.
                    </p>
                  </div>
                </section>
              )}

              {/* ARTICLE BODY */}
              <div
                className="community-article-rich-text"
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(post.body || ""),
                }}
              />

              <div className="community-article-footer">
                <span>OUR NEIGHBOURHOOD, OUR HOME.</span>

                <Link to="/community/news">
                  <ArrowLeft size={16} />
                  Back to all updates
                </Link>
              </div>
            </article>

            {/* SIDEBAR */}
            <aside className="community-article-sidebar">
              {isMissingAlert &&
                (post.contactName ||
                  post.contactPhone ||
                  post.contactEmail) && (
                  <section className="community-contact-card">
                    <span className="community-article-eyebrow">
                      HELP THE COMMUNITY
                    </span>

                    <h3>Contact information</h3>

                    <p>
                      If you have relevant information, please use the contact
                      details provided below.
                    </p>

                    {post.contactName && (
                      <div className="community-contact-detail">
                        <UserRound size={17} />
                        <span>{post.contactName}</span>
                      </div>
                    )}

                    {post.contactPhone && (
                      <a
                        href={`tel:${post.contactPhone.replace(/[^+\d]/g, "")}`}
                        className="community-contact-detail"
                      >
                        <Phone size={17} />
                        <span>{post.contactPhone}</span>
                      </a>
                    )}

                    {post.contactEmail && (
                      <a
                        href={`mailto:${post.contactEmail}`}
                        className="community-contact-detail"
                      >
                        <Mail size={17} />
                        <span>{post.contactEmail}</span>
                      </a>
                    )}
                  </section>
                )}

              <section className="community-article-sidebar-card">
                <span className="community-article-eyebrow">
                  LOUIERPARK COMMUNITY
                </span>

                <h3>Stay connected.</h3>

                <p>
                  Keep up with the latest stories, announcements and important
                  neighbourhood information.
                </p>

                <Link to="/community/news">
                  Explore more updates
                  <ArrowLeft size={16} />
                </Link>
              </section>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
