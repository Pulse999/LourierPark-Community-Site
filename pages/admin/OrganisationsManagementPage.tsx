import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  Send,
  Star,
  MapPin,
  FileText,
  Archive,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  X,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Image as ImageIcon,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../../src/api/client";
import "./OrganisationsManagementPage.css";

type OrganisationStatus = "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED";
interface Organisation {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string | null;
  logo: string | null;
  coverImage: string | null;
  address: string | null;
  status: OrganisationStatus;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}
interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
interface OrganisationStats {
  total: number;
  published: number;
  drafts: number;
  unpublished: number;
  archived: number;
}
const emptyStats: OrganisationStats = {
  total: 0,
  published: 0,
  drafts: 0,
  unpublished: 0,
  archived: 0,
};
const statusLabels: Record<OrganisationStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  UNPUBLISHED: "Unpublished",
  ARCHIVED: "Archived",
};
const statusClass = (status: OrganisationStatus) =>
  `organisation-status organisation-status--${status.toLowerCase()}`;
const getErrorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";

export default function OrganisationsManagementPage() {
  const navigate = useNavigate();
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [statistics, setStatistics] = useState<OrganisationStats>(emptyStats);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const limit = 20;

  const loadStatistics = useCallback(async () => {
    const statuses: Array<OrganisationStatus> = [
      "PUBLISHED",
      "DRAFT",
      "UNPUBLISHED",
      "ARCHIVED",
    ];
    const results = await Promise.all(
      statuses.map((status) =>
        apiRequest<ApiResponse<Organisation[]>>(
          `/admin/organisations?status=${status}&page=1&limit=1`,
        ),
      ),
    );
    const next: OrganisationStats = {
      total: 0,
      published: 0,
      drafts: 0,
      unpublished: 0,
      archived: 0,
    };
    results.forEach((result, index) => {
      const count = result.pagination?.total ?? 0;
      next.total += count;
      if (statuses[index] === "PUBLISHED") next.published = count;
      if (statuses[index] === "DRAFT") next.drafts = count;
      if (statuses[index] === "UNPUBLISHED") next.unpublished = count;
      if (statuses[index] === "ARCHIVED") next.archived = count;
    });
    setStatistics(next);
  }, []);

  const loadOrganisations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const response = await apiRequest<ApiResponse<Organisation[]>>(
        `/admin/organisations?${params.toString()}`,
      );
      setOrganisations(response.data ?? []);
      setTotalPages(Math.max(1, response.pagination?.totalPages ?? 1));
      setTotalResults(response.pagination?.total ?? 0);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  const refresh = useCallback(async () => {
    await Promise.all([loadOrganisations(), loadStatistics()]);
  }, [loadOrganisations, loadStatistics]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadOrganisations();
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [loadOrganisations]);
  useEffect(() => {
    void loadStatistics().catch((err) => setError(getErrorMessage(err)));
  }, [loadStatistics]);
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const publishedPercentage = useMemo(
    () =>
      statistics.total
        ? Math.round((statistics.published / statistics.total) * 100)
        : 0,
    [statistics],
  );

  const handleStatusChange = async (
    organisation: Organisation,
    status: OrganisationStatus,
  ) => {
    if (organisation.status === status) return;
    if (
      !window.confirm(
        `Change “${organisation.name}” to ${statusLabels[status]}?`,
      )
    )
      return;
    try {
      setActionLoading(organisation.id);
      setError("");
      setSuccess("");
      const response = await apiRequest<ApiResponse<Organisation>>(
        `/admin/organisations/${organisation.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      setSuccess(response.message ?? "Organisation status updated.");
      await refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleFeatureChange = async (organisation: Organisation) => {
    try {
      setActionLoading(organisation.id);
      setError("");
      setSuccess("");
      const response = await apiRequest<ApiResponse<Organisation>>(
        `/admin/organisations/${organisation.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isFeatured: !organisation.isFeatured }),
        },
      );
      setSuccess(
        response.message ??
          (organisation.isFeatured
            ? "Organisation removed from featured listings."
            : "Organisation featured successfully."),
      );
      await refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (organisation: Organisation) => {
    if (
      !window.confirm(
        `Permanently delete “${organisation.name}”?\n\nThis action cannot be undone.`,
      )
    )
      return;
    try {
      setActionLoading(organisation.id);
      setError("");
      setSuccess("");
      const response = await apiRequest<ApiResponse<null>>(
        `/admin/organisations/${organisation.id}`,
        { method: "DELETE" },
      );
      setSuccess(response.message ?? "Organisation deleted successfully.");
      if (organisations.length === 1 && page > 1)
        setPage((current) => current - 1);
      else await refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setPage(1);
  };
  const hasFilters = Boolean(search) || statusFilter !== "ALL";

  return (
    <main className="organisations-management-page">
      <header className="organisations-page-header">
        <div>
          <div className="organisations-breadcrumb">
            Administration <span>/</span> Community organisations
          </div>
          <h1>Organisation Management</h1>
          <p>
            Manage community groups, associations and initiatives, and control
            which organisations appear on the LourierPark website.
          </p>
        </div>
        <div className="organisations-header-actions">
          <button
            type="button"
            className="organisations-button organisations-button--secondary"
            onClick={() => void refresh()}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? "organisations-spin" : ""}
            />
            Refresh
          </button>
          <button
            type="button"
            className="organisations-button organisations-button--primary"
            onClick={() => navigate("/admin/organisations/new")}
          >
            <Plus size={17} />
            Add organisation
          </button>
        </div>
      </header>

      {error && (
        <div className="organisations-alert organisations-alert--error">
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
        <div className="organisations-alert organisations-alert--success">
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

      <section className="organisations-stat-grid">
        <article className="organisations-stat-card">
          <div className="organisations-stat-icon organisations-stat-icon--blue">
            <Users size={21} />
          </div>
          <div>
            <span>Total organisations</span>
            <strong>{statistics.total}</strong>
          </div>
        </article>
        <article className="organisations-stat-card">
          <div className="organisations-stat-icon organisations-stat-icon--green">
            <Eye size={21} />
          </div>
          <div>
            <span>Published</span>
            <strong>{statistics.published}</strong>
          </div>
        </article>
        <article className="organisations-stat-card">
          <div className="organisations-stat-icon organisations-stat-icon--amber">
            <FileText size={21} />
          </div>
          <div>
            <span>Drafts</span>
            <strong>{statistics.drafts}</strong>
          </div>
        </article>
        <article className="organisations-stat-card">
          <div className="organisations-stat-icon organisations-stat-icon--purple">
            <Archive size={21} />
          </div>
          <div>
            <span>Archived</span>
            <strong>{statistics.archived}</strong>
          </div>
        </article>
      </section>

      <section className="organisations-overview-strip">
        <div className="organisations-overview-copy">
          <div className="organisations-overview-icon">
            <Users size={18} />
          </div>
          <div>
            <strong>Community directory overview</strong>
            <span>
              {statistics.published} of {statistics.total} organisations are
              currently published.
            </span>
          </div>
        </div>
        <div className="organisations-overview-progress">
          <div>
            <strong>{publishedPercentage}%</strong>
            <span>Published</span>
          </div>
          <div className="organisations-progress-track">
            <span style={{ width: `${publishedPercentage}%` }} />
          </div>
        </div>
      </section>

      <section className="organisations-content-card">
        <div className="organisations-content-heading">
          <div>
            <h2>Community organisations</h2>
            <p>View and manage all registered community organisations.</p>
          </div>
          <span className="organisations-result-count">
            {totalResults}{" "}
            {totalResults === 1 ? "organisation" : "organisations"}
          </span>
        </div>
        <div className="organisations-toolbar">
          <label className="organisations-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search name, category or description..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="organisations-filter-group">
            <label>
              <SlidersHorizontal size={15} />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by status"
              >
                <option value="ALL">All statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="UNPUBLISHED">Unpublished</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </label>
          </div>
          {hasFilters && (
            <button
              type="button"
              className="organisations-clear-filters"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
        </div>
        <div className="organisations-table-wrapper">
          {loading ? (
            <div className="organisations-loading">
              <RefreshCw size={23} className="organisations-spin" />
              <span>Loading community organisations...</span>
            </div>
          ) : organisations.length === 0 ? (
            <div className="organisations-empty">
              <Users size={39} />
              <h3>
                {hasFilters
                  ? "No matching organisations"
                  : "No organisations yet"}
              </h3>
              <p>
                {hasFilters
                  ? "Try adjusting your search or filters."
                  : "Start building the community directory by adding an organisation."}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  className="organisations-button organisations-button--secondary"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  className="organisations-button organisations-button--primary"
                  onClick={() => navigate("/admin/organisations/new")}
                >
                  <Plus size={16} />
                  Add first organisation
                </button>
              )}
            </div>
          ) : (
            <table className="organisations-table">
              <thead>
                <tr>
                  <th>Organisation</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Featured</th>
                  <th className="organisations-actions-heading">Actions</th>
                </tr>
              </thead>
              <tbody>
                {organisations.map((organisation) => (
                  <tr key={organisation.id}>
                    <td>
                      <div className="organisations-table-item">
                        {organisation.logo ? (
                          <img
                            src={organisation.logo}
                            alt=""
                            className="organisations-table-image"
                          />
                        ) : organisation.coverImage ? (
                          <img
                            src={organisation.coverImage}
                            alt=""
                            className="organisations-table-image"
                          />
                        ) : (
                          <div className="organisations-table-image organisations-table-image--placeholder">
                            <ImageIcon size={19} />
                          </div>
                        )}
                        <div>
                          <strong>{organisation.name}</strong>
                          <span>{organisation.slug}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="organisations-category-label">
                        {organisation.category || "Uncategorised"}
                      </span>
                    </td>
                    <td>
                      <div className="organisations-location">
                        <MapPin size={15} />
                        <span>{organisation.address || "Not specified"}</span>
                      </div>
                    </td>
                    <td>
                      <span className={statusClass(organisation.status)}>
                        {statusLabels[organisation.status]}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={
                          organisation.isFeatured
                            ? "organisations-feature-toggle organisations-feature-toggle--active"
                            : "organisations-feature-toggle"
                        }
                        title={
                          organisation.isFeatured
                            ? "Remove from featured"
                            : "Feature organisation"
                        }
                        aria-label={
                          organisation.isFeatured
                            ? `Unfeature ${organisation.name}`
                            : `Feature ${organisation.name}`
                        }
                        disabled={actionLoading === organisation.id}
                        onClick={() => void handleFeatureChange(organisation)}
                      >
                        <Star
                          size={15}
                          fill={
                            organisation.isFeatured ? "currentColor" : "none"
                          }
                        />
                        {organisation.isFeatured ? "Featured" : "Standard"}
                      </button>
                    </td>
                    <td>
                      <div className="organisations-row-actions">
                        <button
                          type="button"
                          title="Edit organisation"
                          aria-label={`Edit ${organisation.name}`}
                          disabled={actionLoading === organisation.id}
                          onClick={() =>
                            navigate(
                              `/admin/organisations/${organisation.id}/edit`,
                            )
                          }
                        >
                          <Pencil size={16} />
                        </button>
                        {organisation.status !== "PUBLISHED" && (
                          <button
                            type="button"
                            title="Publish organisation"
                            aria-label={`Publish ${organisation.name}`}
                            disabled={actionLoading === organisation.id}
                            onClick={() =>
                              void handleStatusChange(organisation, "PUBLISHED")
                            }
                          >
                            <Send size={16} />
                          </button>
                        )}
                        {organisation.status === "PUBLISHED" && (
                          <button
                            type="button"
                            title="Unpublish organisation"
                            aria-label={`Unpublish ${organisation.name}`}
                            disabled={actionLoading === organisation.id}
                            onClick={() =>
                              void handleStatusChange(
                                organisation,
                                "UNPUBLISHED",
                              )
                            }
                          >
                            <EyeOff size={16} />
                          </button>
                        )}
                        {organisation.status !== "ARCHIVED" && (
                          <button
                            type="button"
                            title="Archive organisation"
                            aria-label={`Archive ${organisation.name}`}
                            disabled={actionLoading === organisation.id}
                            onClick={() =>
                              void handleStatusChange(organisation, "ARCHIVED")
                            }
                          >
                            <Archive size={16} />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Delete organisation"
                          aria-label={`Delete ${organisation.name}`}
                          className="organisations-action-danger"
                          disabled={actionLoading === organisation.id}
                          onClick={() => void handleDelete(organisation)}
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
        {!loading && totalResults > 0 && (
          <footer className="organisations-pagination">
            <span>
              Showing page {page} of {totalPages} · {totalResults} results
            </span>
            <div>
              <button
                type="button"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                <ChevronLeft size={17} />
              </button>
              <strong>{page}</strong>
              <button
                type="button"
                aria-label="Next page"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </footer>
        )}
      </section>
    </main>
  );
}
