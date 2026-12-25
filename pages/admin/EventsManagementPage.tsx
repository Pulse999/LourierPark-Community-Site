import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  MapPin,
  Clock3,
  Users,
  CheckCircle2,
  XCircle,
  Eye,
  AlertCircle,
  FileText,
  Send,
} from "lucide-react";
import "./EventsManagementPage.css";
import { apiRequest } from "../../src/api/client";

type EventStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "CANCELLED"
  | "COMPLETED"
  | "ARCHIVED";

type SubmissionStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "WITHDRAWN";

interface EventCategory {
  id: string;
  name: string;
}

interface CommunityEvent {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage?: string | null;
  startAt: string;
  endAt?: string | null;
  allDay: boolean;
  venueName?: string | null;
  address?: string | null;
  status: EventStatus;
  publishedAt?: string | null;
  category?: EventCategory | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    id: string;
    name: string;
  } | null;
}

interface EventSubmission {
  id: string;
  eventTitle: string;
  description: string;
  coverImage?: string | null;
  suggestedStartAt: string;
  suggestedEndAt?: string | null;
  timezone: string;
  venueName?: string | null;
  address?: string | null;
  submitterType: "RESIDENT" | "ORGANISATION";
  submitterName: string;
  submitterEmail: string;
  submitterPhone?: string | null;
  organisationName?: string | null;
  status: SubmissionStatus;
  reviewNotes?: string | null;
  createdAt: string;
  reviewer?: {
    id: string;
    name: string;
  } | null;
  publishedEvent?: {
    id: string;
    title: string;
    slug: string;
    status: string;
  } | null;
}

interface ApiResponse<T> {
  status: string;
  message?: string;
  results?: number;
  data: T;
}

interface EventForm {
  title: string;
  description: string;
  coverImage: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  venueName: string;
  address: string;
  status: "DRAFT" | "PUBLISHED";
}

const emptyForm: EventForm = {
  title: "",
  description: "",
  coverImage: "",
  startAt: "",
  endAt: "",
  allDay: false,
  venueName: "",
  address: "",
  status: "DRAFT",
};

const eventStatuses: EventStatus[] = [
  "DRAFT",
  "PUBLISHED",
  "CANCELLED",
  "COMPLETED",
  "ARCHIVED",
];

const submissionStatuses: SubmissionStatus[] = [
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
];

const statusLabels: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
  ARCHIVED: "Archived",
  PENDING: "Pending",
  UNDER_REVIEW: "Under review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

const formatDate = (value?: string | null) => {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return new Intl.DateTimeFormat("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return new Intl.DateTimeFormat("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const toLocalDateTime = (value?: string | null) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return local.toISOString().slice(0, 16);
};

const getStatusClass = (status: string) => {
  switch (status) {
    case "PUBLISHED":
    case "APPROVED":
      return "events-status events-status--success";

    case "PENDING":
    case "UNDER_REVIEW":
      return "events-status events-status--warning";

    case "REJECTED":
    case "CANCELLED":
      return "events-status events-status--danger";

    case "COMPLETED":
      return "events-status events-status--info";

    default:
      return "events-status events-status--neutral";
  }
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
};

export default function EventsManagementPage() {
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [submissions, setSubmissions] = useState<EventSubmission[]>([]);

  const [activeTab, setActiveTab] = useState<"events" | "submissions">(
    "events"
  );

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [submissionFilter, setSubmissionFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CommunityEvent | null>(
    null
  );
  const [form, setForm] = useState<EventForm>(emptyForm);

  const [selectedSubmission, setSelectedSubmission] =
    useState<EventSubmission | null>(null);

  const [reviewNotes, setReviewNotes] = useState("");
  const [publicMessage, setPublicMessage] = useState("");

  const [reviewing, setReviewing] = useState(false);

  const loadEvents = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (eventFilter !== "ALL") {
        params.set("status", eventFilter);
      }

      const query = params.toString();

      const response = await apiRequest<ApiResponse<CommunityEvent[]>>(
        `/admin/events${query ? `?${query}` : ""}`
      );

      setEvents(response.data ?? []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, eventFilter]);

  const loadSubmissions = useCallback(async () => {
    try {
      setSubmissionsLoading(true);

      const params = new URLSearchParams();

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (submissionFilter !== "ALL") {
        params.set("status", submissionFilter);
      }

      const query = params.toString();

      const response = await apiRequest<
        ApiResponse<EventSubmission[]>
      >(
        `/admin/events/submissions${query ? `?${query}` : ""}`
      );

      setSubmissions(response.data ?? []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmissionsLoading(false);
    }
  }, [search, submissionFilter]);

  const refreshData = useCallback(async () => {
    if (activeTab === "events") {
      await loadEvents();
    } else {
      await loadSubmissions();
    }
  }, [activeTab, loadEvents, loadSubmissions]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (activeTab === "events") {
        void loadEvents();
      } else {
        void loadSubmissions();
      }
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [
    activeTab,
    search,
    eventFilter,
    submissionFilter,
    loadEvents,
    loadSubmissions,
  ]);

  const pendingCount = useMemo(
    () =>
      submissions.filter(
        (submission) => submission.status === "PENDING"
      ).length,
    [submissions]
  );

  const publishedCount = useMemo(
    () =>
      events.filter((event) => event.status === "PUBLISHED").length,
    [events]
  );

  const draftCount = useMemo(
    () =>
      events.filter((event) => event.status === "DRAFT").length,
    [events]
  );

  const openCreateModal = () => {
    setEditingEvent(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowEventModal(true);
  };

  const openEditModal = (event: CommunityEvent) => {
    setEditingEvent(event);

    setForm({
      title: event.title,
      description: event.description,
      coverImage: event.coverImage ?? "",
      startAt: toLocalDateTime(event.startAt),
      endAt: toLocalDateTime(event.endAt),
      allDay: event.allDay,
      venueName: event.venueName ?? "",
      address: event.address ?? "",
      status:
        event.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
    });

    setError("");
    setSuccess("");
    setShowEventModal(true);
  };

  const closeEventModal = () => {
    if (saving) return;

    setShowEventModal(false);
    setEditingEvent(null);
    setForm(emptyForm);
  };

  const handleSaveEvent = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!form.title.trim() || !form.description.trim()) {
      setError("Please provide an event title and description.");
      return;
    }

    if (!form.startAt) {
      setError("Please select an event start date and time.");
      return;
    }

    if (
      form.endAt &&
      new Date(form.endAt).getTime() <
        new Date(form.startAt).getTime()
    ) {
      setError("The event end date cannot be before the start date.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        coverImage: form.coverImage.trim() || null,
        startAt: new Date(form.startAt).toISOString(),
        endAt: form.endAt
          ? new Date(form.endAt).toISOString()
          : null,
        allDay: form.allDay,
        venueName: form.venueName.trim() || null,
        address: form.address.trim() || null,
        status: form.status,
      };

      if (editingEvent) {
        await apiRequest<ApiResponse<CommunityEvent>>(
          `/admin/events/${editingEvent.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

        setSuccess("Event updated successfully.");
      } else {
        await apiRequest<ApiResponse<CommunityEvent>>(
          "/admin/events",
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        );

        setSuccess(
          form.status === "PUBLISHED"
            ? "Event published successfully."
            : "Event draft saved successfully."
        );
      }

      setShowEventModal(false);
      setEditingEvent(null);
      setForm(emptyForm);

      await loadEvents();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (
    event: CommunityEvent,
    status: EventStatus
  ) => {
    const confirmed = window.confirm(
      `Change "${event.title}" to ${statusLabels[status]}?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await apiRequest<ApiResponse<CommunityEvent>>(
        `/admin/events/${event.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );

      setSuccess(`Event status changed to ${statusLabels[status]}.`);
      await loadEvents();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteEvent = async (event: CommunityEvent) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${event.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await apiRequest<ApiResponse<null>>(
        `/admin/events/${event.id}`,
        {
          method: "DELETE",
        }
      );

      setSuccess("Event deleted successfully.");
      await loadEvents();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const openSubmissionReview = (submission: EventSubmission) => {
    setSelectedSubmission(submission);
    setReviewNotes(submission.reviewNotes ?? "");
    setPublicMessage("");
    setError("");
  };

  const closeSubmissionReview = () => {
    if (reviewing) return;

    setSelectedSubmission(null);
    setReviewNotes("");
    setPublicMessage("");
  };

  const handleReviewSubmission = async (
    status: "UNDER_REVIEW" | "APPROVED" | "REJECTED"
  ) => {
    if (!selectedSubmission) return;

    const actionLabel =
      status === "APPROVED"
        ? "approve and publish this event"
        : status === "REJECTED"
          ? "reject this suggestion"
          : "mark this suggestion as under review";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabel}?`
    );

    if (!confirmed) return;

    try {
      setReviewing(true);
      setError("");

      await apiRequest<ApiResponse<EventSubmission>>(
        `/admin/events/submissions/${selectedSubmission.id}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            reviewNotes: reviewNotes.trim(),
            publicMessage: publicMessage.trim(),
          }),
        }
      );

      setSuccess(
        status === "APPROVED"
          ? "Suggestion approved and event published."
          : status === "REJECTED"
            ? "Event suggestion rejected."
            : "Suggestion marked as under review."
      );

      setSelectedSubmission(null);
      setReviewNotes("");
      setPublicMessage("");

      await loadSubmissions();

      if (status === "APPROVED") {
        await loadEvents();
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="events-management-page">
      <div className="events-page-header">
        <div>
          <div className="events-breadcrumb">
            Administration <span>/</span> Events
          </div>

          <h1>Events Management</h1>

          <p>
            Manage community events, publish updates and review
            event suggestions submitted by residents.
          </p>
        </div>

        <div className="events-header-actions">
          <button
            type="button"
            className="events-button events-button--secondary"
            onClick={() => void refreshData()}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {activeTab === "events" && (
            <button
              type="button"
              className="events-button events-button--primary"
              onClick={openCreateModal}
            >
              <Plus size={17} />
              Create event
            </button>
          )}
        </div>
      </div>

      {error && !showEventModal && !selectedSubmission && (
        <div className="events-alert events-alert--error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="events-alert events-alert--success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Dismiss success"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <section className="events-stat-grid">
        <div className="events-stat-card">
          <div className="events-stat-icon events-stat-icon--blue">
            <CalendarDays size={21} />
          </div>
          <div>
            <span>Total events</span>
            <strong>{events.length}</strong>
          </div>
        </div>

        <div className="events-stat-card">
          <div className="events-stat-icon events-stat-icon--green">
            <Eye size={21} />
          </div>
          <div>
            <span>Published</span>
            <strong>{publishedCount}</strong>
          </div>
        </div>

        <div className="events-stat-card">
          <div className="events-stat-icon events-stat-icon--amber">
            <FileText size={21} />
          </div>
          <div>
            <span>Drafts</span>
            <strong>{draftCount}</strong>
          </div>
        </div>

        <div className="events-stat-card">
          <div className="events-stat-icon events-stat-icon--purple">
            <Users size={21} />
          </div>
          <div>
            <span>Pending suggestions</span>
            <strong>{pendingCount}</strong>
          </div>
        </div>
      </section>

      <section className="events-content-card">
        <div className="events-tabs">
          <button
            type="button"
            className={
              activeTab === "events"
                ? "events-tab events-tab--active"
                : "events-tab"
            }
            onClick={() => {
              setActiveTab("events");
              setError("");
            }}
          >
            <CalendarDays size={17} />
            Events
            <span>{events.length}</span>
          </button>

          <button
            type="button"
            className={
              activeTab === "submissions"
                ? "events-tab events-tab--active"
                : "events-tab"
            }
            onClick={() => {
              setActiveTab("submissions");
              setError("");
            }}
          >
            <Users size={17} />
            Suggestions
            <span>{pendingCount}</span>
          </button>
        </div>

        <div className="events-toolbar">
          <div className="events-search">
            <Search size={17} />
            <input
              type="search"
              placeholder={
                activeTab === "events"
                  ? "Search events..."
                  : "Search suggestions or submitters..."
              }
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={
              activeTab === "events"
                ? eventFilter
                : submissionFilter
            }
            onChange={(event) => {
              if (activeTab === "events") {
                setEventFilter(event.target.value);
              } else {
                setSubmissionFilter(event.target.value);
              }
            }}
            aria-label="Filter by status"
          >
            <option value="ALL">All statuses</option>

            {(activeTab === "events"
              ? eventStatuses
              : submissionStatuses
            ).map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </div>

        {activeTab === "events" ? (
          <div className="events-table-wrapper">
            {loading ? (
              <div className="events-loading">
                <RefreshCw className="events-spin" size={22} />
                <span>Loading events...</span>
              </div>
            ) : events.length === 0 ? (
              <div className="events-empty">
                <CalendarDays size={36} />
                <h3>No events found</h3>
                <p>
                  There are no events matching your current search
                  or filter.
                </p>
                <button
                  type="button"
                  className="events-button events-button--primary"
                  onClick={openCreateModal}
                >
                  <Plus size={16} />
                  Create your first event
                </button>
              </div>
            ) : (
              <table className="events-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Date and time</th>
                    <th>Location</th>
                    <th>Status</th>
                    <th>Created by</th>
                    <th className="events-actions-heading">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {events.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <div className="events-table-event">
                          {event.coverImage ? (
                            <img
                              src={event.coverImage}
                              alt=""
                              className="events-table-image"
                            />
                          ) : (
                            <div className="events-table-image events-table-image--placeholder">
                              <CalendarDays size={19} />
                            </div>
                          )}

                          <div>
                            <strong>{event.title}</strong>
                            <span>
                              {event.category?.name ?? "Community event"}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="events-table-detail">
                          <strong>{formatDate(event.startAt)}</strong>
                          <span>
                            {event.allDay
                              ? "All day"
                              : new Date(event.startAt).toLocaleTimeString(
                                  "en-ZA",
                                  {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  }
                                )}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="events-location">
                          <MapPin size={15} />
                          <span>
                            {event.venueName ||
                              event.address ||
                              "Not specified"}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span className={getStatusClass(event.status)}>
                          {statusLabels[event.status]}
                        </span>
                      </td>

                      <td>
                        {event.createdBy?.name ?? "Administrator"}
                      </td>

                      <td>
                        <div className="events-row-actions">
                          <button
                            type="button"
                            title="Edit event"
                            aria-label={`Edit ${event.title}`}
                            onClick={() => openEditModal(event)}
                          >
                            <Pencil size={16} />
                          </button>

                          {event.status !== "PUBLISHED" && (
                            <button
                              type="button"
                              title="Publish event"
                              aria-label={`Publish ${event.title}`}
                              onClick={() =>
                                void handleStatusChange(
                                  event,
                                  "PUBLISHED"
                                )
                              }
                            >
                              <Send size={16} />
                            </button>
                          )}

                          {event.status === "PUBLISHED" && (
                            <button
                              type="button"
                              title="Mark as completed"
                              aria-label={`Complete ${event.title}`}
                              onClick={() =>
                                void handleStatusChange(
                                  event,
                                  "COMPLETED"
                                )
                              }
                            >
                              <CheckCircle2 size={16} />
                            </button>
                          )}

                          <button
                            type="button"
                            title="Delete event"
                            aria-label={`Delete ${event.title}`}
                            className="events-action-danger"
                            onClick={() => void handleDeleteEvent(event)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="events-submissions-list">
            {submissionsLoading ? (
              <div className="events-loading">
                <RefreshCw className="events-spin" size={22} />
                <span>Loading suggestions...</span>
              </div>
            ) : submissions.length === 0 ? (
              <div className="events-empty">
                <Users size={36} />
                <h3>No event suggestions found</h3>
                <p>
                  Community event suggestions will appear here
                  when residents submit them.
                </p>
              </div>
            ) : (
              submissions.map((submission) => (
                <article
                  className="events-submission-card"
                  key={submission.id}
                >
                  <div className="events-submission-main">
                    <div className="events-submission-heading">
                      <div>
                        <h3>{submission.eventTitle}</h3>
                        <span className={getStatusClass(submission.status)}>
                          {statusLabels[submission.status]}
                        </span>
                      </div>

                      <span className="events-submission-date">
                        Submitted {formatDate(submission.createdAt)}
                      </span>
                    </div>

                    <p className="events-submission-description">
                      {submission.description}
                    </p>

                    <div className="events-submission-meta">
                      <span>
                        <CalendarDays size={15} />
                        {formatDateTime(submission.suggestedStartAt)}
                      </span>

                      <span>
                        <MapPin size={15} />
                        {submission.venueName ||
                          submission.address ||
                          "Location not specified"}
                      </span>
                    </div>

                    <div className="events-submitter">
                      <strong>{submission.submitterName}</strong>
                      <span>{submission.submitterEmail}</span>

                      {submission.submitterPhone && (
                        <span>{submission.submitterPhone}</span>
                      )}

                      {submission.organisationName && (
                        <span>{submission.organisationName}</span>
                      )}
                    </div>
                  </div>

                  <div className="events-submission-actions">
                    <button
                      type="button"
                      className="events-button events-button--secondary"
                      onClick={() => openSubmissionReview(submission)}
                    >
                      <Eye size={16} />
                      Review
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </section>

      {showEventModal && (
        <div
          className="events-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeEventModal();
            }
          }}
        >
          <section
            className="events-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="events-modal-title"
          >
            <div className="events-modal-header">
              <div>
                <span>EVENT MANAGEMENT</span>
                <h2 id="events-modal-title">
                  {editingEvent ? "Edit event" : "Create event"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeEventModal}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEvent}>
              {error && (
                <div className="events-alert events-alert--error">
                  <AlertCircle size={17} />
                  <span>{error}</span>
                </div>
              )}

              <div className="events-form-section">
                <h3>Event information</h3>

                <label>
                  Event title <span>*</span>
                  <input
                    type="text"
                    maxLength={180}
                    required
                    value={form.title}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        title: event.target.value,
                      })
                    }
                    placeholder="e.g. LourierPark Community Meeting"
                  />
                </label>

                <label>
                  Description <span>*</span>
                  <textarea
                    required
                    rows={5}
                    value={form.description}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        description: event.target.value,
                      })
                    }
                    placeholder="Describe the event and what residents should know..."
                  />
                </label>

                <label>
                  Event poster image URL
                  <input
                    type="url"
                    value={form.coverImage}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        coverImage: event.target.value,
                      })
                    }
                    placeholder="https://..."
                  />
                  <small>
                    Use the URL of an image already uploaded to
                    your approved media storage.
                  </small>
                </label>
              </div>

              <div className="events-form-section">
                <h3>Date and time</h3>

                <label>
                  Start date and time <span>*</span>
                  <input
                    type="datetime-local"
                    required
                    value={form.startAt}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        startAt: event.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  End date and time
                  <input
                    type="datetime-local"
                    value={form.endAt}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        endAt: event.target.value,
                      })
                    }
                  />
                </label>

                <label className="events-checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.allDay}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        allDay: event.target.checked,
                      })
                    }
                  />
                  This is an all-day event
                </label>
              </div>

              <div className="events-form-section">
                <h3>Location</h3>

                <label>
                  Venue name
                  <input
                    type="text"
                    value={form.venueName}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        venueName: event.target.value,
                      })
                    }
                    placeholder="e.g. LourierPark Community Hall"
                  />
                </label>

                <label>
                  Address
                  <input
                    type="text"
                    value={form.address}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        address: event.target.value,
                      })
                    }
                    placeholder="Enter the event address"
                  />
                </label>
              </div>

              <div className="events-form-section">
                <h3>Publication</h3>

                <label>
                  Event status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value as
                          | "DRAFT"
                          | "PUBLISHED",
                      })
                    }
                  >
                    <option value="DRAFT">Save as draft</option>
                    <option value="PUBLISHED">Publish event</option>
                  </select>
                </label>
              </div>

              <div className="events-modal-footer">
                <button
                  type="button"
                  className="events-button events-button--secondary"
                  onClick={closeEventModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="events-button events-button--primary"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <RefreshCw size={16} className="events-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      {editingEvent ? "Save changes" : "Create event"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedSubmission && (
        <div
          className="events-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeSubmissionReview();
            }
          }}
        >
          <section
            className="events-modal events-review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="events-review-title"
          >
            <div className="events-modal-header">
              <div>
                <span>COMMUNITY SUBMISSION</span>
                <h2 id="events-review-title">Review suggestion</h2>
              </div>

              <button
                type="button"
                onClick={closeSubmissionReview}
                aria-label="Close review"
              >
                <X size={20} />
              </button>
            </div>

            <div className="events-review-content">
              <div className="events-review-title">
                <h3>{selectedSubmission.eventTitle}</h3>
                <span className={getStatusClass(selectedSubmission.status)}>
                  {statusLabels[selectedSubmission.status]}
                </span>
              </div>

              {selectedSubmission.coverImage && (
                <img
                  className="events-review-image"
                  src={selectedSubmission.coverImage}
                  alt="Submitted event poster"
                />
              )}

              <p>{selectedSubmission.description}</p>

              <div className="events-review-details">
                <div>
                  <CalendarDays size={17} />
                  <span>
                    <strong>Start</strong>
                    {formatDateTime(selectedSubmission.suggestedStartAt)}
                  </span>
                </div>

                {selectedSubmission.suggestedEndAt && (
                  <div>
                    <Clock3 size={17} />
                    <span>
                      <strong>End</strong>
                      {formatDateTime(selectedSubmission.suggestedEndAt)}
                    </span>
                  </div>
                )}

                <div>
                  <MapPin size={17} />
                  <span>
                    <strong>Venue</strong>
                    {selectedSubmission.venueName ||
                      selectedSubmission.address ||
                      "Not specified"}
                  </span>
                </div>

                <div>
                  <Users size={17} />
                  <span>
                    <strong>Submitted by</strong>
                    {selectedSubmission.submitterName}
                    {selectedSubmission.organisationName
                      ? ` · ${selectedSubmission.organisationName}`
                      : ""}
                  </span>
                </div>
              </div>

              <div className="events-review-contact">
                <strong>Submitter contact information</strong>
                <span>{selectedSubmission.submitterEmail}</span>

                {selectedSubmission.submitterPhone && (
                  <span>{selectedSubmission.submitterPhone}</span>
                )}
              </div>

              {selectedSubmission.publishedEvent && (
                <div className="events-alert events-alert--success">
                  <CheckCircle2 size={17} />
                  <span>
                    Published event:{" "}
                    {selectedSubmission.publishedEvent.title}
                  </span>
                </div>
              )}

              {selectedSubmission.status !== "APPROVED" &&
                selectedSubmission.status !== "REJECTED" &&
                selectedSubmission.status !== "WITHDRAWN" && (
                  <>
                    <label>
                      Internal review notes
                      <textarea
                        rows={3}
                        maxLength={2000}
                        value={reviewNotes}
                        onChange={(event) =>
                          setReviewNotes(event.target.value)
                        }
                        placeholder="Notes for administrators..."
                      />
                    </label>

                    <label>
                      Public status update
                      <textarea
                        rows={3}
                        maxLength={2000}
                        value={publicMessage}
                        onChange={(event) =>
                          setPublicMessage(event.target.value)
                        }
                        placeholder="Optional message visible to the submitter when they track their suggestion..."
                      />
                    </label>

                    <div className="events-review-actions">
                      <button
                        type="button"
                        className="events-button events-button--secondary"
                        disabled={reviewing}
                        onClick={() =>
                          void handleReviewSubmission("UNDER_REVIEW")
                        }
                      >
                        <Eye size={16} />
                        Mark under review
                      </button>

                      <button
                        type="button"
                        className="events-button events-button--danger"
                        disabled={reviewing}
                        onClick={() =>
                          void handleReviewSubmission("REJECTED")
                        }
                      >
                        <XCircle size={16} />
                        Reject
                      </button>

                      <button
                        type="button"
                        className="events-button events-button--primary"
                        disabled={reviewing}
                        onClick={() =>
                          void handleReviewSubmission("APPROVED")
                        }
                      >
                        <CheckCircle2 size={16} />
                        Approve and publish
                      </button>
                    </div>
                  </>
                )}

              {error && (
                <div className="events-alert events-alert--error">
                  <AlertCircle size={17} />
                  <span>{error}</span>
                </div>
              )}

              {reviewing && (
                <p className="events-review-saving">
                  <RefreshCw size={15} className="events-spin" />
                  Processing submission...
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
