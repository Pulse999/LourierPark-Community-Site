import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Save,
  Users,
  ImagePlus,
  Upload,
  Trash2,
  MapPin,
  Phone,
  Globe,
  Eye,
  Star,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  X,
} from "lucide-react";
import { apiRequest, apiUploadBinary } from "../../src/api/client";
import "./OrganisationFormPage.css";

type OrganisationStatus = "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED";
interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
}
interface OrganisationRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string | null;
  logo: string | null;
  coverImage: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  facebook: string | null;
  instagram: string | null;
  status: OrganisationStatus;
  isFeatured: boolean;
}
interface OrganisationFormState {
  name: string;
  description: string;
  category: string;
  logo: string;
  coverImage: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  facebook: string;
  instagram: string;
  status: OrganisationStatus;
  isFeatured: boolean;
}
const emptyForm: OrganisationFormState = {
  name: "",
  description: "",
  category: "",
  logo: "",
  coverImage: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  facebook: "",
  instagram: "",
  status: "DRAFT",
  isFeatured: false,
};
const getErrorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
const normalizeUrl = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

export default function OrganisationFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const [form, setForm] = useState<OrganisationFormState>(emptyForm);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const initialStatus = useRef<OrganisationStatus>("DRAFT");
  const initialFeatured = useRef(false);

  const updateField = <K extends keyof OrganisationFormState>(
    field: K,
    value: OrganisationFormState[K],
  ) => setForm((current) => ({ ...current, [field]: value }));

  const loadOrganisation = useCallback(async () => {
    if (!id) return;
    const response = await apiRequest<ApiResponse<OrganisationRecord>>(
      `/admin/organisations/${id}`,
    );
    const organisation = response.data;
    initialStatus.current = organisation.status;
    initialFeatured.current = organisation.isFeatured;
    setForm({
      name: organisation.name ?? "",
      description: organisation.description ?? "",
      category: organisation.category ?? "",
      logo: organisation.logo ?? "",
      coverImage: organisation.coverImage ?? "",
      email: organisation.email ?? "",
      phone: organisation.phone ?? "",
      website: organisation.website ?? "",
      address: organisation.address ?? "",
      facebook: organisation.facebook ?? "",
      instagram: organisation.instagram ?? "",
      status: organisation.status ?? "DRAFT",
      isFeatured: organisation.isFeatured ?? false,
    });
  }, [id]);

  useEffect(() => {
    if (!isEditing) {
      setLoading(false);
      return;
    }
    void loadOrganisation()
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [isEditing, loadOrganisation]);

  const uploadImage = async (file: File): Promise<string> => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
      throw new Error("Only JPEG, PNG and WebP images are supported.");
    if (file.size > 4 * 1024 * 1024)
      throw new Error("Each image must be 4 MB or smaller.");
    const response = await apiUploadBinary<ApiResponse<{ url: string }>>(
      "/admin/businesses/images/upload",
      file,
    );
    return response.data.url;
  };

  const handleImageUpload = async (
    file: File,
    field: "logo" | "coverImage",
  ) => {
    try {
      setUploading(true);
      setError("");
      setUploadMessage(
        `Uploading ${field === "logo" ? "logo" : "cover image"}...`,
      );
      const url = await uploadImage(file);
      updateField(field, url);
      setUploadMessage("Image uploaded successfully.");
    } catch (err) {
      setError(getErrorMessage(err));
      setUploadMessage("");
    } finally {
      setUploading(false);
    }
  };

  const validateForm = () => {
    if (!form.name.trim()) return "Organisation name is required.";
    if (form.name.trim().length > 180)
      return "Organisation name cannot exceed 180 characters.";
    if (!form.description.trim())
      return "Organisation description is required.";
    if (form.description.trim().length > 10000)
      return "Description cannot exceed 10,000 characters.";
    if (form.category.length > 100)
      return "Category cannot exceed 100 characters.";
    if (form.phone.length > 40)
      return "Phone number cannot exceed 40 characters.";
    if (form.address.length > 500)
      return "Address cannot exceed 500 characters.";
    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    )
      return "Please enter a valid email address.";
    for (const [label, value] of [
      ["Website", form.website],
      ["Facebook", form.facebook],
      ["Instagram", form.instagram],
      ["Logo URL", form.logo],
      ["Cover image URL", form.coverImage],
    ]) {
      if (!value.trim()) continue;
      try {
        const url = new URL(normalizeUrl(value));
        if (
          !["http:", "https:"].includes(url.protocol) ||
          url.username ||
          url.password
        )
          return `${label} must be a valid HTTP or HTTPS URL.`;
      } catch {
        return `${label} must be a valid URL.`;
      }
    }
    return "";
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      setSuccess("");
      return;
    }
    try {
      setSaving(true);
      setError("");
      setSuccess("");
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim() || null,
        logo: form.logo.trim() || null,
        coverImage: form.coverImage.trim() || null,
        email: form.email.trim().toLowerCase() || null,
        phone: form.phone.trim() || null,
        website: normalizeUrl(form.website) || null,
        address: form.address.trim() || null,
        facebook: normalizeUrl(form.facebook) || null,
        instagram: normalizeUrl(form.instagram) || null,
        isFeatured: form.isFeatured,
      };
      if (isEditing && id) {
        await apiRequest<ApiResponse<OrganisationRecord>>(
          `/admin/organisations/${id}`,
          { method: "PATCH", body: JSON.stringify(payload) },
        );
        if (form.status !== initialStatus.current)
          await apiRequest<ApiResponse<OrganisationRecord>>(
            `/admin/organisations/${id}/status`,
            { method: "PATCH", body: JSON.stringify({ status: form.status }) },
          );
        setSuccess("Organisation updated successfully.");
      } else {
        const response = await apiRequest<ApiResponse<OrganisationRecord>>(
          "/admin/organisations",
          {
            method: "POST",
            body: JSON.stringify({ ...payload, isFeatured: form.isFeatured }),
          },
        );
        if (form.status !== "DRAFT")
          await apiRequest<ApiResponse<OrganisationRecord>>(
            `/admin/organisations/${response.data.id}/status`,
            { method: "PATCH", body: JSON.stringify({ status: form.status }) },
          );
        setSuccess("Organisation created successfully.");
      }
      window.setTimeout(() => navigate("/admin/organisations"), 700);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <main className="organisation-form-page">
        <div className="organisation-form-loading">
          <LoaderCircle size={25} className="organisation-form-spin" />
          <span>Loading organisation information...</span>
        </div>
      </main>
    );

  return (
    <main className="organisation-form-page">
      <header className="organisation-form-header">
        <div>
          <button
            type="button"
            className="organisation-form-back"
            onClick={() => navigate("/admin/organisations")}
          >
            <ArrowLeft size={16} />
            Back to organisations
          </button>
          <div className="organisation-form-title-row">
            <div className="organisation-form-title-icon">
              <Users size={23} />
            </div>
            <div>
              <h1>{isEditing ? "Edit organisation" : "Add an organisation"}</h1>
              <p>
                {isEditing
                  ? "Update the organisation profile and directory information."
                  : "Create a new profile for a LourierPark community organisation."}
              </p>
            </div>
          </div>
        </div>
        {isEditing && (
          <span
            className={`organisation-form-status organisation-form-status--${form.status.toLowerCase()}`}
          >
            {form.status.replace("_", " ")}
          </span>
        )}
      </header>
      {error && (
        <div className="organisation-form-alert organisation-form-alert--error">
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
      {success && (
        <div className="organisation-form-alert organisation-form-alert--success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}
      {uploadMessage && (
        <div className="organisation-form-upload-message">
          {uploading ? (
            <LoaderCircle size={15} className="organisation-form-spin" />
          ) : (
            <CheckCircle2 size={15} />
          )}{" "}
          {uploadMessage}
        </div>
      )}
      <form onSubmit={handleSubmit}>
        <div className="organisation-form-layout">
          <div className="organisation-form-main">
            <section className="organisation-form-card">
              <div className="organisation-form-section-heading">
                <div className="organisation-form-section-icon">
                  <Users size={18} />
                </div>
                <div>
                  <h2>Organisation information</h2>
                  <p>
                    The essential information displayed in the community
                    directory.
                  </p>
                </div>
              </div>
              <div className="organisation-form-fields">
                <label className="organisation-form-field">
                  <span>
                    Organisation name <b>*</b>
                  </span>
                  <input
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    maxLength={180}
                    placeholder="e.g. LourierPark Men's Forum"
                    required
                  />
                  <small>Maximum 180 characters.</small>
                </label>
                <label className="organisation-form-field">
                  <span>Category</span>
                  <input
                    value={form.category}
                    onChange={(e) => updateField("category", e.target.value)}
                    maxLength={100}
                    placeholder="e.g. Community, Sports, Faith, Charity"
                  />
                  <small>
                    Enter a category to help residents discover this
                    organisation.
                  </small>
                </label>
                <label className="organisation-form-field organisation-form-field--full">
                  <span>
                    Description <b>*</b>
                  </span>
                  <textarea
                    value={form.description}
                    onChange={(e) => updateField("description", e.target.value)}
                    rows={7}
                    maxLength={10000}
                    placeholder="Describe the organisation, its purpose, members, activities and contribution to LourierPark..."
                    required
                  />
                  <small>Maximum 10,000 characters.</small>
                </label>
              </div>
            </section>

            <section className="organisation-form-card">
              <div className="organisation-form-section-heading">
                <div className="organisation-form-section-icon">
                  <ImagePlus size={18} />
                </div>
                <div>
                  <h2>Branding and images</h2>
                  <p>
                    Add an organisation logo and a wide cover image for its
                    profile.
                  </p>
                </div>
              </div>
              <div className="organisation-form-image-grid">
                <ImageField
                  title="Organisation logo"
                  description="Square logo or emblem"
                  imageUrl={form.logo}
                  uploading={uploading}
                  inputId="organisation-logo-upload"
                  shape="logo"
                  onUpload={(file) => void handleImageUpload(file, "logo")}
                  onRemove={() => updateField("logo", "")}
                />
                <ImageField
                  title="Cover image"
                  description="Wide image representing the organisation"
                  imageUrl={form.coverImage}
                  uploading={uploading}
                  inputId="organisation-cover-upload"
                  shape="cover"
                  onUpload={(file) =>
                    void handleImageUpload(file, "coverImage")
                  }
                  onRemove={() => updateField("coverImage", "")}
                />
              </div>
              <p className="organisation-form-image-help">
                JPEG, PNG or WebP · Maximum 4 MB per image. Images are uploaded
                using the existing community media upload service.
              </p>
            </section>

            <section className="organisation-form-card">
              <div className="organisation-form-section-heading">
                <div className="organisation-form-section-icon">
                  <Phone size={18} />
                </div>
                <div>
                  <h2>Contact information</h2>
                  <p>Provide ways for residents to contact the organisation.</p>
                </div>
              </div>
              <div className="organisation-form-fields">
                <FormField
                  label="Telephone number"
                  placeholder="e.g. 051 123 4567"
                  value={form.phone}
                  onChange={(v) => updateField("phone", v)}
                  maxLength={40}
                />
                <FormField
                  label="Email address"
                  placeholder="contact@example.co.za"
                  type="email"
                  value={form.email}
                  onChange={(v) => updateField("email", v)}
                  maxLength={254}
                />
                <FormField
                  label="Website"
                  placeholder="https://example.co.za"
                  value={form.website}
                  onChange={(v) => updateField("website", v)}
                  maxLength={2048}
                />
                <label className="organisation-form-field organisation-form-field--full">
                  <span>Physical address</span>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={form.address}
                    onChange={(e) => updateField("address", e.target.value)}
                    placeholder="Street address, suburb, Bloemfontein..."
                  />
                </label>
              </div>
            </section>

            <section className="organisation-form-card">
              <div className="organisation-form-section-heading">
                <div className="organisation-form-section-icon">
                  <Globe size={18} />
                </div>
                <div>
                  <h2>Social media</h2>
                  <p>
                    Link to the organisation's official social media profiles.
                  </p>
                </div>
              </div>
              <div className="organisation-form-fields">
                <FormField
                  label="Facebook page"
                  placeholder="https://facebook.com/organisation"
                  value={form.facebook}
                  onChange={(v) => updateField("facebook", v)}
                  maxLength={2048}
                />
                <FormField
                  label="Instagram profile"
                  placeholder="https://instagram.com/organisation"
                  value={form.instagram}
                  onChange={(v) => updateField("instagram", v)}
                  maxLength={2048}
                />
              </div>
            </section>
          </div>

          <aside className="organisation-form-sidebar">
            <section className="organisation-form-card organisation-form-publish-card">
              <div className="organisation-form-section-heading">
                <div className="organisation-form-section-icon">
                  <Eye size={18} />
                </div>
                <div>
                  <h2>Publication</h2>
                  <p>Control directory visibility.</p>
                </div>
              </div>
              <label className="organisation-form-field">
                <span>Publication status</span>
                <select
                  value={form.status}
                  onChange={(e) =>
                    updateField("status", e.target.value as OrganisationStatus)
                  }
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="UNPUBLISHED">Unpublished</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </label>
              <div className="organisation-form-status-help">
                {form.status === "DRAFT" &&
                  "Draft organisations are saved but are not visible in the public directory."}
                {form.status === "PUBLISHED" &&
                  "Published organisations are visible to visitors on the community website."}
                {form.status === "UNPUBLISHED" &&
                  "Unpublished organisations are hidden from the public directory."}
                {form.status === "ARCHIVED" &&
                  "Archived organisations are retained for administrative records."}
              </div>
              <div className="organisation-form-feature-option">
                <div>
                  <Star size={17} />
                  <span>
                    <strong>Featured organisation</strong>
                    <small>Highlight this organisation in the directory.</small>
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => updateField("isFeatured", e.target.checked)}
                />
              </div>
              <div className="organisation-form-publish-note">
                <AlertCircle size={16} />
                <span>
                  Your administrator permissions determine whether you can
                  publish or feature this organisation.
                </span>
              </div>
            </section>
            <section className="organisation-form-card organisation-form-checklist">
              <h3>Organisation checklist</h3>
              <ChecklistItem
                complete={Boolean(form.name.trim())}
                label="Organisation name provided"
              />
              <ChecklistItem
                complete={Boolean(form.description.trim())}
                label="Description provided"
              />
              <ChecklistItem
                complete={Boolean(form.category.trim())}
                label="Category provided"
              />
              <ChecklistItem
                complete={Boolean(form.phone || form.email || form.website)}
                label="Contact information added"
              />
              <ChecklistItem
                complete={Boolean(form.logo || form.coverImage)}
                label="Organisation image added"
              />
            </section>
          </aside>
        </div>
        <div className="organisation-form-footer">
          <button
            type="button"
            className="organisation-form-cancel"
            onClick={() => navigate("/admin/organisations")}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="organisation-form-save"
            disabled={saving || uploading}
          >
            {saving ? (
              <LoaderCircle size={17} className="organisation-form-spin" />
            ) : (
              <Save size={17} />
            )}{" "}
            {saving
              ? "Saving organisation..."
              : isEditing
                ? "Save changes"
                : "Create organisation"}
          </button>
        </div>
      </form>
    </main>
  );
}

function FormField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  maxLength?: number;
}) {
  return (
    <label className="organisation-form-field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
      />
    </label>
  );
}
function ChecklistItem({
  complete,
  label,
}: {
  complete: boolean;
  label: string;
}) {
  return (
    <div className="organisation-form-checklist-item">
      <CheckCircle2 size={16} className={complete ? "is-complete" : ""} />
      <span>{label}</span>
    </div>
  );
}
function ImageField({
  title,
  description,
  imageUrl,
  uploading,
  onUpload,
  onRemove,
  inputId,
  shape,
}: {
  title: string;
  description: string;
  imageUrl: string;
  uploading: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
  inputId: string;
  shape: "logo" | "cover";
}) {
  return (
    <div className="organisation-form-image-field">
      <div className="organisation-form-image-field-heading">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
      {imageUrl ? (
        <div
          className={`organisation-form-image-preview organisation-form-image-preview--${shape}`}
        >
          <img src={imageUrl} alt={title} />
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${title}`}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ) : (
        <label
          className={`organisation-form-image-drop organisation-form-image-drop--${shape} ${uploading ? "is-disabled" : ""}`}
          htmlFor={inputId}
        >
          <Upload size={21} />
          <strong>Upload {shape}</strong>
          <span>JPEG, PNG or WebP · Max 4 MB</span>
        </label>
      )}
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        disabled={uploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onUpload(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
