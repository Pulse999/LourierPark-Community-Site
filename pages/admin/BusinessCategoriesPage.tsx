import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CakeSlice,
  Car,
  CheckCircle2,
  Coffee,
  Droplets,
  FolderTree,
  Hammer,
  Hash,
  HeartPulse,
  Laptop,
  LoaderCircle,
  Paintbrush,
  PawPrint,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Scissors,
  Search,
  Shirt,
  ShoppingBasket,
  Sprout,
  Tag,
  Trash2,
  Truck,
  Utensils,
  Wrench,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../src/api/client";
import { useAuth } from "../../src/context/AuthContext";
import "./BusinessCategoriesPage.css";

interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
}

interface BusinessCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  _count?: {
    businesses: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

interface CategoryForm {
  name: string;
  description: string;
  icon: string;
  sortOrder: string;
}

const categoryIconMap: Record<string, LucideIcon> = {
  utensils: Utensils,
  "cake-slice": CakeSlice,
  coffee: Coffee,
  scissors: Scissors,
  car: Car,
  wrench: Wrench,
  sprout: Sprout,
  hammer: Hammer,
  paintbrush: Paintbrush,
  droplets: Droplets,
  zap: Zap,
  laptop: Laptop,
  printer: Printer,
  "shopping-basket": ShoppingBasket,
  shirt: Shirt,
  "paw-print": PawPrint,
  "heart-pulse": HeartPulse,
  truck: Truck,
};

const getCategoryIcon = (value: string | null): LucideIcon => {
  const key = (value ?? "").trim().toLowerCase().replace(/[_ ]+/g, "-");
  return categoryIconMap[key] ?? Tag;
};
const emptyForm: CategoryForm = {
  name: "",
  description: "",
  icon: "",
  sortOrder: "0",
};

const getErrorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";

export default function BusinessCategoriesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("categories.manage");

  const [categories, setCategories] = useState<BusinessCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] =
    useState<BusinessCategory | null>(null);
  const [form, setForm] = useState<CategoryForm>(emptyForm);

  const loadCategories = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);

    setError("");
    try {
      const response = await apiRequest<ApiResponse<BusinessCategory[]>>(
        "/admin/businesses/categories",
      );
      setCategories(response.data ?? []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const filteredCategories = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return categories;

    return categories.filter((category) =>
      [
        category.name,
        category.slug,
        category.description ?? "",
        category.icon ?? "",
      ].some((value) => value.toLowerCase().includes(term)),
    );
  }, [categories, search]);

  const businessCount = categories.reduce(
    (total, category) => total + (category._count?.businesses ?? 0),
    0,
  );

  const openCreateForm = () => {
    setEditingCategory(null);
    setForm(emptyForm);
    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const openEditForm = (category: BusinessCategory) => {
    setEditingCategory(category);
    setForm({
      name: category.name,
      description: category.description ?? "",
      icon: category.icon ?? "",
      sortOrder: String(category.sortOrder ?? 0),
    });
    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingCategory(null);
    setForm(emptyForm);
  };

  const updateField = (field: keyof CategoryForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");

    const name = form.name.trim();
    const description = form.description.trim();
    const icon = form.icon.trim();
    const sortOrder = Number(form.sortOrder);

    if (!name) {
      setError("Category name is required.");
      return;
    }
    if (name.length > 100) {
      setError("Category name cannot exceed 100 characters.");
      return;
    }
    if (description.length > 500) {
      setError("Description cannot exceed 500 characters.");
      return;
    }
    if (icon.length > 80) {
      setError("Icon identifier cannot exceed 80 characters.");
      return;
    }
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
      setError("Sort order must be a whole number between 0 and 10,000.");
      return;
    }

    setSaving(true);
    try {
      const payload = { name, description, icon, sortOrder };

      const response = await apiRequest<ApiResponse<BusinessCategory>>(
        editingCategory
          ? `/admin/businesses/categories/${editingCategory.id}`
          : "/admin/businesses/categories",
        {
          method: editingCategory ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );

      if (editingCategory) {
        setCategories((current) =>
          current.map((category) =>
            category.id === editingCategory.id
              ? { ...category, ...response.data, _count: category._count }
              : category,
          ),
        );
        setNotice("Category updated successfully.");
      } else {
        setCategories((current) => [...current, response.data]);
        setNotice("Category created successfully.");
      }

      setFormOpen(false);
      setEditingCategory(null);
      setForm(emptyForm);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (category: BusinessCategory) => {
    const count = category._count?.businesses ?? 0;

    if (count > 0) {
      setError(
        `“${category.name}” cannot be deleted because it contains ${count} business listing(s). Move those businesses to another category first.`,
      );
      return;
    }

    const confirmed = window.confirm(
      `Permanently delete the category “${category.name}”? This action cannot be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(category.id);
    setError("");
    setNotice("");

    try {
      await apiRequest<ApiResponse<{ id: string }>>(
        `/admin/businesses/categories/${category.id}`,
        { method: "DELETE" },
      );
      setCategories((current) =>
        current.filter((item) => item.id !== category.id),
      );
      setNotice(`“${category.name}” was deleted.`);
    } catch (err) {
      setError(getErrorMessage(err));
      // Refresh counts in case a business was assigned after the page loaded.
      void loadCategories(true);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="business-categories-page">
      <header className="business-categories-header">
        <div>
          <Link className="business-categories-back" to="/admin/businesses">
            <ArrowLeft size={16} />
            Back to businesses
          </Link>
          <div className="business-categories-title-row">
            <div className="business-categories-title-icon">
              <FolderTree size={23} />
            </div>
            <div>
              <h1>Business categories</h1>
              <p>
                Organise local businesses into clear categories for the
                community directory.
              </p>
            </div>
          </div>
        </div>

        <div className="business-categories-header-actions">
          <button
            type="button"
            className="business-categories-button business-categories-button--secondary"
            onClick={() => void loadCategories(true)}
            disabled={refreshing || loading}
          >
            {refreshing ? (
              <LoaderCircle size={16} className="business-categories-spin" />
            ) : (
              <RefreshCw size={16} />
            )}
            Refresh
          </button>
          {canManage && (
            <button
              type="button"
              className="business-categories-button business-categories-button--primary"
              onClick={openCreateForm}
            >
              <Plus size={17} />
              Add category
            </button>
          )}
        </div>
      </header>

      {error && (
        <div
          className="business-categories-alert business-categories-alert--error"
          role="alert"
        >
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div
          className="business-categories-alert business-categories-alert--success"
          role="status"
        >
          <CheckCircle2 size={18} />
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section
        className="business-categories-stats"
        aria-label="Category statistics"
      >
        <div className="business-categories-stat-card">
          <span className="business-categories-stat-icon business-categories-stat-icon--green">
            <FolderTree size={19} />
          </span>
          <div>
            <small>Total categories</small>
            <strong>{categories.length}</strong>
          </div>
        </div>
        <div className="business-categories-stat-card">
          <span className="business-categories-stat-icon business-categories-stat-icon--blue">
            <Tag size={19} />
          </span>
          <div>
            <small>Business listings assigned</small>
            <strong>{businessCount}</strong>
          </div>
        </div>
        <div className="business-categories-stat-card">
          <span className="business-categories-stat-icon business-categories-stat-icon--amber">
            <Hash size={19} />
          </span>
          <div>
            <small>Available for assignment</small>
            <strong>
              {
                categories.filter(
                  (category) => (category._count?.businesses ?? 0) === 0,
                ).length
              }
            </strong>
          </div>
        </div>
      </section>

      <section className="business-categories-panel">
        <div className="business-categories-panel-heading">
          <div>
            <h2>Directory categories</h2>
            <p>Categories are displayed in sort order, then alphabetically.</p>
          </div>
          <span className="business-categories-count">
            {filteredCategories.length}{" "}
            {filteredCategories.length === 1 ? "category" : "categories"}
          </span>
        </div>

        <div className="business-categories-toolbar">
          <label className="business-categories-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search categories..."
              aria-label="Search categories"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </label>
        </div>

        {loading ? (
          <div className="business-categories-state">
            <LoaderCircle size={25} className="business-categories-spin" />
            <span>Loading business categories...</span>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="business-categories-empty">
            <div>
              <FolderTree size={25} />
            </div>
            <strong>
              {search ? "No matching categories" : "No categories created yet"}
            </strong>
            <p>
              {search
                ? "Try a different search term."
                : "Create categories to organise local businesses in the directory."}
            </p>
            {canManage && !search && (
              <button
                type="button"
                className="business-categories-button business-categories-button--primary"
                onClick={openCreateForm}
              >
                <Plus size={16} /> Create first category
              </button>
            )}
          </div>
        ) : (
          <div className="business-categories-table-wrap">
            <table className="business-categories-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Slug</th>
                  <th>Business listings</th>
                  <th>Sort order</th>
                  {canManage && (
                    <th className="business-categories-actions-heading">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredCategories.map((category) => {
                  const count = category._count?.businesses ?? 0;
                  return (
                    <tr key={category.id}>
                      <td>
                        <div className="business-categories-name-cell">
                          <span className="business-categories-category-icon">
                            {(() => {
                              const CategoryIcon = getCategoryIcon(
                                category.icon,
                              );
                              return (
                                <CategoryIcon
                                  size={17}
                                  strokeWidth={1.9}
                                  aria-hidden="true"
                                />
                              );
                            })()}
                          </span>
                          <div>
                            <strong>{category.name}</strong>
                            <small>
                              {category.description ||
                                "No description provided"}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <code>{category.slug}</code>
                      </td>
                      <td>
                        <span
                          className={`business-categories-usage ${count ? "is-used" : ""}`}
                        >
                          {count} {count === 1 ? "listing" : "listings"}
                        </span>
                      </td>
                      <td>
                        <span className="business-categories-sort">
                          {category.sortOrder}
                        </span>
                      </td>
                      {canManage && (
                        <td>
                          <div className="business-categories-row-actions">
                            <button
                              type="button"
                              onClick={() => openEditForm(category)}
                              aria-label={`Edit ${category.name}`}
                              title="Edit category"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="is-danger"
                              onClick={() => void handleDelete(category)}
                              disabled={deletingId === category.id || count > 0}
                              aria-label={`Delete ${category.name}`}
                              title={
                                count > 0
                                  ? "Move businesses out of this category before deleting"
                                  : "Delete category"
                              }
                            >
                              {deletingId === category.id ? (
                                <LoaderCircle
                                  size={15}
                                  className="business-categories-spin"
                                />
                              ) : (
                                <Trash2 size={15} />
                              )}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && canManage && (
        <div
          className="business-categories-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            className="business-categories-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="business-category-form-title"
          >
            <header className="business-categories-modal-header">
              <div>
                <span className="business-categories-modal-icon">
                  <FolderTree size={19} />
                </span>
                <div>
                  <h2 id="business-category-form-title">
                    {editingCategory ? "Edit category" : "Create category"}
                  </h2>
                  <p>
                    {editingCategory
                      ? "Update the category details."
                      : "Add a new category to the business directory."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close form"
              >
                <X size={19} />
              </button>
            </header>

            <form onSubmit={handleSubmit}>
              <div className="business-categories-modal-body">
                {error && (
                  <div
                    className="business-categories-alert business-categories-alert--error"
                    role="alert"
                  >
                    <AlertCircle size={17} />
                    <span>{error}</span>
                    <button
                      type="button"
                      onClick={() => setError("")}
                      aria-label="Dismiss error"
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}
                <label className="business-categories-field">
                  <span>
                    Category name <b>*</b>
                  </span>
                  <input
                    value={form.name}
                    onChange={(event) =>
                      updateField("name", event.target.value)
                    }
                    maxLength={100}
                    placeholder="e.g. Food & Takeaways"
                    required
                    autoFocus
                  />
                  <small>
                    Maximum 100 characters. The URL slug is generated
                    automatically.
                  </small>
                </label>
                <label className="business-categories-field">
                  <span>Description</span>
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      updateField("description", event.target.value)
                    }
                    maxLength={500}
                    rows={3}
                    placeholder="Briefly describe the types of businesses in this category."
                  />
                  <small>{form.description.length}/500 characters</small>
                </label>
                <div className="business-categories-form-grid">
                  <label className="business-categories-field">
                    <span>Icon identifier</span>
                    <input
                      value={form.icon}
                      onChange={(event) =>
                        updateField("icon", event.target.value)
                      }
                      maxLength={80}
                      placeholder="e.g. Utensils"
                    />
                    <small>Optional icon name or identifier.</small>
                  </label>
                  <label className="business-categories-field">
                    <span>Sort order</span>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      step={1}
                      value={form.sortOrder}
                      onChange={(event) =>
                        updateField("sortOrder", event.target.value)
                      }
                    />
                    <small>Lower numbers appear first.</small>
                  </label>
                </div>
                {editingCategory && (
                  <div className="business-categories-slug-preview">
                    <span>Current URL slug</span>
                    <code>{editingCategory.slug}</code>
                    <small>
                      The slug is regenerated automatically if you change the
                      category name.
                    </small>
                  </div>
                )}
              </div>
              <footer className="business-categories-modal-footer">
                <button
                  type="button"
                  className="business-categories-button business-categories-button--secondary"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="business-categories-button business-categories-button--primary"
                  disabled={saving}
                >
                  {saving ? (
                    <LoaderCircle
                      size={16}
                      className="business-categories-spin"
                    />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                  {saving
                    ? "Saving..."
                    : editingCategory
                      ? "Save changes"
                      : "Create category"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
