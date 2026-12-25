import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  MapPin,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { apiRequest, apiUploadBinary } from "../src/api/client";
import "./CommunityEventsPage.css";


type EventCategory = {
  id: string;
  name: string;
  slug: string;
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

type EventsApiResponse = {
  status: string;
  results: number;
  data: CommunityEvent[];
};

type SuggestionResponse = {
  status: string;
  message: string;
  data: {
    id: string;
    eventTitle: string;
    status: string;
    createdAt: string;
    trackingReference: string;
  };
};

type TrackedSubmission = {
  eventTitle: string;
  suggestedStartAt: string;
  suggestedEndAt: string | null;
  timezone: string;
  status: string;
  createdAt: string;
  statusHistory: Array<{
    previousStatus: string | null;
    newStatus: string;
    publicMessage: string | null;
    createdAt: string;
  }>;
};

type TrackingResponse = { status: string; data: TrackedSubmission };

const TRACKING_STORAGE_KEY = "lourierpark.eventSubmissionReferences";

function readSavedReferences(): string[] {
  try {
    const value = JSON.parse(
      localStorage.getItem(TRACKING_STORAGE_KEY) || "[]",
    );
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

type PosterUploadResponse = {
  status: string;
  message: string;
  data: {
    url: string;
    pathname: string;
  };
};

type SubmitterType = "RESIDENT" | "ORGANISATION";

type SuggestionForm = {
  eventTitle: string;
  description: string;
  suggestedStartAt: string;
  suggestedEndAt: string;
  venueName: string;
  address: string;
  submitterType: SubmitterType;
  submitterName: string;
  submitterEmail: string;
  submitterPhone: string;
  organisationName: string;
};

const initialForm: SuggestionForm = {
  eventTitle: "",
  description: "",
  suggestedStartAt: "",
  suggestedEndAt: "",
  venueName: "",
  address: "",
  submitterType: "RESIDENT",
  submitterName: "",
  submitterEmail: "",
  submitterPhone: "",
  organisationName: "",
};

const monthFormatter = new Intl.DateTimeFormat("en-ZA", {
  month: "long",
  year: "numeric",
});

const dateFormatter = new Intl.DateTimeFormat("en-ZA", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Africa/Johannesburg",
});

const timeFormatter = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Africa/Johannesburg",
});

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getEventDateKey(value: string): string {
  return getLocalDateKey(new Date(value));
}

function getMonthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function getCalendarDays(date: Date): Date[] {
  const firstDay = getMonthStart(date);
  const startOffset = firstDay.getDay();
  const gridStart = new Date(
    firstDay.getFullYear(),
    firstDay.getMonth(),
    1 - startOffset,
  );

  return Array.from({ length: 42 }, (_, index) => {
    return new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
    );
  });
}

function formatEventTime(event: CommunityEvent): string {
  if (event.allDay) {
    return "All day";
  }

  const start = new Date(event.startAt);

  if (!event.endAt) {
    return timeFormatter.format(start);
  }

  const end = new Date(event.endAt);

  return `${timeFormatter.format(start)} – ${timeFormatter.format(end)}`;
}

function isUpcoming(event: CommunityEvent): boolean {
  return new Date(event.startAt).getTime() >= Date.now();
}

const MAX_POSTER_SIZE = 4 * 1024 * 1024;
const MAX_POSTER_DIMENSION = 1800;

async function compressEventPoster(file: File): Promise<File> {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Please choose a JPEG, PNG or WebP image.");
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error(
      "The selected image is too large to process. Choose an image under 15 MB.",
    );
  }

  const bitmap = await createImageBitmap(file);

  try {
    const scale = Math.min(
      1,
      MAX_POSTER_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error(
        "Your browser couldn't prepare this image. Please try another image.",
      );
    }

    context.drawImage(bitmap, 0, 0, width, height);

    const createBlob = (quality: number) =>
      new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else
              reject(
                new Error(
                  "The image couldn't be compressed. Please try another image.",
                ),
              );
          },
          "image/webp",
          quality,
        );
      });

    let compressedBlob = await createBlob(0.84);

    if (compressedBlob.size > MAX_POSTER_SIZE) {
      compressedBlob = await createBlob(0.68);
    }

    if (compressedBlob.size > MAX_POSTER_SIZE) {
      throw new Error(
        "The compressed poster is still larger than 4 MB. Please choose a smaller image.",
      );
    }

    const baseName = file.name.replace(/\\.[^.]+$/, "") || "event-poster";

    return new File([compressedBlob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

export default function CommunityEventsPage() {
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [currentMonth, setCurrentMonth] = useState(() => {
    return getMonthStart(new Date());
  });

  const [selectedDate, setSelectedDate] = useState(() => {
    return getLocalDateKey(new Date());
  });

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const [showSuggestionForm, setShowSuggestionForm] = useState(false);
  const [form, setForm] = useState<SuggestionForm>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submittedReference, setSubmittedReference] = useState("");
  const [trackingReference, setTrackingReference] = useState(
    () => readSavedReferences()[0] ?? "",
  );
  const [savedReferences, setSavedReferences] = useState<string[]>(() =>
    readSavedReferences(),
  );
  const [trackingResult, setTrackingResult] =
    useState<TrackedSubmission | null>(null);
  const [trackingError, setTrackingError] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [copiedReference, setCopiedReference] = useState(false);
  const [selectedPoster, setSelectedPoster] = useState<File | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState("");
  const [uploadingPoster, setUploadingPoster] = useState(false);

  useEffect(() => {
    if (!selectedPoster) {
      setPosterPreviewUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(selectedPoster);
    setPosterPreviewUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedPoster]);

  useEffect(() => {
    let active = true;

    async function loadEvents() {
      try {
        setLoading(true);
        setLoadError("");

        const response = await apiRequest<EventsApiResponse>("/events");

        if (active) {
          setEvents(Array.isArray(response.data) ? response.data : []);
        }
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "We couldn't load community events. Please try again.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadEvents();

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const categoryMap = new Map<string, EventCategory>();

    events.forEach((event) => {
      if (event.category) {
        categoryMap.set(event.category.id, event.category);
      }
    });

    return Array.from(categoryMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [events]);

  const filteredEvents = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return events.filter((event) => {
      const matchesSearch =
        !normalizedSearch ||
        event.title.toLowerCase().includes(normalizedSearch) ||
        event.description.toLowerCase().includes(normalizedSearch) ||
        (event.venueName ?? "").toLowerCase().includes(normalizedSearch);

      const matchesCategory =
        selectedCategory === "all" || event.category?.id === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [events, search, selectedCategory]);

  const calendarDays = useMemo(
    () => getCalendarDays(currentMonth),
    [currentMonth],
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CommunityEvent[]>();

    filteredEvents.forEach((event) => {
      const key = getEventDateKey(event.startAt);
      const existing = map.get(key) ?? [];

      existing.push(event);
      map.set(key, existing);
    });

    map.forEach((items) => {
      items.sort(
        (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
      );
    });

    return map;
  }, [filteredEvents]);

  const selectedDateEvents = eventsByDate.get(selectedDate) ?? [];

  const upcomingEvents = useMemo(() => {
    return filteredEvents
      .filter(isUpcoming)
      .sort(
        (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
      )
      .slice(0, 4);
  }, [filteredEvents]);

  const monthEventsCount = useMemo(() => {
    return filteredEvents.filter((event) => {
      const date = new Date(event.startAt);

      return (
        date.getFullYear() === currentMonth.getFullYear() &&
        date.getMonth() === currentMonth.getMonth()
      );
    }).length;
  }, [filteredEvents, currentMonth]);

  function changeMonth(direction: number) {
    setCurrentMonth(
      (previous) =>
        new Date(previous.getFullYear(), previous.getMonth() + direction, 1),
    );
  }

  function openSuggestionForm() {
    setSubmitError("");
    setSubmitSuccess("");
    setShowSuggestionForm(true);
  }

  function closeSuggestionForm() {
    if (submitting) return;

    setShowSuggestionForm(false);
    setSubmitError("");
  }

  function updateForm<K extends keyof SuggestionForm>(
    field: K,
    value: SuggestionForm[K],
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handlePosterSelection(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setSubmitError("");

    try {
      const compressedFile = await compressEventPoster(file);
      setSelectedPoster(compressedFile);
    } catch (error) {
      setSelectedPoster(null);
      setSubmitError(
        error instanceof Error
          ? error.message
          : "We couldn't prepare that poster. Please try another image.",
      );
    }

    event.target.value = "";
  }

  async function handleSuggestionSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setSubmitError("");
    setSubmitSuccess("");

    if (
      form.suggestedEndAt &&
      new Date(form.suggestedEndAt) <= new Date(form.suggestedStartAt)
    ) {
      setSubmitError("The event end date and time must be after its start.");
      return;
    }

    if (
      form.submitterType === "ORGANISATION" &&
      !form.organisationName.trim()
    ) {
      setSubmitError("Please provide your organisation's name.");
      return;
    }

    const payload = {
      eventTitle: form.eventTitle.trim(),
      description: form.description.trim(),
      coverImage: null as string | null,
      suggestedStartAt: new Date(form.suggestedStartAt).toISOString(),
      suggestedEndAt: form.suggestedEndAt
        ? new Date(form.suggestedEndAt).toISOString()
        : null,
      venueName: form.venueName.trim() || null,
      address: form.address.trim() || null,
      submitterType: form.submitterType,
      submitterName: form.submitterName.trim(),
      submitterEmail: form.submitterEmail.trim(),
      submitterPhone: form.submitterPhone.trim() || null,
      organisationName:
        form.submitterType === "ORGANISATION"
          ? form.organisationName.trim()
          : null,
    };

    try {
      setSubmitting(true);

      if (selectedPoster) {
        setUploadingPoster(true);

        const uploadResponse = await apiUploadBinary<PosterUploadResponse>(
          "/events/poster-upload",
          selectedPoster,
        );

        if (!uploadResponse.data?.url) {
          throw new Error(
            "The poster upload did not return an image URL. Please try again.",
          );
        }

        payload.coverImage = uploadResponse.data.url;
      }

      const response = await apiRequest<SuggestionResponse>(
        "/events/suggestions",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      const reference = response.data?.trackingReference;
      if (!reference) {
        throw new Error(
          "Your suggestion was submitted, but the tracking reference was missing. Please contact the community administrators before closing this message.",
        );
      }

      const nextReferences = [
        reference,
        ...readSavedReferences().filter((item) => item !== reference),
      ].slice(0, 10);
      try {
        localStorage.setItem(
          TRACKING_STORAGE_KEY,
          JSON.stringify(nextReferences),
        );
      } catch {
        /* The reference remains visible for manual saving. */
      }
      setSavedReferences(nextReferences);
      setSubmittedReference(reference);
      setTrackingReference(reference);
      setSubmitSuccess(
        response.message ||
          "Your event suggestion has been submitted for review.",
      );

      setForm(initialForm);
      setSelectedPoster(null);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "We couldn't submit your suggestion. Please try again.",
      );
    } finally {
      setSubmitting(false);
      setUploadingPoster(false);
    }
  }

  async function handleTrackSubmission(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setTrackingLoading(true);
    setTrackingError("");
    setTrackingResult(null);
    try {
      const response = await apiRequest<TrackingResponse>("/events/track", {
        method: "POST",
        body: JSON.stringify({
          trackingReference: trackingReference.trim().toUpperCase(),
        }),
      });
      setTrackingResult(response.data);
    } catch (error) {
      setTrackingError(
        error instanceof Error
          ? error.message
          : "We couldn't find that submission. Check the reference and try again.",
      );
    } finally {
      setTrackingLoading(false);
    }
  }

  async function copyTrackingReference(reference: string) {
    try {
      await navigator.clipboard.writeText(reference);
      setCopiedReference(true);
      window.setTimeout(() => setCopiedReference(false), 1800);
    } catch {
      setCopiedReference(false);
    }
  }

  return (
    <main className="community-events-page">
      <section className="community-events-hero">
        <div className="community-events-hero-overlay" />

        <div className="community-events-container community-events-hero-content">
          <div className="community-events-eyebrow">
            <CalendarDays size={15} />
            <span>Life in LourierPark</span>
          </div>

          <h1>
            There's always
            <br />
            <span>something happening.</span>
          </h1>

          <p>
            Discover local gatherings, community initiatives and upcoming
            events. Stay connected with the people and activities that make
            LourierPark home.
          </p>

          <div className="community-events-hero-actions">
            <button
              type="button"
              className="community-events-primary-button"
              onClick={openSuggestionForm}
            >
              <CalendarPlus size={17} />
              Suggest an event
            </button>

            <a
              href="#community-calendar"
              className="community-events-text-button"
            >
              Explore calendar
              <ArrowRight size={16} />
            </a>
          </div>

          <div className="community-events-hero-note">
            <Sparkles size={15} />
            <span>Made possible by our community</span>
          </div>
        </div>
      </section>

      <section className="community-events-intro">
        <div className="community-events-container community-events-intro-grid">
          <div>
            <span className="community-events-section-label">
              The community calendar
            </span>
            <h2>Make room for something good.</h2>
          </div>

          <p>
            From neighbourhood meetings and family activities to local
            initiatives, this is where you can find out what's coming up. Have
            something planned? Send it to us for consideration.
          </p>
        </div>
      </section>

      <section
        className="community-events-tracking-section"
        aria-labelledby="community-events-tracking-title"
      >
        <div className="community-events-container community-events-tracking-layout">
          <div className="community-events-tracking-copy">
            <span className="community-events-section-label">
              Submission support
            </span>
            <h2 id="community-events-tracking-title">
              Track your event suggestion.
            </h2>
            <p>
              Enter the reference you received after submitting an event. You
              can use it from any device to check the latest public status
              updates.
            </p>
          </div>
          <div className="community-events-tracking-card">
            <form
              onSubmit={handleTrackSubmission}
              className="community-events-tracking-form"
            >
              <label htmlFor="community-event-tracking-reference">
                Tracking reference
              </label>
              <input
                id="community-event-tracking-reference"
                value={trackingReference}
                onChange={(event) =>
                  setTrackingReference(event.target.value.toUpperCase())
                }
                placeholder="LP-EVT-XXXXXXXX-..."
                autoComplete="off"
                required
              />
              <button
                type="submit"
                className="community-events-primary-button"
                disabled={trackingLoading || !trackingReference.trim()}
              >
                {trackingLoading ? "Checking..." : "Track submission"}
              </button>
            </form>
            {savedReferences.length > 0 && (
              <div className="community-events-saved-references">
                <span>Saved on this device</span>
                {savedReferences.map((reference) => (
                  <button
                    type="button"
                    key={reference}
                    onClick={() => {
                      setTrackingReference(reference);
                      setTrackingResult(null);
                      setTrackingError("");
                    }}
                  >
                    {reference}
                  </button>
                ))}
              </div>
            )}
            {trackingError && (
              <p className="community-events-form-error" role="alert">
                {trackingError}
              </p>
            )}
            {trackingResult && (
              <div
                className="community-events-tracking-result"
                aria-live="polite"
              >
                <div className="community-events-tracking-result-heading">
                  <strong>{trackingResult.eventTitle}</strong>
                  <span
                    className={`community-events-status-pill is-${trackingResult.status.toLowerCase()}`}
                  >
                    {trackingResult.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p>
                  Submitted{" "}
                  {new Date(trackingResult.createdAt).toLocaleString("en-ZA", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Africa/Johannesburg",
                  })}
                </p>
                <ol>
                  {trackingResult.statusHistory.map((entry, index) => (
                    <li key={`${entry.createdAt}-${index}`}>
                      <strong>{entry.newStatus.replace(/_/g, " ")}</strong>
                      <span>{entry.publicMessage}</span>
                      <small>
                        {new Date(entry.createdAt).toLocaleString("en-ZA", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "Africa/Johannesburg",
                        })}
                      </small>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="community-events-main" id="community-calendar">
        <div className="community-events-container">
          <div className="community-events-toolbar">
            <div className="community-events-toolbar-heading">
              <span className="community-events-section-label">
                What's happening
              </span>
              <h2>Explore events</h2>
              <p>
                Browse the calendar and discover what's happening around
                LourierPark.
              </p>
            </div>

            <button
              type="button"
              className="community-events-outline-button"
              onClick={openSuggestionForm}
            >
              <CalendarPlus size={17} />
              Add an event suggestion
            </button>
          </div>

          <div className="community-events-filters">
            <label className="community-events-search">
              <Search size={18} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search events, places..."
                aria-label="Search events"
              />
            </label>

            <label className="community-events-category-filter">
              <span>Category</span>
              <select
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                aria-label="Filter events by category"
              >
                <option value="all">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {loadError && (
            <div className="community-events-error">
              <p>{loadError}</p>
              <button type="button" onClick={() => window.location.reload()}>
                Reload page
              </button>
            </div>
          )}

          <div className="community-events-layout">
            <div className="community-events-calendar-panel">
              <div className="community-events-calendar-header">
                <div>
                  <span className="community-events-section-label">
                    Your neighbourhood
                  </span>
                  <h3>{monthFormatter.format(currentMonth)}</h3>
                  <p>
                    {monthEventsCount}{" "}
                    {monthEventsCount === 1 ? "event" : "events"} this month
                  </p>
                </div>

                <div className="community-events-calendar-navigation">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => changeMonth(-1)}
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => changeMonth(1)}
                  >
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>

              <div className="community-events-calendar-grid">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                  (day) => (
                    <div className="community-events-weekday" key={day}>
                      {day}
                    </div>
                  ),
                )}

                {calendarDays.map((day) => {
                  const dateKey = getLocalDateKey(day);
                  const dayEvents = eventsByDate.get(dateKey) ?? [];
                  const isCurrentMonth =
                    day.getMonth() === currentMonth.getMonth();
                  const isSelected = dateKey === selectedDate;
                  const isToday = dateKey === getLocalDateKey(new Date());

                  return (
                    <button
                      type="button"
                      key={dateKey}
                      className={[
                        "community-events-calendar-day",
                        !isCurrentMonth ? "is-outside-month" : "",
                        isSelected ? "is-selected" : "",
                        isToday ? "is-today" : "",
                        dayEvents.length ? "has-events" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => setSelectedDate(dateKey)}
                      aria-label={`${dateKey}, ${dayEvents.length} events`}
                      aria-pressed={isSelected}
                    >
                      <span className="community-events-day-number">
                        {day.getDate()}
                      </span>

                      {dayEvents.length > 0 && (
                        <span className="community-events-day-dots">
                          {dayEvents.slice(0, 3).map((item, index) => (
                            <span
                              key={`${item.id}-${index}`}
                              className="community-events-day-dot"
                            />
                          ))}
                        </span>
                      )}

                      {dayEvents.length > 0 && (
                        <span className="community-events-day-count">
                          {dayEvents.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="community-events-calendar-legend">
                <span>
                  <span className="community-events-legend-dot" />
                  Events scheduled
                </span>
                <span>
                  <span className="community-events-legend-today" />
                  Today
                </span>
              </div>

              <div className="community-events-selected-day">
                <div className="community-events-selected-day-heading">
                  <div>
                    <span className="community-events-section-label">
                      Selected date
                    </span>
                    <h3>
                      {dateFormatter.format(
                        new Date(`${selectedDate}T12:00:00`),
                      )}
                    </h3>
                  </div>
                  <span className="community-events-selected-count">
                    {selectedDateEvents.length}{" "}
                    {selectedDateEvents.length === 1 ? "event" : "events"}
                  </span>
                </div>

                {loading ? (
                  <p className="community-events-muted">
                    Loading community events...
                  </p>
                ) : selectedDateEvents.length > 0 ? (
                  <div className="community-events-selected-list">
                    {selectedDateEvents.map((event) => (
                      <article
                        className="community-events-selected-item"
                        key={event.id}
                      >
                        <div className="community-events-selected-time">
                          <Clock3 size={15} />
                          {formatEventTime(event)}
                        </div>

                        <div className="community-events-selected-info">
                          <Link to={`/community/events/${event.slug}`}>
                            {event.title}
                          </Link>
                          {event.venueName && (
                            <span>
                              <MapPin size={13} />
                              {event.venueName}
                            </span>
                          )}
                        </div>

                        <Link
                          to={`/community/events/${event.slug}`}
                          className="community-events-item-arrow"
                          aria-label={`View ${event.title}`}
                        >
                          <ArrowRight size={17} />
                        </Link>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="community-events-empty-day">
                    <CalendarDays size={24} />
                    <p>No events scheduled for this date.</p>
                    <button type="button" onClick={openSuggestionForm}>
                      Suggest something for this day
                    </button>
                  </div>
                )}
              </div>
            </div>

            <aside className="community-events-upcoming-panel">
              <div className="community-events-upcoming-heading">
                <span className="community-events-section-label">
                  Don't miss out
                </span>
                <h3>Coming up</h3>
                <p>What's next in our neighbourhood.</p>
              </div>

              {loading ? (
                <p className="community-events-muted">
                  Loading upcoming events...
                </p>
              ) : upcomingEvents.length > 0 ? (
                <div className="community-events-upcoming-list">
                  {upcomingEvents.map((event) => {
                    const eventDate = new Date(event.startAt);

                    return (
                      <article
                        className="community-events-upcoming-card"
                        key={event.id}
                      >
                        {event.coverImage ? (
                          <img
                            src={event.coverImage}
                            alt=""
                            className="community-events-upcoming-image"
                          />
                        ) : (
                          <div className="community-events-upcoming-image community-events-image-placeholder">
                            <CalendarDays size={25} />
                          </div>
                        )}

                        <div className="community-events-upcoming-content">
                          <div className="community-events-upcoming-meta">
                            <span>
                              {eventDate.toLocaleDateString("en-ZA", {
                                day: "numeric",
                                month: "short",
                                timeZone: "Africa/Johannesburg",
                              })}
                            </span>
                            {event.category && (
                              <span>{event.category.name}</span>
                            )}
                          </div>

                          <h4>
                            <Link to={`/community/events/${event.slug}`}>
                              {event.title}
                            </Link>
                          </h4>

                          {event.venueName && (
                            <p>
                              <MapPin size={13} />
                              {event.venueName}
                            </p>
                          )}

                          <Link
                            to={`/community/events/${event.slug}`}
                            className="community-events-read-more"
                          >
                            Event details
                            <ArrowRight size={14} />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="community-events-upcoming-empty">
                  <CalendarDays size={28} />
                  <p>No upcoming events have been published yet.</p>
                  <span>Check back soon for community updates.</span>
                </div>
              )}

              <div className="community-events-organise-card">
                <div className="community-events-organise-icon">
                  <Users size={21} />
                </div>
                <h4>Bringing people together?</h4>
                <p>
                  Organising a gathering, activity or community initiative? We'd
                  love to hear about it.
                </p>
                <button type="button" onClick={openSuggestionForm}>
                  Submit an event
                  <ArrowRight size={15} />
                </button>
              </div>
            </aside>
          </div>

          {!loading && !loadError && filteredEvents.length === 0 && (
            <div className="community-events-no-results">
              <Search size={26} />
              <h3>No matching events found</h3>
              <p>Try another search term or select a different category.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("all");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="community-events-bottom-cta">
        <div className="community-events-container community-events-bottom-cta-inner">
          <div>
            <span className="community-events-section-label">
              Be part of the story
            </span>
            <h2>Our neighbourhood is better together.</h2>
            <p>
              Every gathering starts with someone willing to bring people
              together. Share your event idea with us.
            </p>
          </div>

          <button
            type="button"
            className="community-events-primary-button"
            onClick={openSuggestionForm}
          >
            <Send size={16} />
            Share an event
          </button>
        </div>
      </section>

      {showSuggestionForm && (
        <div
          className="community-events-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeSuggestionForm();
            }
          }}
        >
          <section
            className="community-events-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="community-events-modal-title"
          >
            <div className="community-events-modal-header">
              <div>
                <span className="community-events-section-label">
                  Community submissions
                </span>
                <h2 id="community-events-modal-title">Suggest an event</h2>
                <p>
                  Tell us about an upcoming event. Our administrators will
                  review your suggestion before anything is published.
                </p>
              </div>

              <button
                type="button"
                className="community-events-modal-close"
                onClick={closeSuggestionForm}
                disabled={submitting}
                aria-label="Close event suggestion form"
              >
                <X size={20} />
              </button>
            </div>

            {submitSuccess ? (
              <div className="community-events-form-success">
                <CheckCircle2 size={42} />
                <h3>Suggestion received!</h3>
                <p>{submitSuccess}</p>
                <p>
                  Save this tracking reference. It is your way to check progress
                  later, including from another device.
                </p>
                <div className="community-events-reference-box">
                  <strong>{submittedReference}</strong>
                  <button
                    type="button"
                    className="community-events-outline-button"
                    onClick={() => copyTrackingReference(submittedReference)}
                  >
                    {copiedReference ? "Copied" : "Copy reference"}
                  </button>
                </div>
                <p>
                  We also saved it in this browser when possible. Keep your own
                  copy in case you need to track it elsewhere.
                </p>
                <button
                  type="button"
                  className="community-events-primary-button"
                  onClick={() => {
                    setShowSuggestionForm(false);
                    setSubmitSuccess("");
                  }}
                >
                  Done
                </button>
              </div>
            ) : (
              <form
                className="community-events-form"
                onSubmit={handleSuggestionSubmit}
              >
                <div className="community-events-form-section">
                  <h3>Event information</h3>

                  <label>
                    Event title *
                    <input
                      type="text"
                      required
                      maxLength={180}
                      value={form.eventTitle}
                      onChange={(event) =>
                        updateForm("eventTitle", event.target.value)
                      }
                      placeholder="e.g. LourierPark Community Clean-up"
                    />
                  </label>

                  <label>
                    Description *
                    <textarea
                      required
                      rows={4}
                      value={form.description}
                      onChange={(event) =>
                        updateForm("description", event.target.value)
                      }
                      placeholder="Tell us what the event is about..."
                    />
                  </label>

                  <div className="community-events-poster-upload">
                    <label>
                      Event poster (optional)
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePosterSelection}
                        disabled={submitting}
                      />
                    </label>
                    <p>
                      Add a poster to help residents recognise your event. JPEG,
                      PNG or WebP. Images are resized and compressed in your
                      browser before upload (maximum 4 MB after compression).
                    </p>

                    {posterPreviewUrl && (
                      <div className="community-events-poster-preview">
                        <img
                          src={posterPreviewUrl}
                          alt="Preview of the selected event poster"
                          style={{
                            display: "block",
                            width: "100%",
                            maxWidth: "320px",
                            maxHeight: "240px",
                            objectFit: "contain",
                            borderRadius: "12px",
                          }}
                        />
                        <div>
                          <span>{selectedPoster?.name}</span>
                          <span>
                            {selectedPoster
                              ? `${(selectedPoster.size / 1024 / 1024).toFixed(2)} MB`
                              : ""}
                          </span>
                          <button
                            type="button"
                            className="community-events-cancel-button"
                            onClick={() => setSelectedPoster(null)}
                            disabled={submitting}
                          >
                            Remove poster
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="community-events-form-row">
                    <label>
                      Start date and time *
                      <input
                        type="datetime-local"
                        required
                        value={form.suggestedStartAt}
                        onChange={(event) =>
                          updateForm("suggestedStartAt", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      End date and time
                      <input
                        type="datetime-local"
                        value={form.suggestedEndAt}
                        min={form.suggestedStartAt || undefined}
                        onChange={(event) =>
                          updateForm("suggestedEndAt", event.target.value)
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="community-events-form-section">
                  <h3>Location</h3>

                  <label>
                    Venue name
                    <input
                      type="text"
                      maxLength={180}
                      value={form.venueName}
                      onChange={(event) =>
                        updateForm("venueName", event.target.value)
                      }
                      placeholder="Where will the event take place?"
                    />
                  </label>

                  <label>
                    Address or location details
                    <input
                      type="text"
                      maxLength={300}
                      value={form.address}
                      onChange={(event) =>
                        updateForm("address", event.target.value)
                      }
                      placeholder="Street, park or meeting point"
                    />
                  </label>
                </div>

                <div className="community-events-form-section">
                  <h3>Your details</h3>

                  <label>
                    I am submitting as *
                    <select
                      value={form.submitterType}
                      onChange={(event) =>
                        updateForm(
                          "submitterType",
                          event.target.value as SubmitterType,
                        )
                      }
                    >
                      <option value="RESIDENT">A resident</option>
                      <option value="ORGANISATION">An organisation</option>
                    </select>
                  </label>

                  {form.submitterType === "ORGANISATION" && (
                    <label>
                      Organisation name *
                      <input
                        type="text"
                        required
                        maxLength={180}
                        value={form.organisationName}
                        onChange={(event) =>
                          updateForm("organisationName", event.target.value)
                        }
                        placeholder="Your organisation's name"
                      />
                    </label>
                  )}

                  <label>
                    Your name *
                    <input
                      type="text"
                      required
                      maxLength={180}
                      value={form.submitterName}
                      onChange={(event) =>
                        updateForm("submitterName", event.target.value)
                      }
                      placeholder="Full name"
                    />
                  </label>

                  <div className="community-events-form-row">
                    <label>
                      Email address *
                      <input
                        type="email"
                        required
                        maxLength={254}
                        value={form.submitterEmail}
                        onChange={(event) =>
                          updateForm("submitterEmail", event.target.value)
                        }
                        placeholder="you@example.com"
                      />
                    </label>

                    <label>
                      Contact number
                      <input
                        type="tel"
                        maxLength={40}
                        value={form.submitterPhone}
                        onChange={(event) =>
                          updateForm("submitterPhone", event.target.value)
                        }
                        placeholder="Optional"
                      />
                    </label>
                  </div>
                </div>

                {submitError && (
                  <div className="community-events-form-error">
                    {submitError}
                  </div>
                )}

                <div className="community-events-form-footer">
                  <p>
                    Submitting an event does not automatically publish it. All
                    suggestions are subject to administrator review.
                  </p>

                  <div>
                    <button
                      type="button"
                      className="community-events-cancel-button"
                      onClick={closeSuggestionForm}
                      disabled={submitting}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="community-events-primary-button"
                      disabled={submitting}
                    >
                      {submitting ? (
                        uploadingPoster ? (
                          "Uploading poster..."
                        ) : (
                          "Submitting..."
                        )
                      ) : (
                        <>
                          <Send size={15} />
                          Submit suggestion
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
