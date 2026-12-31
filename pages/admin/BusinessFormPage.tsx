
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Save,
  Store,
  ImagePlus,
  Upload,
  X,
  Clock3,
  Phone,
  MapPin,
  Globe,
  Layers3,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Plus,
  Trash2,
  Instagram,
  Facebook,
  Eye,
  Star,
} from "lucide-react";
import { apiRequest, apiUploadBinary } from "../../src/api/client";
import "./BusinessFormPage.css";

type BusinessStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "UNPUBLISHED"
  | "ARCHIVED";

interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
}

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface BusinessImage {
  id?: string;
  url: string;
  altText: string;
}

interface BusinessHour {
  day: number;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
}

interface BusinessRecord {
  id: string;
  name: string;
  tagline: string | null;
  description: string;
  categoryId: string;
  logo: string | null;
  coverImage: string | null;
  services: string[];
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  facebook: string | null;
  instagram: string | null;
  status: BusinessStatus;
  isFeatured: boolean;
  images: BusinessImage[];
  hours: BusinessHour[];
}

interface BusinessFormState {
  name: string;
  tagline: string;
  description: string;
  categoryId: string;
  logo: string;
  coverImage: string;
  services: string[];
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  address: string;
  facebook: string;
  instagram: string;
  status: BusinessStatus;
  isFeatured: boolean;
  images: BusinessImage[];
  hours: BusinessHour[];
}

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const createDefaultHours = (): BusinessHour[] =>
  DAYS.map((_, day) => ({
    day,
    opensAt: "08:00",
    closesAt: "17:00",
    isClosed: day === 6,
  }));

const emptyForm: BusinessFormState = {
  name: "",
  tagline: "",
  description: "",
  categoryId: "",
  logo: "",
  coverImage: "",
  services: [],
  phone: "",
  whatsapp: "",
  email: "",
  website: "",
  address: "",
  facebook: "",
  instagram: "",
  status: "DRAFT",
  isFeatured: false,
  images: [],
  hours: createDefaultHours(),
};

const getErrorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";

const normalizeUrl = (value: string) => {
  const trimmed = value.trim();

  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  return `https://${trimmed}`;
};

export default function BusinessFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const isEditing = Boolean(id);

  const [form, setForm] = useState<BusinessFormState>(emptyForm);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [serviceInput, setServiceInput] = useState("");

  const updateField = <K extends keyof BusinessFormState>(
    field: K,
    value: BusinessFormState[K]
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const loadCategories = useCallback(async () => {
    const response = await apiRequest<ApiResponse<Category[]>>(
      "/admin/businesses/categories"
    );

    setCategories(response.data ?? []);
  }, []);

  const loadBusiness = useCallback(async () => {
    if (!id) return;

    const response = await apiRequest<ApiResponse<BusinessRecord>>(
      `/admin/businesses/${id}`
    );

    const business = response.data;

    const savedHours = createDefaultHours().map((defaultHour) => {
      const existing = business.hours?.find(
        (hour) => hour.day === defaultHour.day
      );

      return existing
        ? {
            day: existing.day,
            opensAt: existing.opensAt,
            closesAt: existing.closesAt,
            isClosed: existing.isClosed,
          }
        : defaultHour;
    });

    setForm({
      name: business.name ?? "",
      tagline: business.tagline ?? "",
      description: business.description ?? "",
      categoryId: business.categoryId ?? "",
      logo: business.logo ?? "",
      coverImage: business.coverImage ?? "",
      services: business.services ?? [],
      phone: business.phone ?? "",
      whatsapp: business.whatsapp ?? "",
      email: business.email ?? "",
      website: business.website ?? "",
      address: business.address ?? "",
      facebook: business.facebook ?? "",
      instagram: business.instagram ?? "",
      status: business.status ?? "DRAFT",
      isFeatured: business.isFeatured ?? false,
      images: (business.images ?? []).map((image) => ({
        id: image.id,
        url: image.url,
        altText: image.altText ?? "",
      })),
      hours: savedHours,
    });
  }, [id]);

  useEffect(() => {
    const initialize = async () => {
      try {
        setError("");
        await loadCategories();

        if (isEditing) {
          await loadBusiness();
        }
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    void initialize();
  }, [isEditing, loadCategories, loadBusiness]);

  const uploadImage = async (file: File): Promise<string> => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      throw new Error("Only JPEG, PNG and WebP images are supported.");
    }

    if (file.size > 4 * 1024 * 1024) {
      throw new Error("Each image must be 4 MB or smaller.");
    }

    const response = await apiUploadBinary<
      ApiResponse<{
        url: string;
        pathname: string;
        filename: string;
        mimeType: string;
        size: number;
      }>
    >("/admin/businesses/images/upload", file);

    return response.data.url;
  };

  const handleSingleImageUpload = async (
    file: File,
    field: "logo" | "coverImage"
  ) => {
    try {
      setUploading(true);
      setError("");
      setUploadMessage(`Uploading ${field === "logo" ? "logo" : "cover image"}...`);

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

  const handleGalleryUpload = async (files: FileList | null) => {
    if (!files?.length) return;

    const selectedFiles = Array.from(files);

    if (form.images.length + selectedFiles.length > 30) {
      setError("A business can have a maximum of 30 gallery images.");
      return;
    }

    try {
      setUploading(true);
      setError("");
      setUploadMessage(`Uploading ${selectedFiles.length} image(s)...`);

      const uploadedImages: BusinessImage[] = [];

      for (const file of selectedFiles) {
        const url = await uploadImage(file);

        uploadedImages.push({
          url,
          altText: "",
        });
      }

      setForm((current) => ({
        ...current,
        images: [...current.images, ...uploadedImages],
      }));

      setUploadMessage(
        `${uploadedImages.length} gallery image(s) uploaded successfully.`
      );
    } catch (err) {
      setError(getErrorMessage(err));
      setUploadMessage("");
    } finally {
      setUploading(false);
    }
  };

  const addService = () => {
    const value = serviceInput.trim();

    if (!value) return;

    if (form.services.length >= 50) {
      setError("You can add a maximum of 50 services.");
      return;
    }

    if (value.length > 150) {
      setError("Each service must be 150 characters or fewer.");
      return;
    }

    if (
      form.services.some(
        (service) => service.toLowerCase() === value.toLowerCase()
      )
    ) {
      setError("That service has already been added.");
      return;
    }

    updateField("services", [...form.services, value]);
    setServiceInput("");
    setError("");
  };

  const removeService = (index: number) => {
    updateField(
      "services",
      form.services.filter((_, currentIndex) => currentIndex !== index)
    );
  };

  const updateHour = (
    day: number,
    field: keyof BusinessHour,
    value: string | boolean | null
  ) => {
    setForm((current) => ({
      ...current,
      hours: current.hours.map((hour) =>
        hour.day === day
          ? {
              ...hour,
              [field]: value,
              ...(field === "isClosed" && value === true
                ? { opensAt: null, closesAt: null }
                : field === "isClosed" && value === false
                  ? { opensAt: "08:00", closesAt: "17:00" }
                  : {}),
            }
          : hour
      ),
    }));
  };

  const updateImageAltText = (index: number, altText: string) => {
    setForm((current) => ({
      ...current,
      images: current.images.map((image, imageIndex) =>
        imageIndex === index ? { ...image, altText } : image
      ),
    }));
  };

  const removeGalleryImage = (index: number) => {
    updateField(
      "images",
      form.images.filter((_, imageIndex) => imageIndex !== index)
    );
  };

  const validateForm = () => {
    if (!form.name.trim()) return "Business name is required.";

    if (form.name.trim().length > 180) {
      return "Business name cannot exceed 180 characters.";
    }

    if (!form.description.trim()) {
      return "Business description is required.";
    }

    if (!form.categoryId) {
      return "Please select a business category.";
    }

    if (form.tagline.length > 250) {
      return "Tagline cannot exceed 250 characters.";
    }

    if (form.phone.length > 40 || form.whatsapp.length > 40) {
      return "Phone and WhatsApp numbers cannot exceed 40 characters.";
    }

    if (form.address.length > 500) {
      return "Address cannot exceed 500 characters.";
    }

    if (form.email.trim()) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(form.email.trim())) {
        return "Please enter a valid email address.";
      }
    }

    for (const [label, value] of [
      ["Website", form.website],
      ["Facebook", form.facebook],
      ["Instagram", form.instagram],
    ]) {
      if (!value.trim()) continue;

      try {
        const url = new URL(normalizeUrl(value));

        if (!["http:", "https:"].includes(url.protocol)) {
          return `${label} must be a valid HTTP or HTTPS URL.`;
        }
      } catch {
        return `${label} must be a valid URL.`;
      }
    }

    for (const hour of form.hours) {
      if (
        !hour.isClosed &&
        (!hour.opensAt || !hour.closesAt)
      ) {
        return `Please provide opening and closing times for ${DAYS[hour.day]}.`;
      }
    }

    return "";
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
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
        tagline: form.tagline.trim() || null,
        description: form.description.trim(),
        categoryId: form.categoryId,
        logo: form.logo || null,
        coverImage: form.coverImage || null,
        services: form.services,
        phone: form.phone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        email: form.email.trim().toLowerCase() || null,
        website: normalizeUrl(form.website) || null,
        address: form.address.trim() || null,
        facebook: normalizeUrl(form.facebook) || null,
        instagram: normalizeUrl(form.instagram) || null,
        images: form.images.map((image) => ({
          url: image.url,
          altText: image.altText.trim() || null,
        })),
        hours: form.hours.map((hour) => ({
          day: hour.day,
          opensAt: hour.isClosed ? null : hour.opensAt,
          closesAt: hour.isClosed ? null : hour.closesAt,
          isClosed: hour.isClosed,
        })),
      };

      if (isEditing && id) {
        await apiRequest<ApiResponse<BusinessRecord>>(
          `/admin/businesses/${id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

        // Publication status uses its own endpoint.
        if (form.status !== initialStatus.current) {
          await apiRequest<ApiResponse<BusinessRecord>>(
            `/admin/businesses/${id}/status`,
            {
              method: "PATCH",
              body: JSON.stringify({ status: form.status }),
            }
          );
        }

        // Featured status also uses its own endpoint.
        if (form.isFeatured !== initialFeatured.current) {
          await apiRequest<ApiResponse<BusinessRecord>>(
            `/admin/businesses/${id}/feature`,
            {
              method: "PATCH",
              body: JSON.stringify({
                isFeatured: form.isFeatured,
              }),
            }
          );
        }

        setSuccess("Business updated successfully.");
      } else {
        await apiRequest<ApiResponse<BusinessRecord>>(
          "/admin/businesses",
          {
            method: "POST",
            body: JSON.stringify({
              ...payload,
              status: form.status,
              isFeatured: false,
            }),
          }
        );

        setSuccess("Business created successfully.");
      }

      window.setTimeout(() => {
        navigate("/admin/businesses");
      }, 700);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // Original values are retained to determine whether the dedicated
  // status and featured endpoints need to be called during an edit.
  const initialStatus = useInitialValue(form.status);
  const initialFeatured = useInitialValue(form.isFeatured);

  if (loading) {
    return (
      <main className="business-form-page">
        <div className="business-form-loading">
          <LoaderCircle size={25} className="business-form-spin" />
          <span>Loading business information...</span>
        </div>
      </main>
    );
  }

  return (
    <main className="business-form-page">
      <header className="business-form-header">
        <div>
          <button
            type="button"
            className="business-form-back"
            onClick={() => navigate("/admin/businesses")}
          >
            <ArrowLeft size={16} />
            Back to businesses
          </button>

          <div className="business-form-title-row">
            <div className="business-form-title-icon">
              <Store size={23} />
            </div>

            <div>
              <h1>{isEditing ? "Edit business" : "Add a business"}</h1>
              <p>
                {isEditing
                  ? "Update the business listing and its directory information."
                  : "Create a new listing for the LourierPark community directory."}
              </p>
            </div>
          </div>
        </div>

        {isEditing && (
          <span className={`business-form-status business-form-status--${form.status.toLowerCase()}`}>
            {form.status.replace("_", " ")}
          </span>
        )}
      </header>

      {error && (
        <div className="business-form-alert business-form-alert--error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="business-form-alert business-form-alert--success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}

      {uploadMessage && (
        <div className="business-form-upload-message">
          {uploading && (
            <LoaderCircle size={15} className="business-form-spin" />
          )}
          {!uploading && <CheckCircle2 size={15} />}
          {uploadMessage}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="business-form-layout">
          <div className="business-form-main">
            <section className="business-form-card">
              <div className="business-form-section-heading">
                <div className="business-form-section-icon">
                  <Store size={18} />
                </div>
                <div>
                  <h2>Business information</h2>
                  <p>The essential information displayed in the directory.</p>
                </div>
              </div>

              <div className="business-form-fields">
                <label className="business-form-field">
                  <span>Business name <b>*</b></span>
                  <input
                    value={form.name}
                    onChange={(event) =>
                      updateField("name", event.target.value)
                    }
                    maxLength={180}
                    placeholder="e.g. LourierPark Family Butchery"
                    required
                  />
                  <small>Maximum 180 characters.</small>
                </label>

                <label className="business-form-field">
                  <span>Tagline</span>
                  <input
                    value={form.tagline}
                    onChange={(event) =>
                      updateField("tagline", event.target.value)
                    }
                    maxLength={250}
                    placeholder="A short description of the business"
                  />
                </label>

                <label className="business-form-field">
                  <span>Business category <b>*</b></span>
                  <select
                    value={form.categoryId}
                    onChange={(event) =>
                      updateField("categoryId", event.target.value)
                    }
                    required
                  >
                    <option value="">Select a category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  {categories.length === 0 && (
                    <small>
                      No categories available. Create a category first.
                    </small>
                  )}
                </label>

                <label className="business-form-field business-form-field--full">
                  <span>Business description <b>*</b></span>
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      updateField("description", event.target.value)
                    }
                    rows={6}
                    placeholder="Describe the business, what it offers and what residents should know..."
                    required
                  />
                </label>
              </div>
            </section>

            <section className="business-form-card">
              <div className="business-form-section-heading">
                <div className="business-form-section-icon">
                  <ImagePlus size={18} />
                </div>
                <div>
                  <h2>Branding and images</h2>
                  <p>
                    Upload the business logo, cover image and gallery photos.
                  </p>
                </div>
              </div>

              <div className="business-form-image-grid">
                <ImageUploadField
                  title="Business logo"
                  description="Square logo or brand image"
                  imageUrl={form.logo}
                  uploading={uploading}
                  onUpload={(file) =>
                    void handleSingleImageUpload(file, "logo")
                  }
                  onRemove={() => updateField("logo", "")}
                  inputId="business-logo-upload"
                  shape="logo"
                />

                <ImageUploadField
                  title="Cover image"
                  description="Wide image for the business profile"
                  imageUrl={form.coverImage}
                  uploading={uploading}
                  onUpload={(file) =>
                    void handleSingleImageUpload(file, "coverImage")
                  }
                  onRemove={() => updateField("coverImage", "")}
                  inputId="business-cover-upload"
                  shape="cover"
                />
              </div>

              <div className="business-form-gallery-heading">
                <div>
                  <h3>Business gallery</h3>
                  <p>
                    Add up to 30 images. JPEG, PNG and WebP, maximum 4 MB each.
                  </p>
                </div>

                <label
                  className={`business-form-upload-button ${uploading ? "is-disabled" : ""}`}
                >
                  <Plus size={15} />
                  Add images
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploading}
                    onChange={(event) => {
                      void handleGalleryUpload(event.target.files);
                      event.target.value = "";
                    }}
                  />
                </label>
              </div>

              {form.images.length > 0 ? (
                <div className="business-form-gallery">
                  {form.images.map((image, index) => (
                    <div
                      className="business-form-gallery-item"
                      key={image.id ?? `${image.url}-${index}`}
                    >
                      <img src={image.url} alt={image.altText || ""} />
                      <button
                        type="button"
                        className="business-form-gallery-remove"
                        onClick={() => removeGalleryImage(index)}
                        aria-label="Remove gallery image"
                      >
                        <X size={15} />
                      </button>
                      <input
                        value={image.altText}
                        onChange={(event) =>
                          updateImageAltText(index, event.target.value)
                        }
                        placeholder="Image description (optional)"
                        maxLength={500}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="business-form-gallery-empty">
                  <ImagePlus size={25} />
                  <strong>No gallery images added</strong>
                  <span>Upload photos to showcase the business.</span>
                </div>
              )}
            </section>

            <section className="business-form-card">
              <div className="business-form-section-heading">
                <div className="business-form-section-icon">
                  <Phone size={18} />
                </div>
                <div>
                  <h2>Contact information</h2>
                  <p>How residents can get in touch with the business.</p>
                </div>
              </div>

              <div className="business-form-fields">
                <FormField
                  label="Telephone number"
                  placeholder="e.g. 051 123 4567"
                  value={form.phone}
                  onChange={(value) => updateField("phone", value)}
                  maxLength={40}
                />

                <FormField
                  label="WhatsApp number"
                  placeholder="e.g. +27 82 123 4567"
                  value={form.whatsapp}
                  onChange={(value) => updateField("whatsapp", value)}
                  maxLength={40}
                />

                <FormField
                  label="Business email"
                  placeholder="info@example.co.za"
                  type="email"
                  value={form.email}
                  onChange={(value) => updateField("email", value)}
                  maxLength={254}
                />

                <FormField
                  label="Website"
                  placeholder="https://example.co.za"
                  value={form.website}
                  onChange={(value) => updateField("website", value)}
                  maxLength={2048}
                />
              </div>
            </section>

            <section className="business-form-card">
              <div className="business-form-section-heading">
                <div className="business-form-section-icon">
                  <MapPin size={18} />
                </div>
                <div>
                  <h2>Location and social media</h2>
                  <p>Business address and official social media profiles.</p>
                </div>
              </div>

              <div className="business-form-fields">
                <label className="business-form-field business-form-field--full">
                  <span>Business address</span>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={form.address}
                    onChange={(event) =>
                      updateField("address", event.target.value)
                    }
                    placeholder="Street address, suburb, Bloemfontein..."
                  />
                </label>

                <FormField
                  label="Facebook page"
                  placeholder="https://facebook.com/business"
                  value={form.facebook}
                  onChange={(value) => updateField("facebook", value)}
                  maxLength={2048}
                />

                <FormField
                  label="Instagram profile"
                  placeholder="https://instagram.com/business"
                  value={form.instagram}
                  onChange={(value) => updateField("instagram", value)}
                  maxLength={2048}
                />
              </div>
            </section>

            <section className="business-form-card">
              <div className="business-form-section-heading">
                <div className="business-form-section-icon">
                  <Layers3 size={18} />
                </div>
                <div>
                  <h2>Services and offerings</h2>
                  <p>List the services or products offered by the business.</p>
                </div>
              </div>

              <div className="business-form-service-entry">
                <input
                  value={serviceInput}
                  onChange={(event) => setServiceInput(event.target.value)}
                  placeholder="Enter a service or offering..."
                  maxLength={150}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addService();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={addService}
                  disabled={!serviceInput.trim()}
                >
                  <Plus size={16} />
                  Add service
                </button>
              </div>

              {form.services.length > 0 ? (
                <div className="business-form-service-list">
                  {form.services.map((service, index) => (
                    <span key={`${service}-${index}`}>
                      {service}
                      <button
                        type="button"
                        onClick={() => removeService(index)}
                        aria-label={`Remove ${service}`}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="business-form-muted">
                  No services added yet.
                </p>
              )}
            </section>

            <section className="business-form-card">
              <div className="business-form-section-heading">
                <div className="business-form-section-icon">
                  <Clock3 size={18} />
                </div>
                <div>
                  <h2>Business hours</h2>
                  <p>Set the regular opening hours for each day.</p>
                </div>
              </div>

              <div className="business-form-hours">
                {form.hours.map((hour) => (
                  <div className="business-form-hour-row" key={hour.day}>
                    <strong>{DAYS[hour.day]}</strong>

                    <label className="business-form-closed-toggle">
                      <input
                        type="checkbox"
                        checked={hour.isClosed}
                        onChange={(event) =>
                          updateHour(
                            hour.day,
                            "isClosed",
                            event.target.checked
                          )
                        }
                      />
                      <span>Closed</span>
                    </label>

                    <div className="business-form-time-fields">
                      <input
                        type="time"
                        value={hour.opensAt ?? ""}
                        disabled={hour.isClosed}
                        onChange={(event) =>
                          updateHour(
                            hour.day,
                            "opensAt",
                            event.target.value || null
                          )
                        }
                        aria-label={`${DAYS[hour.day]} opening time`}
                      />

                      <span>to</span>

                      <input
                        type="time"
                        value={hour.closesAt ?? ""}
                        disabled={hour.isClosed}
                        onChange={(event) =>
                          updateHour(
                            hour.day,
                            "closesAt",
                            event.target.value || null
                          )
                        }
                        aria-label={`${DAYS[hour.day]} closing time`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="business-form-sidebar">
            <section className="business-form-card business-form-publish-card">
              <div className="business-form-section-heading">
                <div className="business-form-section-icon">
                  <Eye size={18} />
                </div>
                <div>
                  <h2>Publication</h2>
                  <p>Control the directory visibility.</p>
                </div>
              </div>

              <label className="business-form-field">
                <span>Publication status</span>
                <select
                  value={form.status}
                  onChange={(event) =>
                    updateField(
                      "status",
                      event.target.value as BusinessStatus
                    )
                  }
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="UNPUBLISHED">Unpublished</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </label>

              <div className="business-form-status-help">
                {form.status === "DRAFT" &&
                  "Draft listings are saved but are not visible in the public directory."}
                {form.status === "PUBLISHED" &&
                  "Published listings are available to visitors on the community website."}
                {form.status === "UNPUBLISHED" &&
                  "Unpublished listings are hidden from the public directory."}
                {form.status === "ARCHIVED" &&
                  "Archived listings are retained for administrative records."}
              </div>

              <div className="business-form-feature-option">
                <div>
                  <Star size={17} />
                  <span>
                    <strong>Featured business</strong>
                    <small>Highlight this listing in the directory.</small>
                  </span>
                </div>

                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(event) =>
                    updateField("isFeatured", event.target.checked)
                  }
                />
              </div>

              <div className="business-form-publish-note">
                <AlertCircle size={16} />
                <span>
                  Your administrator permissions determine whether you can
                  publish or feature this business.
                </span>
              </div>
            </section>

            <section className="business-form-card business-form-checklist">
              <h3>Listing checklist</h3>
              <ChecklistItem
                complete={Boolean(form.name.trim())}
                label="Business name provided"
              />
              <ChecklistItem
                complete={Boolean(form.description.trim())}
                label="Description provided"
              />
              <ChecklistItem
                complete={Boolean(form.categoryId)}
                label="Category selected"
              />
              <ChecklistItem
                complete={Boolean(form.phone || form.whatsapp || form.email)}
                label="Contact information added"
              />
              <ChecklistItem
                complete={Boolean(form.logo || form.coverImage || form.images.length)}
                label="Business images added"
              />
            </section>
          </aside>
        </div>

        <div className="business-form-footer">
          <button
            type="button"
            className="business-form-cancel"
            onClick={() => navigate("/admin/businesses")}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="business-form-save"
            disabled={saving || uploading}
          >
            {saving ? (
              <LoaderCircle size={17} className="business-form-spin" />
            ) : (
              <Save size={17} />
            )}
            {saving
              ? "Saving business..."
              : isEditing
                ? "Save changes"
                : "Create business"}
          </button>
        </div>
      </form>
    </main>
  );
}

function useInitialValue<T>(value: T) {
  const [initialValue] = useState(value);
  return { current: initialValue };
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
    <label className="business-form-field">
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
    <div className="business-form-checklist-item">
      <CheckCircle2
        size={16}
        className={complete ? "is-complete" : ""}
      />
      <span>{label}</span>
    </div>
  );
}

function ImageUploadField({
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
    <div className="business-form-image-field">
      <div className="business-form-image-field-heading">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>

      {imageUrl ? (
        <div className={`business-form-image-preview business-form-image-preview--${shape}`}>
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
          className={`business-form-image-drop business-form-image-drop--${shape} ${uploading ? "is-disabled" : ""}`}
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
