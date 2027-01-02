
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Store,
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  Send,
  Star,
  MapPin,
  Layers3,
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
  FolderCog,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../../src/api/client";
import "./BusinessesManagementPage.css";

type BusinessStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "UNPUBLISHED"
  | "ARCHIVED";

interface BusinessCategory {
  id: string;
  name: string;
  slug: string;
  _count?: {
    businesses: number;
  };
}

interface Business {
  id: string;
  name: string;
  slug: string;
  tagline?: string | null;
  description: string;
  logo?: string | null;
  coverImage?: string | null;
  address?: string | null;
  phone?: string | null;
  status: BusinessStatus;
  isFeatured: boolean;
  category?: BusinessCategory | null;
  images: Array<{
    id: string;
    url: string;
    altText?: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface BusinessStatistics {
  total: number;
  published: number;
  drafts: number;
  unpublished: number;
  archived: number;
  featured: number;
}

interface BusinessListData {
  businesses: Business[];
  statistics: BusinessStatistics;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
}

const statusLabels: Record<BusinessStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  UNPUBLISHED: "Unpublished",
  ARCHIVED: "Archived",
};

const statusClass = (status: BusinessStatus) => {
  switch (status) {
    case "PUBLISHED":
      return "business-status business-status--success";
    case "DRAFT":
      return "business-status business-status--warning";
    case "UNPUBLISHED":
      return "business-status business-status--info";
    case "ARCHIVED":
      return "business-status business-status--neutral";
    default:
      return "business-status";
  }
};

const getErrorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";

const emptyStatistics: BusinessStatistics = {
  total: 0,
  published: 0,
  drafts: 0,
  unpublished: 0,
  archived: 0,
  featured: 0,
};

export default function BusinessesManagementPage() {
  const navigate = useNavigate();

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [categories, setCategories] = useState<BusinessCategory[]>([]);
  const [statistics, setStatistics] =
    useState<BusinessStatistics>(emptyStatistics);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [featuredFilter, setFeaturedFilter] = useState("ALL");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const limit = 20;

  const loadBusinesses = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });

      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (categoryFilter !== "ALL") {
        params.set("categoryId", categoryFilter);
      }
      if (featuredFilter !== "ALL") {
        params.set("featured", featuredFilter);
      }

      const response = await apiRequest<ApiResponse<BusinessListData>>(
        `/admin/businesses?${params.toString()}`
      );

      setBusinesses(response.data.businesses ?? []);
      setStatistics(response.data.statistics ?? emptyStatistics);
      setTotalPages(Math.max(1, response.data.pagination?.totalPages ?? 1));
      setTotalResults(response.data.pagination?.total ?? 0);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, categoryFilter, featuredFilter]);

  const loadCategories = useCallback(async () => {
    try {
      const response = await apiRequest<ApiResponse<BusinessCategory[]>>(
        "/admin/businesses/categories"
      );
      setCategories(response.data ?? []);
    } catch {
      // Category management has its own permission.
      // The business listing remains usable without this filter.
      setCategories([]);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadBusinesses();
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [loadBusinesses]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, categoryFilter, featuredFilter]);

  const publishedPercentage = useMemo(() => {
    if (!statistics.total) return 0;
    return Math.round((statistics.published / statistics.total) * 100);
  }, [statistics]);

  const handleStatusChange = async (
    business: Business,
    status: BusinessStatus
  ) => {
    if (business.status === status) return;

    const confirmed = window.confirm(
      `Change "${business.name}" to ${statusLabels[status]}?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(business.id);
      setError("");
      setSuccess("");

      const response = await apiRequest<ApiResponse<Business>>(
        `/admin/businesses/${business.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );

      setSuccess(response.message ?? "Business status updated.");
      await loadBusinesses();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleFeatureChange = async (business: Business) => {
    try {
      setActionLoading(business.id);
      setError("");
      setSuccess("");

      const response = await apiRequest<ApiResponse<Business>>(
        `/admin/businesses/${business.id}/feature`,
        {
          method: "PATCH",
          body: JSON.stringify({
            isFeatured: !business.isFeatured,
          }),
        }
      );

      setSuccess(
        response.message ??
          (business.isFeatured
            ? "Business removed from featured listings."
            : "Business featured successfully.")
      );

      await loadBusinesses();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (business: Business) => {
    const confirmed = window.confirm(
      `Permanently delete "${business.name}"?\n\nThis will remove the business listing and its associated gallery images. This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setActionLoading(business.id);
      setError("");
      setSuccess("");

      const response = await apiRequest<ApiResponse<null>>(
        `/admin/businesses/${business.id}`,
        { method: "DELETE" }
      );

      setSuccess(response.message ?? "Business deleted successfully.");

      if (businesses.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await loadBusinesses();
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  };

  const refresh = async () => {
    await Promise.all([loadBusinesses(), loadCategories()]);
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setFeaturedFilter("ALL");
    setPage(1);
  };

  const hasFilters =
    Boolean(search) ||
    statusFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    featuredFilter !== "ALL";

  return (
    <main className="businesses-management-page">
      <header className="businesses-page-header">
        <div>
          <div className="businesses-breadcrumb">
            Administration <span>/</span> Local businesses
          </div>

          <h1>Business Management</h1>

          <p>
            Manage local business listings, maintain directory information
            and control which businesses are visible to the community.
          </p>
        </div>

        <div className="businesses-header-actions">
          <button
            type="button"
            className="businesses-button businesses-button--secondary"
            onClick={() => void refresh()}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? "businesses-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            className="businesses-button businesses-button--secondary"
            onClick={() => navigate("/admin/businesses/categories")}
          >
            <FolderCog size={16} />
            Categories
          </button>

          <button
            type="button"
            className="businesses-button businesses-button--primary"
            onClick={() => navigate("/admin/businesses/new")}
          >
            <Plus size={17} />
            Add business
          </button>
        </div>
      </header>

      {error && (
        <div className="businesses-alert businesses-alert--error">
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
        <div className="businesses-alert businesses-alert--success">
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

      <section className="businesses-stat-grid">
        <article className="businesses-stat-card">
          <div className="businesses-stat-icon businesses-stat-icon--blue">
            <Store size={21} />
          </div>
          <div>
            <span>Total businesses</span>
            <strong>{statistics.total}</strong>
          </div>
        </article>

        <article className="businesses-stat-card">
          <div className="businesses-stat-icon businesses-stat-icon--green">
            <Eye size={21} />
          </div>
          <div>
            <span>Published listings</span>
            <strong>{statistics.published}</strong>
          </div>
        </article>

        <article className="businesses-stat-card">
          <div className="businesses-stat-icon businesses-stat-icon--amber">
            <FileText size={21} />
          </div>
          <div>
            <span>Draft listings</span>
            <strong>{statistics.drafts}</strong>
          </div>
        </article>

        <article className="businesses-stat-card">
          <div className="businesses-stat-icon businesses-stat-icon--purple">
            <Star size={21} />
          </div>
          <div>
            <span>Featured businesses</span>
            <strong>{statistics.featured}</strong>
          </div>
        </article>
      </section>

      <section className="businesses-overview-strip">
        <div className="businesses-overview-copy">
          <div className="businesses-overview-icon">
            <Layers3 size={18} />
          </div>
          <div>
            <strong>Directory overview</strong>
            <span>
              {statistics.published} of {statistics.total} listings are
              currently published.
            </span>
          </div>
        </div>

        <div className="businesses-overview-progress">
          <div>
            <strong>{publishedPercentage}%</strong>
            <span>Published</span>
          </div>
          <div className="businesses-progress-track">
            <span style={{ width: `${publishedPercentage}%` }} />
          </div>
        </div>
      </section>

      <section className="businesses-content-card">
        <div className="businesses-content-heading">
          <div>
            <h2>Business directory</h2>
            <p>
              View and manage all registered local businesses.
            </p>
          </div>

          <span className="businesses-result-count">
            {totalResults} {totalResults === 1 ? "listing" : "listings"}
          </span>
        </div>

        <div className="businesses-toolbar">
          <label className="businesses-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search business name or description..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <div className="businesses-filter-group">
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

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter by category"
            >
              <option value="ALL">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <select
              value={featuredFilter}
              onChange={(event) => setFeaturedFilter(event.target.value)}
              aria-label="Filter by featured status"
            >
              <option value="ALL">All listings</option>
              <option value="true">Featured only</option>
              <option value="false">Not featured</option>
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              className="businesses-clear-filters"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="businesses-table-wrapper">
          {loading ? (
            <div className="businesses-loading">
              <RefreshCw className="businesses-spin" size={23} />
              <span>Loading business listings...</span>
            </div>
          ) : businesses.length === 0 ? (
            <div className="businesses-empty">
              <Store size={39} />
              <h3>
                {hasFilters
                  ? "No matching businesses"
                  : "No business listings yet"}
              </h3>
              <p>
                {hasFilters
                  ? "Try adjusting your search or filters."
                  : "Start building the community directory by adding a local business."}
              </p>

              {hasFilters ? (
                <button
                  type="button"
                  className="businesses-button businesses-button--secondary"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  className="businesses-button businesses-button--primary"
                  onClick={() => navigate("/admin/businesses/new")}
                >
                  <Plus size={16} />
                  Add first business
                </button>
              )}
            </div>
          ) : (
            <table className="businesses-table">
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Featured</th>
                  <th className="businesses-actions-heading">Actions</th>
                </tr>
              </thead>

              <tbody>
                {businesses.map((business) => (
                  <tr key={business.id}>
                    <td>
                      <div className="businesses-table-business">
                        {business.logo ? (
                          <img
                            src={business.logo}
                            alt=""
                            className="businesses-table-image"
                          />
                        ) : business.coverImage ? (
                          <img
                            src={business.coverImage}
                            alt=""
                            className="businesses-table-image"
                          />
                        ) : (
                          <div className="businesses-table-image businesses-table-image--placeholder">
                            <ImageIcon size={19} />
                          </div>
                        )}

                        <div>
                          <strong>{business.name}</strong>
                          <span>
                            {business.tagline || business.slug}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="businesses-category-label">
                        {business.category?.name ?? "Uncategorised"}
                      </span>
                    </td>

                    <td>
                      <div className="businesses-location">
                        <MapPin size={15} />
                        <span>
                          {business.address || "Not specified"}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className={statusClass(business.status)}>
                        {statusLabels[business.status]}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className={
                          business.isFeatured
                            ? "businesses-feature-toggle businesses-feature-toggle--active"
                            : "businesses-feature-toggle"
                        }
                        title={
                          business.isFeatured
                            ? "Remove from featured listings"
                            : "Add to featured listings"
                        }
                        aria-label={
                          business.isFeatured
                            ? `Unfeature ${business.name}`
                            : `Feature ${business.name}`
                        }
                        disabled={actionLoading === business.id}
                        onClick={() => void handleFeatureChange(business)}
                      >
                        <Star
                          size={16}
                          fill={business.isFeatured ? "currentColor" : "none"}
                        />
                        {business.isFeatured ? "Featured" : "Standard"}
                      </button>
                    </td>

                    <td>
                      <div className="businesses-row-actions">
                        <button
                          type="button"
                          title="Edit business"
                          aria-label={`Edit ${business.name}`}
                          disabled={actionLoading === business.id}
                          onClick={() =>
                            navigate(`/admin/businesses/${business.id}/edit`)
                          }
                        >
                          <Pencil size={16} />
                        </button>

                        {business.status !== "PUBLISHED" && (
                          <button
                            type="button"
                            title="Publish business"
                            aria-label={`Publish ${business.name}`}
                            disabled={actionLoading === business.id}
                            onClick={() =>
                              void handleStatusChange(business, "PUBLISHED")
                            }
                          >
                            <Send size={16} />
                          </button>
                        )}

                        {business.status === "PUBLISHED" && (
                          <button
                            type="button"
                            title="Unpublish business"
                            aria-label={`Unpublish ${business.name}`}
                            disabled={actionLoading === business.id}
                            onClick={() =>
                              void handleStatusChange(business, "UNPUBLISHED")
                            }
                          >
                            <EyeOff size={16} />
                          </button>
                        )}

                        {business.status !== "ARCHIVED" && (
                          <button
                            type="button"
                            title="Archive business"
                            aria-label={`Archive ${business.name}`}
                            disabled={actionLoading === business.id}
                            onClick={() =>
                              void handleStatusChange(business, "ARCHIVED")
                            }
                          >
                            <Archive size={16} />
                          </button>
                        )}

                        <button
                          type="button"
                          title="Delete business permanently"
                          aria-label={`Delete ${business.name}`}
                          className="businesses-action-danger"
                          disabled={actionLoading === business.id}
                          onClick={() => void handleDelete(business)}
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
          <footer className="businesses-pagination">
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
