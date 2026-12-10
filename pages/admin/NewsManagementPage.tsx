import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Archive,
  //   ArrowLeft,
  Eye,
  FileText,
  LoaderCircle,
  Megaphone,
  Newspaper,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";

import { apiRequest } from "../../src/api/client";
import RichTextEditor from "../../src/components/admin/RichTextEditor";

// -----------------------------------------------------
// TYPES
// -----------------------------------------------------

type ContentType =
  | "NEWS"
  | "ANNOUNCEMENT"
  | "MISSING_PERSON"
  | "MISSING_PET"
  | "SAFETY_ALERT";

type ContentStatus = "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED";

type MissingAlertStatus =
  | "ACTIVE"
  | "SIGHTED"
  | "FOUND"
  | "REUNITED"
  | "CLOSED";

interface CommunityPost {
  id: string;
  type: ContentType;
  title: string;
  slug: string;
  excerpt: string | null;
  body: string;
  coverImage: string | null;
  isFeatured: boolean;
  status: ContentStatus;
  alertStatus: MissingAlertStatus | null;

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

  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;

  author?: {
    id: string;
    name: string;
  } | null;
}

interface PostsResponse {
  status: string;
  results: number;
  data: CommunityPost[];
  message?: string;
}

interface PostResponse {
  status: string;
  data: CommunityPost;
  message?: string;
}

interface MessageResponse {
  status: string;
  message?: string;
}

interface PostForm {
  type: ContentType;
  title: string;
  excerpt: string;
  body: string;
  coverImage: string;
  isFeatured: boolean;

  alertStatus: MissingAlertStatus;

  lastSeenAt: string;
  lastSeenLocation: string;

  personAge: string;
  personDescription: string;
  clothingDescription: string;

  petName: string;
  petSpecies: string;
  petBreed: string;
  petColor: string;
  petDescription: string;

  contactName: string;
  contactPhone: string;
  contactEmail: string;
}

const EMPTY_FORM: PostForm = {
  type: "NEWS",
  title: "",
  excerpt: "",
  body: "",
  coverImage: "",
  isFeatured: false,

  alertStatus: "ACTIVE",

  lastSeenAt: "",
  lastSeenLocation: "",

  personAge: "",
  personDescription: "",
  clothingDescription: "",

  petName: "",
  petSpecies: "",
  petBreed: "",
  petColor: "",
  petDescription: "",

  contactName: "",
  contactPhone: "",
  contactEmail: "",
};

// -----------------------------------------------------
// HELPERS
// -----------------------------------------------------

const formatDate = (value: string | null) => {
  if (!value) return "Not published";

  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Johannesburg",
  }).format(new Date(value));
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
};

const statusLabels: Record<ContentStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  UNPUBLISHED: "Unpublished",
  ARCHIVED: "Archived",
};

const contentTypeLabels: Record<ContentType, string> = {
  NEWS: "Community news",
  ANNOUNCEMENT: "Announcement",
  MISSING_PERSON: "Missing person",
  MISSING_PET: "Missing pet",
  SAFETY_ALERT: "Safety alert",
};

const alertStatusLabels: Record<MissingAlertStatus, string> = {
  ACTIVE: "Active",
  SIGHTED: "Sighted",
  FOUND: "Found",
  REUNITED: "Reunited",
  CLOSED: "Closed",
};

const isMissingAlert = (type: ContentType) =>
  type === "MISSING_PERSON" || type === "MISSING_PET";

// -----------------------------------------------------
// COMPONENT
// -----------------------------------------------------

export default function NewsManagementPage() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);

  const [form, setForm] = useState<PostForm>(EMPTY_FORM);

  const [actionPostId, setActionPostId] = useState<string | null>(null);

  // -----------------------------------------------------
  // LOAD POSTS
  // -----------------------------------------------------

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (typeFilter !== "ALL") {
        params.set("type", typeFilter);
      }

      if (statusFilter !== "ALL") {
        params.set("status", statusFilter);
      }

      const query = params.toString();

      const response = await apiRequest<PostsResponse>(
        `/admin/news${query ? `?${query}` : ""}`,
      );

      setPosts(response.data ?? []);
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    void fetchPosts();
  }, [fetchPosts]);

  // -----------------------------------------------------
  // STATISTICS
  // -----------------------------------------------------

  const statistics = useMemo(() => {
    return {
      total: posts.length,
      published: posts.filter((post) => post.status === "PUBLISHED").length,
      drafts: posts.filter((post) => post.status === "DRAFT").length,
      announcements: posts.filter((post) => post.type === "ANNOUNCEMENT")
        .length,
    };
  }, [posts]);

  // -----------------------------------------------------
  // FORM HELPERS
  // -----------------------------------------------------

  const updateField = <K extends keyof PostForm>(
    field: K,
    value: PostForm[K],
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const openCreateEditor = () => {
    setEditingPostId(null);
    setForm(EMPTY_FORM);
    setPageError("");
    setSuccessMessage("");
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (saving) return;

    setEditorOpen(false);
    setEditingPostId(null);
    setForm(EMPTY_FORM);
  };

  // -----------------------------------------------------
  // EDIT POST
  // -----------------------------------------------------

  const openEditEditor = async (id: string) => {
    setPageError("");
    setSuccessMessage("");

    try {
      const response = await apiRequest<PostResponse>(`/admin/news/${id}`);

      const post = response.data;

      setEditingPostId(post.id);

      setForm({
        type: post.type,
        title: post.title,
        excerpt: post.excerpt ?? "",
        body: post.body,
        coverImage: post.coverImage ?? "",
        isFeatured: post.isFeatured,

        alertStatus: post.alertStatus ?? "ACTIVE",

        lastSeenAt: post.lastSeenAt ? post.lastSeenAt.slice(0, 10) : "",
        lastSeenLocation: post.lastSeenLocation ?? "",

        personAge: post.personAge?.toString() ?? "",
        personDescription: post.personDescription ?? "",
        clothingDescription: post.clothingDescription ?? "",

        petName: post.petName ?? "",
        petSpecies: post.petSpecies ?? "",
        petBreed: post.petBreed ?? "",
        petColor: post.petColor ?? "",
        petDescription: post.petDescription ?? "",

        contactName: post.contactName ?? "",
        contactPhone: post.contactPhone ?? "",
        contactEmail: post.contactEmail ?? "",
      });
      setEditorOpen(true);
    } catch (error) {
      setPageError(getErrorMessage(error));
    }
  };

  // -----------------------------------------------------
  // SAVE POST
  // -----------------------------------------------------

  const handleSave = async (requestedStatus: "DRAFT" | "PUBLISHED") => {
    if (!form.title.trim()) {
      setPageError("Please enter an article title.");
      return;
    }

    if (!form.body.trim()) {
      setPageError("Please enter the article content.");
      return;
    }

    if (isMissingAlert(form.type) && !form.lastSeenLocation.trim()) {
      setPageError("Please enter the last-seen location.");
      return;
    }

    if (form.type === "MISSING_PERSON" && !form.personDescription.trim()) {
      setPageError("Please enter a description of the missing person.");
      return;
    }

    if (form.type === "MISSING_PET" && !form.petName.trim()) {
      setPageError("Please enter the missing pet's name.");
      return;
    }

    setSaving(true);
    setPageError("");
    setSuccessMessage("");

    try {
      const isPerson = form.type === "MISSING_PERSON";
      const isPet = form.type === "MISSING_PET";
      const isAlert = isMissingAlert(form.type);

      const payload = {
        type: form.type,
        title: form.title.trim(),
        excerpt: form.excerpt.trim() || null,
        body: form.body,
        coverImage: form.coverImage.trim() || null,
        isFeatured: form.isFeatured,

        // Missing alert information
        alertStatus: isAlert ? form.alertStatus : null,

        lastSeenAt:
          isAlert && form.lastSeenAt
            ? new Date(`${form.lastSeenAt}T12:00:00+02:00`).toISOString()
            : null,

        lastSeenLocation: isAlert ? form.lastSeenLocation.trim() || null : null,

        // Missing person information
        personAge:
          isPerson && form.personAge.trim() ? Number(form.personAge) : null,

        personDescription: isPerson
          ? form.personDescription.trim() || null
          : null,

        clothingDescription: isPerson
          ? form.clothingDescription.trim() || null
          : null,

        // Missing pet information
        petName: isPet ? form.petName.trim() || null : null,
        petSpecies: isPet ? form.petSpecies.trim() || null : null,
        petBreed: isPet ? form.petBreed.trim() || null : null,
        petColor: isPet ? form.petColor.trim() || null : null,
        petDescription: isPet ? form.petDescription.trim() || null : null,

        // Public contact information
        contactName: isAlert ? form.contactName.trim() || null : null,

        contactPhone: isAlert ? form.contactPhone.trim() || null : null,

        contactEmail: isAlert ? form.contactEmail.trim() || null : null,
      };

      if (
        isPerson &&
        form.personAge.trim() &&
        (!Number.isInteger(Number(form.personAge)) ||
          Number(form.personAge) < 0 ||
          Number(form.personAge) > 120)
      ) {
        setPageError("Please enter a valid age.");
        return;
      }

      if (editingPostId) {
        await apiRequest<PostResponse>(`/admin/news/${editingPostId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });

        // Publishing remains a separate permission-controlled action.
        if (requestedStatus === "PUBLISHED") {
          const currentPost = posts.find((post) => post.id === editingPostId);

          if (currentPost?.status !== "PUBLISHED") {
            await apiRequest<PostResponse>(
              `/admin/news/${editingPostId}/status`,
              {
                method: "PATCH",
                body: JSON.stringify({
                  status: "PUBLISHED",
                }),
              },
            );
          }
        }
      } else {
        await apiRequest<PostResponse>("/admin/news", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            status: requestedStatus,
          }),
        });
      }

      setSuccessMessage(
        isPerson
          ? "Missing-person alert saved successfully."
          : isPet
            ? "Missing-pet alert saved successfully."
            : requestedStatus === "PUBLISHED"
              ? "Article published successfully."
              : "Draft saved successfully.",
      );

      setEditorOpen(false);
      setEditingPostId(null);
      setForm(EMPTY_FORM);

      await fetchPosts();
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  // -----------------------------------------------------
  // CHANGE STATUS
  // -----------------------------------------------------

  const changePostStatus = async (
    post: CommunityPost,
    status: ContentStatus,
  ) => {
    const actionLabels: Record<ContentStatus, string> = {
      DRAFT: "save as draft",
      PUBLISHED: "publish",
      UNPUBLISHED: "unpublish",
      ARCHIVED: "archive",
    };

    if (
      !window.confirm(
        `Are you sure you want to ${actionLabels[status]} "${post.title}"?`,
      )
    ) {
      return;
    }

    setActionPostId(post.id);
    setPageError("");
    setSuccessMessage("");

    try {
      const response = await apiRequest<PostResponse>(
        `/admin/news/${post.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );

      setSuccessMessage(
        response.message ?? "Post status updated successfully.",
      );

      await fetchPosts();
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setActionPostId(null);
    }
  };

  // -----------------------------------------------------
  // DELETE POST
  // -----------------------------------------------------

  const deletePost = async (post: CommunityPost) => {
    if (
      !window.confirm(
        `Permanently delete "${post.title}"? This action cannot be undone.`,
      )
    ) {
      return;
    }

    setActionPostId(post.id);
    setPageError("");
    setSuccessMessage("");

    try {
      const response = await apiRequest<MessageResponse>(
        `/admin/news/${post.id}`,
        {
          method: "DELETE",
        },
      );

      setSuccessMessage(response.message ?? "Post deleted successfully.");

      await fetchPosts();
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setActionPostId(null);
    }
  };

  // -----------------------------------------------------
  // RENDER
  // -----------------------------------------------------

  return (
    <div className="news-management-page">
      {/* PAGE HEADER */}

      <header className="admin-page-header">
        <div>
          <p className="admin-page-eyebrow">CONTENT MANAGEMENT</p>

          <h1>News & announcements</h1>

          <p>
            Keep LourierPark informed with community stories, important notices
            and neighbourhood updates.
          </p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={openCreateEditor}
        >
          <Plus size={17} />
          Create content
        </button>
      </header>

      {/* NOTIFICATIONS */}

      {pageError && (
        <div className="news-feedback news-feedback-error">
          <AlertCircle size={18} />
          <span>{pageError}</span>

          <button
            type="button"
            onClick={() => setPageError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="news-feedback news-feedback-success">
          <span>{successMessage}</span>

          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            aria-label="Dismiss message"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <section className="news-statistics-grid">
        <article className="news-stat-card">
          <div className="news-stat-icon">
            <FileText size={20} />
          </div>
          <div>
            <span>Total content</span>
            <strong>{statistics.total}</strong>
          </div>
        </article>

        <article className="news-stat-card">
          <div className="news-stat-icon published">
            <Eye size={20} />
          </div>
          <div>
            <span>Published</span>
            <strong>{statistics.published}</strong>
          </div>
        </article>

        <article className="news-stat-card">
          <div className="news-stat-icon draft">
            <Pencil size={20} />
          </div>
          <div>
            <span>Drafts</span>
            <strong>{statistics.drafts}</strong>
          </div>
        </article>

        <article className="news-stat-card">
          <div className="news-stat-icon announcement">
            <Megaphone size={20} />
          </div>
          <div>
            <span>Announcements</span>
            <strong>{statistics.announcements}</strong>
          </div>
        </article>
      </section>

      {/* CONTENT LIST */}

      <section className="news-management-panel">
        <div className="news-panel-heading">
          <div>
            <span className="admin-section-kicker">PUBLISHING WORKSPACE</span>

            <h2>All content</h2>

            <p>Create, edit and manage your community publications.</p>
          </div>

          <button
            type="button"
            className="news-refresh-button"
            onClick={() => void fetchPosts()}
            disabled={loading}
            aria-label="Refresh content"
          >
            <RefreshCw size={17} className={loading ? "news-spin" : ""} />
          </button>
        </div>

        {/* FILTERS */}

        <div className="news-toolbar">
          <label className="news-search">
            <Search size={17} />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search articles and announcements..."
            />
          </label>

          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            aria-label="Filter by content type"
          >
            <option value="ALL">All content types</option>
            <option value="NEWS">News</option>
            <option value="ANNOUNCEMENT">Announcements</option>
            <option value="MISSING_PERSON">Missing persons</option>
            <option value="MISSING_PET">Missing pets</option>
            <option value="SAFETY_ALERT">Safety alerts</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Drafts</option>
            <option value="PUBLISHED">Published</option>
            <option value="UNPUBLISHED">Unpublished</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>

        {/* POSTS */}

        {loading ? (
          <div className="news-loading-state">
            <LoaderCircle size={25} className="news-spin" />
            <p>Loading community content...</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="news-empty-state">
            <div className="news-empty-icon">
              <Newspaper size={27} />
            </div>

            <h3>No content found</h3>

            <p>
              There are no posts matching your current filters. Create your
              first community publication to get started.
            </p>

            <button
              type="button"
              className="admin-primary-button"
              onClick={openCreateEditor}
            >
              <Plus size={17} />
              Create your first post
            </button>
          </div>
        ) : (
          <div className="news-post-list">
            {posts.map((post) => (
              <article className="news-post-card" key={post.id}>
                <div className="news-post-image">
                  {post.coverImage ? (
                    <img src={post.coverImage} alt="" loading="lazy" />
                  ) : (
                    <div className="news-post-image-placeholder">
                      {post.type === "NEWS" ? (
                        <Newspaper size={25} />
                      ) : post.type === "ANNOUNCEMENT" ? (
                        <Megaphone size={25} />
                      ) : (
                        <AlertCircle size={25} />
                      )}
                    </div>
                  )}
                </div>

                <div className="news-post-main">
                  <div className="news-post-labels">
                    {/* Content type */}
                    <span
                      className={`news-type-badge news-type-${post.type.toLowerCase()}`}
                    >
                      {contentTypeLabels[post.type]}
                    </span>

                    {/* Publication status */}
                    <span
                      className={`news-status-badge news-status-${post.status.toLowerCase()}`}
                    >
                      {statusLabels[post.status]}
                    </span>

                    {/* Missing person / missing pet alert status */}
                    {isMissingAlert(post.type) && post.alertStatus && (
                      <span
                        className={`news-status-badge news-alert-status-${post.alertStatus.toLowerCase()}`}
                      >
                        {alertStatusLabels[post.alertStatus]}
                      </span>
                    )}

                    {/* Featured publication */}
                    {post.isFeatured && (
                      <span className="news-featured-badge">Featured</span>
                    )}
                  </div>

                  <h3>{post.title}</h3>

                  <p className="news-post-excerpt">
                    {post.excerpt || "No summary provided."}
                  </p>

                  <div className="news-post-meta">
                    <span>By {post.author?.name ?? "Administrator"}</span>

                    <span>Updated {formatDate(post.updatedAt)}</span>

                    {post.publishedAt && (
                      <span>Published {formatDate(post.publishedAt)}</span>
                    )}
                  </div>
                </div>

                <div className="news-post-actions">
                  <button
                    type="button"
                    onClick={() => void openEditEditor(post.id)}
                    title="Edit post"
                    aria-label={`Edit ${post.title}`}
                  >
                    <Pencil size={16} />
                  </button>

                  {post.status !== "PUBLISHED" && (
                    <button
                      type="button"
                      onClick={() => void changePostStatus(post, "PUBLISHED")}
                      title="Publish post"
                      aria-label={`Publish ${post.title}`}
                      disabled={actionPostId === post.id}
                    >
                      <Send size={16} />
                    </button>
                  )}

                  {post.status === "PUBLISHED" && (
                    <button
                      type="button"
                      onClick={() => void changePostStatus(post, "UNPUBLISHED")}
                      title="Unpublish post"
                      aria-label={`Unpublish ${post.title}`}
                      disabled={actionPostId === post.id}
                    >
                      <Eye size={16} />
                    </button>
                  )}

                  {post.status !== "ARCHIVED" && (
                    <button
                      type="button"
                      onClick={() => void changePostStatus(post, "ARCHIVED")}
                      title="Archive post"
                      aria-label={`Archive ${post.title}`}
                      disabled={actionPostId === post.id}
                    >
                      <Archive size={16} />
                    </button>
                  )}

                  <button
                    type="button"
                    className="news-delete-action"
                    onClick={() => void deletePost(post)}
                    title="Delete post"
                    aria-label={`Delete ${post.title}`}
                    disabled={actionPostId === post.id}
                  >
                    {actionPostId === post.id ? (
                      <LoaderCircle size={16} className="news-spin" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* CREATE / EDIT MODAL */}

      {editorOpen && (
        <div
          className="news-editor-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeEditor();
            }
          }}
        >
          <section
            className="news-editor-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="news-editor-title"
          >
            <header className="news-editor-header">
              <div>
                <span className="admin-section-kicker">CONTENT EDITOR</span>

                <h2 id="news-editor-title">
                  {editingPostId ? "Edit publication" : "Create publication"}
                </h2>

                <p>Prepare a community update for LourierPark residents.</p>
              </div>

              <button
                type="button"
                onClick={closeEditor}
                disabled={saving}
                aria-label="Close editor"
              >
                <X size={21} />
              </button>
            </header>

            <div className="news-editor-body">
              <div className="news-form-field">
                <label htmlFor="news-type">Content type</label>

                <select
                  id="news-type"
                  value={form.type}
                  onChange={(event) =>
                    updateField("type", event.target.value as ContentType)
                  }
                >
                  <option value="NEWS">Community news</option>
                  <option value="ANNOUNCEMENT">Announcement</option>
                  <option value="MISSING_PERSON">Missing person</option>
                  <option value="MISSING_PET">Missing pet</option>
                  <option value="SAFETY_ALERT">Safety alert</option>
                </select>
              </div>

              {/* MISSING PERSON / PET ALERT DETAILS */}
              {isMissingAlert(form.type) && (
                <section className="news-alert-form-section">
                  <div className="news-alert-form-heading">
                    <span className="admin-section-kicker">
                      ALERT INFORMATION
                    </span>
                    <h3>
                      {form.type === "MISSING_PERSON"
                        ? "Missing person details"
                        : "Missing pet details"}
                    </h3>
                    <p>
                      Provide accurate information to help LourierPark residents
                      identify and report sightings.
                    </p>
                  </div>

                  <div className="news-form-field">
                    <label htmlFor="alert-status">Alert status</label>
                    <select
                      id="alert-status"
                      value={form.alertStatus}
                      onChange={(event) =>
                        updateField(
                          "alertStatus",
                          event.target.value as MissingAlertStatus,
                        )
                      }
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="SIGHTED">Sighted</option>
                      <option value="FOUND">Found</option>
                      <option value="REUNITED">Reunited</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>

                  <div className="news-form-field">
                    <label htmlFor="last-seen-date">Date last seen</label>
                    <input
                      id="last-seen-date"
                      type="date"
                      value={form.lastSeenAt}
                      onChange={(event) =>
                        updateField("lastSeenAt", event.target.value)
                      }
                    />
                  </div>

                  <div className="news-form-field">
                    <label htmlFor="last-seen-location">
                      Last-seen location *
                    </label>
                    <input
                      id="last-seen-location"
                      type="text"
                      maxLength={300}
                      value={form.lastSeenLocation}
                      onChange={(event) =>
                        updateField("lastSeenLocation", event.target.value)
                      }
                      placeholder="Street, landmark or area in LourierPark"
                    />
                  </div>

                  {form.type === "MISSING_PERSON" && (
                    <>
                      <div className="news-form-field">
                        <label htmlFor="person-age">Age</label>
                        <input
                          id="person-age"
                          type="number"
                          min="0"
                          max="120"
                          value={form.personAge}
                          onChange={(event) =>
                            updateField("personAge", event.target.value)
                          }
                          placeholder="Age"
                        />
                      </div>

                      <div className="news-form-field">
                        <label htmlFor="person-description">
                          Physical description *
                        </label>
                        <textarea
                          id="person-description"
                          rows={3}
                          maxLength={2000}
                          value={form.personDescription}
                          onChange={(event) =>
                            updateField("personDescription", event.target.value)
                          }
                          placeholder="Describe the person's appearance..."
                        />
                      </div>

                      <div className="news-form-field">
                        <label htmlFor="clothing-description">
                          Clothing description
                        </label>
                        <textarea
                          id="clothing-description"
                          rows={3}
                          maxLength={1500}
                          value={form.clothingDescription}
                          onChange={(event) =>
                            updateField(
                              "clothingDescription",
                              event.target.value,
                            )
                          }
                          placeholder="What were they last seen wearing?"
                        />
                      </div>
                    </>
                  )}

                  {form.type === "MISSING_PET" && (
                    <>
                      <div className="news-form-field">
                        <label htmlFor="pet-name">Pet name *</label>
                        <input
                          id="pet-name"
                          type="text"
                          maxLength={120}
                          value={form.petName}
                          onChange={(event) =>
                            updateField("petName", event.target.value)
                          }
                          placeholder="Pet's name"
                        />
                      </div>

                      <div className="news-form-field">
                        <label htmlFor="pet-species">Animal type</label>
                        <input
                          id="pet-species"
                          type="text"
                          maxLength={80}
                          value={form.petSpecies}
                          onChange={(event) =>
                            updateField("petSpecies", event.target.value)
                          }
                          placeholder="Dog, cat, bird..."
                        />
                      </div>

                      <div className="news-form-field">
                        <label htmlFor="pet-breed">Breed</label>
                        <input
                          id="pet-breed"
                          type="text"
                          maxLength={120}
                          value={form.petBreed}
                          onChange={(event) =>
                            updateField("petBreed", event.target.value)
                          }
                          placeholder="Breed, if known"
                        />
                      </div>

                      <div className="news-form-field">
                        <label htmlFor="pet-color">Colour / markings</label>
                        <input
                          id="pet-color"
                          type="text"
                          maxLength={120}
                          value={form.petColor}
                          onChange={(event) =>
                            updateField("petColor", event.target.value)
                          }
                          placeholder="Colour and distinguishing markings"
                        />
                      </div>

                      <div className="news-form-field">
                        <label htmlFor="pet-description">
                          Additional details
                        </label>
                        <textarea
                          id="pet-description"
                          rows={3}
                          maxLength={2000}
                          value={form.petDescription}
                          onChange={(event) =>
                            updateField("petDescription", event.target.value)
                          }
                          placeholder="Describe the pet and any identifying details..."
                        />
                      </div>
                    </>
                  )}

                  <div className="news-alert-contact-heading">
                    <h4>Public contact information</h4>
                    <p>
                      How residents can contact the person handling this alert.
                    </p>
                  </div>

                  <div className="news-form-field">
                    <label htmlFor="contact-name">Contact name</label>
                    <input
                      id="contact-name"
                      type="text"
                      maxLength={150}
                      value={form.contactName}
                      onChange={(event) =>
                        updateField("contactName", event.target.value)
                      }
                      placeholder="Contact person's name"
                    />
                  </div>

                  <div className="news-form-field">
                    <label htmlFor="contact-phone">Contact phone</label>
                    <input
                      id="contact-phone"
                      type="tel"
                      maxLength={40}
                      value={form.contactPhone}
                      onChange={(event) =>
                        updateField("contactPhone", event.target.value)
                      }
                      placeholder="Contact telephone number"
                    />
                  </div>

                  <div className="news-form-field">
                    <label htmlFor="contact-email">Contact email</label>
                    <input
                      id="contact-email"
                      type="email"
                      maxLength={254}
                      value={form.contactEmail}
                      onChange={(event) =>
                        updateField("contactEmail", event.target.value)
                      }
                      placeholder="Contact email address"
                    />
                  </div>
                </section>
              )}

              <div className="news-form-field">
                <label htmlFor="news-title">Article title *</label>

                <input
                  id="news-title"
                  type="text"
                  maxLength={180}
                  value={form.title}
                  onChange={(event) => updateField("title", event.target.value)}
                  placeholder="Enter a clear, descriptive title"
                />

                <small>{form.title.length}/180 characters</small>
              </div>

              <div className="news-form-field">
                <label htmlFor="news-excerpt">Short summary</label>

                <textarea
                  id="news-excerpt"
                  rows={3}
                  maxLength={500}
                  value={form.excerpt}
                  onChange={(event) =>
                    updateField("excerpt", event.target.value)
                  }
                  placeholder="Write a short introduction for article previews..."
                />

                <small>{form.excerpt.length}/500 characters</small>
              </div>

              <div className="news-form-field">
                <label htmlFor="news-cover">Cover image URL</label>

                <input
                  id="news-cover"
                  type="url"
                  value={form.coverImage}
                  onChange={(event) =>
                    updateField("coverImage", event.target.value)
                  }
                  placeholder="https://..."
                />

                {form.coverImage && (
                  <div className="news-cover-preview">
                    <img
                      src={form.coverImage}
                      alt="Cover preview"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="news-form-field">
                <label htmlFor="news-body">Article content *</label>

                <div className="news-form-field">
                  <label>Article content *</label>

                  <RichTextEditor
                    value={form.body}
                    onChange={(value) => updateField("body", value)}
                    placeholder="Write your community article here..."
                    editable={!saving}
                    minHeight={320}
                  />

                  <small>
                    Format your article with headings, links, images, lists and
                    quotations. Article content is required before saving or
                    publishing.
                  </small>
                </div>
                <small>
                  Article content is required before saving or publishing.
                </small>
              </div>

              <label className="news-featured-toggle">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(event) =>
                    updateField("isFeatured", event.target.checked)
                  }
                />

                <span>
                  <strong>Feature this publication</strong>
                  <small>
                    Highlight this post in prominent website sections.
                  </small>
                </span>
              </label>

              {pageError && (
                <div className="news-feedback news-feedback-error">
                  <AlertCircle size={17} />
                  <span>{pageError}</span>
                </div>
              )}
            </div>

            <footer className="news-editor-footer">
              <button
                type="button"
                className="news-secondary-button"
                onClick={closeEditor}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="button"
                className="news-secondary-button"
                onClick={() => void handleSave("DRAFT")}
                disabled={saving}
              >
                Save draft
              </button>

              <button
                type="button"
                className="admin-primary-button"
                onClick={() => void handleSave("PUBLISHED")}
                disabled={saving}
              >
                {saving ? (
                  <>
                    <LoaderCircle size={16} className="news-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    {editingPostId ? "Save & publish" : "Publish"}
                  </>
                )}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
