
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileImage,
  ImagePlus,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";

import { apiRequest, apiUploadBinary } from "../../src/api/client";
import { useAuth } from "../../src/context/AuthContext";

type MediaAsset = {
  id: string;
  filename: string;
  url: string;
  mimeType: string;
  type: "IMAGE" | "DOCUMENT" | "OTHER";
  size: number | null;
  altText: string | null;
  uploadedBy?: {
    id: string;
    name: string;
    email: string;
  } | null;
  createdAt: string;
};

type MediaResponse = {
  status: string;
  data: {
    assets: MediaAsset[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
};

type UploadResponse = {
  status: string;
  data: {
    id: string;
    url: string;
    pathname: string;
    filename: string;
    mimeType: string;
    size: number;
    createdAt: string;
  };
};

type UpdateResponse = {
  status: string;
  data: MediaAsset;
};

const PAGE_SIZE = 24;
const MAX_FILE_SIZE = 4 * 1024 * 1024;

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

function formatFileSize(size: number | null): string {
  if (size === null) return "Unknown size";

  if (size < 1024) return `${size} B`;

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export default function MediaLibraryPage() {
  const { hasPermission } = useAuth();

  const canUpload = hasPermission("media.upload");
  const canUpdate = hasPermission("media.update");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [selectedAsset, setSelectedAsset] =
    useState<MediaAsset | null>(null);

  const [filename, setFilename] = useState("");
  const [altText, setAltText] = useState("");

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadAssets = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });

      if (search) {
        params.set("search", search);
      }

      const response = await apiRequest<MediaResponse>(
        `/admin/media?${params.toString()}`
      );

      setAssets(response.data.assets);
      setTotal(response.data.pagination.total);
      setTotalPages(response.data.pagination.totalPages);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the media library."
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const imageCount = useMemo(
    () => assets.filter((asset) => asset.type === "IMAGE").length,
    [assets]
  );

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function openEditor(asset: MediaAsset) {
    setSelectedAsset(asset);
    setFilename(asset.filename);
    setAltText(asset.altText ?? "");
    setError("");
    setNotice("");
  }

  function closeEditor() {
    setSelectedAsset(null);
    setFilename("");
    setAltText("");
  }

  async function handleUpload(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    setError("");
    setNotice("");

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Only JPEG, PNG and WebP images are supported.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Images must be 4 MB or smaller.");
      return;
    }

    setIsUploading(true);

    try {
      await apiUploadBinary<UploadResponse>(
        "/admin/media/upload",
        file
      );

      setNotice(`${file.name} was uploaded successfully.`);
      setPage(1);
      setSearch("");
      setSearchInput("");

      await loadAssets();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The image could not be uploaded."
      );
    } finally {
      setIsUploading(false);
    }
  }

  async function saveChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedAsset) return;

    if (!filename.trim()) {
      setError("Filename cannot be empty.");
      return;
    }

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await apiRequest<UpdateResponse>(
        `/admin/media/${encodeURIComponent(selectedAsset.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            filename: filename.trim(),
            altText: altText.trim() || null,
          }),
        }
      );

      setAssets((current) =>
        current.map((asset) =>
          asset.id === response.data.id
            ? response.data
            : asset
        )
      );

      setSelectedAsset(response.data);
      setNotice("Media details updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update media details."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function copyUrl(asset: MediaAsset) {
    try {
      await navigator.clipboard.writeText(asset.url);
      setCopiedId(asset.id);
      setNotice("Image URL copied to clipboard.");

      window.setTimeout(() => {
        setCopiedId((current) =>
          current === asset.id ? null : current
        );
      }, 2000);
    } catch {
      setError("Unable to copy the image URL.");
    }
  }

  return (
    <section className="media-library">
      <header className="media-library-header">
        <div>
          <div className="media-library-eyebrow">
            <ShieldCheck size={15} />
            CONTENT MANAGEMENT
          </div>

          <h1>Media Library</h1>

          <p>
            Manage the photographs and visual assets used across
            the LourierPark community website.
          </p>
        </div>

        <div className="media-library-header-actions">
          <button
            type="button"
            className="media-secondary-button"
            onClick={() => void loadAssets()}
            disabled={isLoading}
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          {canUpload && (
            <button
              type="button"
              className="media-primary-button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              {isUploading ? (
                <LoaderCircle className="media-spin" size={18} />
              ) : (
                <Upload size={18} />
              )}
              {isUploading ? "Uploading..." : "Upload image"}
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={handleUpload}
          />
        </div>
      </header>

      <div className="media-library-stats">
        <div className="media-stat-card">
          <span className="media-stat-icon">
            <FileImage size={21} />
          </span>
          <div>
            <span>Total media assets</span>
            <strong>{total}</strong>
          </div>
        </div>

        <div className="media-stat-card">
          <span className="media-stat-icon">
            <ImagePlus size={21} />
          </span>
          <div>
            <span>Images on this page</span>
            <strong>{imageCount}</strong>
          </div>
        </div>
      </div>

      <div className="media-library-toolbar">
        <form onSubmit={handleSearch} className="media-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search by filename or alt text..."
            value={searchInput}
            onChange={(event) =>
              setSearchInput(event.target.value)
            }
            aria-label="Search media"
          />

          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setPage(1);
              }}
              aria-label="Clear search"
            >
              <X size={17} />
            </button>
          )}

          <button type="submit">Search</button>
        </form>

        <span className="media-results-count">
          {total} {total === 1 ? "asset" : "assets"}
        </span>
      </div>

      {error && (
        <div className="media-message media-message-error" role="alert">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {notice && (
        <div className="media-message media-message-success" role="status">
          <Check size={18} />
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="media-library-loading">
          <LoaderCircle className="media-spin" size={32} />
          <p>Loading your media library...</p>
        </div>
      ) : assets.length === 0 ? (
        <div className="media-empty-state">
          <span>
            <ImagesPlaceholder />
          </span>

          <h2>{search ? "No matching images" : "Your library is empty"}</h2>

          <p>
            {search
              ? "Try another filename or search term."
              : "Uploaded images will appear here and can be reused across your community website."}
          </p>

          {canUpload && !search && (
            <button
              type="button"
              className="media-primary-button"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={17} />
              Upload your first image
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="media-asset-grid">
            {assets.map((asset) => (
              <article className="media-asset-card" key={asset.id}>
                <button
                  type="button"
                  className="media-asset-preview"
                  onClick={() => openEditor(asset)}
                  aria-label={`View ${asset.filename}`}
                >
                  <img
                    src={asset.url}
                    alt={asset.altText || asset.filename}
                    loading="lazy"
                  />
                </button>

                <div className="media-asset-details">
                  <strong title={asset.filename}>
                    {asset.filename}
                  </strong>

                  <span>
                    {formatFileSize(asset.size)} ·{" "}
                    {formatDate(asset.createdAt)}
                  </span>

                  <div className="media-asset-actions">
                    <button
                      type="button"
                      onClick={() => void copyUrl(asset)}
                      aria-label="Copy image URL"
                    >
                      {copiedId === asset.id ? (
                        <Check size={16} />
                      ) : (
                        <Copy size={16} />
                      )}
                      {copiedId === asset.id ? "Copied" : "Copy URL"}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditor(asset)}
                      aria-label="View image details"
                    >
                      <Pencil size={15} />
                      Details
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              className="media-pagination"
              aria-label="Media pages"
            >
              <button
                type="button"
                onClick={() => setPage((current) => current - 1)}
                disabled={page <= 1}
              >
                <ChevronLeft size={18} />
                Previous
              </button>

              <span>
                Page <strong>{page}</strong> of{" "}
                <strong>{totalPages}</strong>
              </span>

              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={page >= totalPages}
              >
                Next
                <ChevronRight size={18} />
              </button>
            </nav>
          )}
        </>
      )}

      {selectedAsset && (
        <div
          className="media-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeEditor();
            }
          }}
        >
          <section
            className="media-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="media-details-title"
          >
            <header>
              <div>
                <span>MEDIA DETAILS</span>
                <h2 id="media-details-title">Image information</h2>
              </div>

              <button
                type="button"
                onClick={closeEditor}
                aria-label="Close details"
              >
                <X size={21} />
              </button>
            </header>

            <div className="media-modal-image">
              <img
                src={selectedAsset.url}
                alt={selectedAsset.altText || selectedAsset.filename}
              />
            </div>

            <div className="media-modal-metadata">
              <div>
                <span>File type</span>
                <strong>{selectedAsset.mimeType}</strong>
              </div>

              <div>
                <span>File size</span>
                <strong>{formatFileSize(selectedAsset.size)}</strong>
              </div>

              <div>
                <span>Uploaded</span>
                <strong>{formatDate(selectedAsset.createdAt)}</strong>
              </div>

              <div>
                <span>Uploaded by</span>
                <strong>
                  {selectedAsset.uploadedBy?.name || "Unknown"}
                </strong>
              </div>
            </div>

            {canUpdate ? (
              <form onSubmit={saveChanges}>
                <label htmlFor="media-filename">Filename</label>
                <input
                  id="media-filename"
                  value={filename}
                  onChange={(event) => setFilename(event.target.value)}
                  maxLength={150}
                  required
                />

                <label htmlFor="media-alt-text">Alternative text</label>
                <textarea
                  id="media-alt-text"
                  value={altText}
                  onChange={(event) => setAltText(event.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Describe this image for accessibility..."
                />

                <button
                  type="submit"
                  className="media-primary-button media-save-button"
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <LoaderCircle className="media-spin" size={17} />
                  ) : (
                    <Check size={17} />
                  )}
                  {isSaving ? "Saving..." : "Save changes"}
                </button>
              </form>
            ) : (
              <div className="media-readonly-details">
                <span>Filename</span>
                <strong>{selectedAsset.filename}</strong>
                <span>Alternative text</span>
                <p>{selectedAsset.altText || "No alternative text provided."}</p>
              </div>
            )}

            <button
              type="button"
              className="media-copy-full-url"
              onClick={() => void copyUrl(selectedAsset)}
            >
              {copiedId === selectedAsset.id ? (
                <Check size={17} />
              ) : (
                <Copy size={17} />
              )}
              {copiedId === selectedAsset.id
                ? "URL copied"
                : "Copy full image URL"}
            </button>
          </section>
        </div>
      )}
    </section>
  );
}

function ImagesPlaceholder() {
  return <FileImage size={36} strokeWidth={1.5} />;
}
