
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  MapPin,
  Navigation,
  CalendarCheck,
  AlertCircle,
} from "lucide-react";
import { apiRequest } from "../src/api/client";
import "./CommunityEventDetailPage.css";

type EventCategory = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
};

type CommunityEvent = {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  startAt: string;
  endAt: string | null;
  timezone: string;
  allDay: boolean;
  venueName: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  publishedAt: string | null;
  category: EventCategory | null;
};

type EventDetailResponse = {
  status: string;
  data: CommunityEvent;
};

const TIME_ZONE = "Africa/Johannesburg";

const dateFormatter = new Intl.DateTimeFormat("en-ZA", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: TIME_ZONE,
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-ZA", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: TIME_ZONE,
});

const timeFormatter = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: TIME_ZONE,
});

function formatDate(value: string) {
  return dateFormatter.format(new Date(value));
}

function formatDateTime(value: string) {
  return dateTimeFormatter.format(new Date(value));
}

function formatTime(value: string) {
  return timeFormatter.format(new Date(value));
}

function isSameDay(first: string, second: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  });

  return formatter.format(new Date(first)) === formatter.format(new Date(second));
}

function getEventSchedule(event: CommunityEvent) {
  if (event.allDay) {
    if (event.endAt && !isSameDay(event.startAt, event.endAt)) {
      return `${formatDate(event.startAt)} – ${formatDate(event.endAt)}`;
    }

    return formatDate(event.startAt);
  }

  if (!event.endAt) {
    return `${formatDate(event.startAt)} · ${formatTime(event.startAt)}`;
  }

  if (isSameDay(event.startAt, event.endAt)) {
    return `${formatDate(event.startAt)} · ${formatTime(event.startAt)} – ${formatTime(event.endAt)}`;
  }

  return `${formatDateTime(event.startAt)} – ${formatDateTime(event.endAt)}`;
}

function getDirectionsUrl(event: CommunityEvent) {
  const destination =
    event.latitude !== null && event.longitude !== null
      ? `${event.latitude},${event.longitude}`
      : [event.venueName, event.address].filter(Boolean).join(", ");

  if (!destination) {
    return null;
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export default function CommunityEventDetailPage() {
  const { slug } = useParams<{ slug: string }>();

  const [event, setEvent] = useState<CommunityEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadEvent() {
      if (!slug) {
        setError("The requested event could not be identified.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setEvent(null);

      try {
        const response = await apiRequest<EventDetailResponse>(
          `/events/${encodeURIComponent(slug)}`
        );

        if (active) {
          setEvent(response.data);
        }
      } catch {
        if (active) {
          setError(
            "We couldn't find this event. It may have been removed or is no longer published."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadEvent();

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="community-event-detail-page">
        <div className="community-event-detail-container">
          <div className="community-event-detail-skeleton">
            <div className="community-event-detail-skeleton-image" />
            <div className="community-event-detail-skeleton-content">
              <div className="community-event-detail-skeleton-line short" />
              <div className="community-event-detail-skeleton-line title" />
              <div className="community-event-detail-skeleton-line" />
              <div className="community-event-detail-skeleton-line" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (error || !event) {
    return (
      <main className="community-event-detail-page">
        <div className="community-event-detail-container">
          <div className="community-event-detail-error">
            <span className="community-event-detail-error-icon">
              <AlertCircle size={28} />
            </span>

            <p className="community-event-detail-eyebrow">
              Community events
            </p>

            <h1>Event unavailable</h1>

            <p>
              {error || "The event you're looking for could not be found."}
            </p>

            <Link
              to="/community/events"
              className="community-event-detail-back-button"
            >
              <ArrowLeft size={17} />
              Back to community events
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const directionsUrl = getDirectionsUrl(event);

  return (
    <main className="community-event-detail-page">
      <div className="community-event-detail-container">
        <Link
          to="/community/events"
          className="community-event-detail-breadcrumb"
        >
          <ArrowLeft size={17} />
          Back to community events
        </Link>

        <article className="community-event-detail-article">
          <div className="community-event-detail-hero">
            {event.coverImage ? (
              <img
                src={event.coverImage}
                alt={event.title}
                className="community-event-detail-hero-image"
              />
            ) : (
              <div className="community-event-detail-hero-placeholder">
                <CalendarDays size={64} strokeWidth={1.2} />
                <span>Community Events</span>
              </div>
            )}

            <div className="community-event-detail-hero-overlay" />

            <div className="community-event-detail-hero-content">
              {event.category && (
                <span className="community-event-detail-category">
                  {event.category.name}
                </span>
              )}

              <h1>{event.title}</h1>

              {event.publishedAt && (
                <p className="community-event-detail-published">
                  <CalendarCheck size={15} />
                  Published {formatDate(event.publishedAt)}
                </p>
              )}
            </div>
          </div>

          <div className="community-event-detail-body">
            <div className="community-event-detail-main">
              <section className="community-event-detail-description">
                <p className="community-event-detail-section-label">
                  About this event
                </p>

                <h2>Join your community</h2>

                <div className="community-event-detail-description-text">
                  {event.description || "More information about this event will be shared soon."}
                </div>
              </section>

              {event.category?.description && (
                <div className="community-event-detail-category-note">
                  <span>Event category</span>
                  <p>{event.category.description}</p>
                </div>
              )}

              <div className="community-event-detail-community-note">
                <div className="community-event-detail-community-icon">
                  <CalendarDays size={22} />
                </div>

                <div>
                  <h3>Be part of LourierPark</h3>
                  <p>
                    Community events bring neighbours together. Visit our
                    events page to discover more activities and upcoming
                    gatherings.
                  </p>

                  <Link to="/community/events">
                    Explore more events
                    <ArrowLeft size={15} className="community-event-detail-arrow" />
                  </Link>
                </div>
              </div>
            </div>

            <aside className="community-event-detail-sidebar">
              <div className="community-event-detail-info-card">
                <h2>Event information</h2>

                <div className="community-event-detail-info-item">
                  <span className="community-event-detail-info-icon">
                    <CalendarDays size={20} />
                  </span>

                  <div>
                    <span className="community-event-detail-info-label">
                      Date
                    </span>
                    <p>{formatDate(event.startAt)}</p>

                    {event.endAt && !isSameDay(event.startAt, event.endAt) && (
                      <p className="community-event-detail-secondary">
                        Until {formatDate(event.endAt)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="community-event-detail-info-item">
                  <span className="community-event-detail-info-icon">
                    <Clock3 size={20} />
                  </span>

                  <div>
                    <span className="community-event-detail-info-label">
                      Time
                    </span>
                    <p>
                      {event.allDay
                        ? "All day"
                        : event.endAt
                          ? getEventSchedule(event).split(" · ")[1] || getEventSchedule(event)
                          : formatTime(event.startAt)}
                    </p>
                    <span className="community-event-detail-secondary">
                      South African time
                    </span>
                  </div>
                </div>

                {(event.venueName || event.address) && (
                  <div className="community-event-detail-info-item">
                    <span className="community-event-detail-info-icon">
                      <MapPin size={20} />
                    </span>

                    <div>
                      <span className="community-event-detail-info-label">
                        Location
                      </span>

                      {event.venueName && <p>{event.venueName}</p>}

                      {event.address && (
                        <p className="community-event-detail-secondary">
                          {event.address}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {directionsUrl && (
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="community-event-detail-directions"
                  >
                    <Navigation size={17} />
                    Get directions
                  </a>
                )}
              </div>

              <div className="community-event-detail-help-card">
                <h3>Have an event to share?</h3>
                <p>
                  Help keep the neighbourhood connected by suggesting a
                  community event.
                </p>
                <Link to="/community/events">
                  Submit an event suggestion
                </Link>
              </div>
            </aside>
          </div>
        </article>
      </div>
    </main>
  );
}
