
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  LoaderCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { apiRequest } from "../../src/api/client";
import { useAuth } from "../../src/context/AuthContext";

type Placement = "HERO" | "COMMUNITY_BELT";

type MediaAsset = {
  id: string;
  filename: string;
  url: string;
  mimeType: string;
  size: number | null;
  altText: string | null;
  type: "IMAGE" | "DOCUMENT" | "OTHER";
};

type HomepageSlide = {
  id: string;
  placement: Placement;
  sortOrder: number;
  isActive: boolean;
  mediaAssetId: string;
  mediaAsset: MediaAsset;
  createdAt: string;
  updatedAt: string;
};

type HomepageResponse = {
  status: string;
  data: {
    hero: HomepageSlide[];
    communityBelt: HomepageSlide[];
  };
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

type SlideResponse = {
  status: string;
  message?: string;
  data: HomepageSlide;
};

const PAGE_SIZE = 100;

const SECTIONS: {
  placement: Placement;
  title: string;
  description: string;
}[] = [
  {
    placement: "HERO",
    title: "Hero slideshow",
    description:
      "Large background photographs displayed at the top of the homepage.",
  },
  {
    placement: "COMMUNITY_BELT",
    title: "Community image belt",
    description:
      "The continuous strip of community photographs below the hero section.",
  },
];

function formatFileSize(size: number | null): string {
  if (size === null) return "Unknown size";
  if (size < 1024) return `${size} B`;

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export default function HomepageMediaManagerPage() {
  const { hasPermission } = useAuth();

  const canManage = hasPermission("media.update");

  const [heroSlides, setHeroSlides] = useState<HomepageSlide[]>([]);
  const [beltSlides, setBeltSlides] = useState<HomepageSlide[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);

  const [activePlacement, setActivePlacement] =
    useState<Placement>("HERO");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingAssets, setIsLoadingAssets] = useState(false);
  const [isAdding, setIsAdding] = useState<string | null>(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showImagePicker, setShowImagePicker] = useState(false);

  const currentSlides =
    activePlacement === "HERO" ? heroSlides : beltSlides;

  const assignedAssetIds = useMemo(
    () => new Set(currentSlides.map((slide) => slide.mediaAssetId)),
    [currentSlides]
  );

  const loadHomepage = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const response = await apiRequest<HomepageResponse>(
        "/admin/homepage"
      );

      setHeroSlides(response.data.hero);
      setBeltSlides(response.data.communityBelt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load homepage images."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadAssets = useCallback(async () => {
    setIsLoadingAssets(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: "1",
        limit: String(PAGE_SIZE),
      });

      if (search) {
        params.set("search", search);
      }

      const response = await apiRequest<MediaResponse>(
        `/admin/media?${params.toString()}`
      );

      setAssets(
        response.data.assets.filter(
          (asset) => asset.type === "IMAGE"
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load Media Library images."
      );
    } finally {
      setIsLoadingAssets(false);
    }
  }, [search]);

  useEffect(() => {
    void loadHomepage();
  }, [loadHomepage]);

  useEffect(() => {
    if (showImagePicker) {
      void loadAssets();
    }
  }, [showImagePicker, loadAssets]);

  function updateSectionSlides(
    placement: Placement,
    slides: HomepageSlide[]
  ) {
    if (placement === "HERO") {
      setHeroSlides(slides);
    } else {
      setBeltSlides(slides);
    }
  }

  async function addSlide(asset: MediaAsset) {
    if (assignedAssetIds.has(asset.id)) return;

    setIsAdding(asset.id);
    setError("");
    setNotice("");

    try {
      const response = await apiRequest<SlideResponse>(
        "/admin/homepage/slides",
        {
          method: "POST",
          body: JSON.stringify({
            mediaAssetId: asset.id,
            placement: activePlacement,
          }),
        }
      );

      updateSectionSlides(
        activePlacement,
        [...currentSlides, response.data]
      );

      setNotice(`${asset.filename} was added successfully.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to add this image."
      );
    } finally {
      setIsAdding(null);
    }
  }

  async function toggleSlide(slide: HomepageSlide) {
    setError("");
    setNotice("");

    try {
      const response = await apiRequest<SlideResponse>(
        `/admin/homepage/slides/${encodeURIComponent(slide.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            isActive: !slide.isActive,
          }),
        }
      );

      updateSectionSlides(
        slide.placement,
        currentSlides.map((item) =>
          item.id === slide.id ? response.data : item
        )
      );

      setNotice(
        response.data.isActive
          ? "Homepage image activated."
          : "Homepage image deactivated."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update this image."
      );
    }
  }

  async function removeSlide(slide: HomepageSlide) {
    const confirmed = window.confirm(
      `Remove "${slide.mediaAsset.filename}" from this homepage section?\n\nThe original image will remain in the Media Library.`
    );

    if (!confirmed) return;

    setError("");
    setNotice("");

    try {
      await apiRequest(
        `/admin/homepage/slides/${encodeURIComponent(slide.id)}`,
        {
          method: "DELETE",
        }
      );

      updateSectionSlides(
        slide.placement,
        currentSlides.filter((item) => item.id !== slide.id)
      );

      setNotice("Image removed from this homepage section.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove this image."
      );
    }
  }

  function moveSlide(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;

    if (
      targetIndex < 0 ||
      targetIndex >= currentSlides.length
    ) {
      return;
    }

    const reordered = [...currentSlides];

    [reordered[index], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[index],
    ];

    updateSectionSlides(activePlacement, reordered);
    setNotice("Order changed. Remember to save your changes.");
  }

  async function saveOrder() {
    setIsSavingOrder(true);
    setError("");
    setNotice("");

    try {
      await apiRequest(
        "/admin/homepage/reorder",
        {
          method: "PUT",
          body: JSON.stringify({
            placement: activePlacement,
            slideIds: currentSlides.map((slide) => slide.id),
          }),
        }
      );

      await loadHomepage();
      setNotice("Homepage image order saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save image order."
      );
    } finally {
      setIsSavingOrder(false);
    }
  }

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchInput.trim());
  }

  const activeCount = currentSlides.filter(
    (slide) => slide.isActive
  ).length;

  if (!canManage) {
    return (
      <section className="homepage-media-manager">
        <div className="homepage-media-message error">
          <AlertCircle size={19} />
          You do not have permission to manage homepage images.
        </div>
      </section>
    );
  }

  return (
    <section className="homepage-media-manager">
      <header className="homepage-media-header">
        <div>
          <span className="homepage-media-eyebrow">
            WEBSITE PRESENTATION
          </span>

          <h1>Homepage media</h1>

          <p>
            Manage the photographs displayed across the LourierPark
            homepage. Select existing images from your Media Library
            and arrange them without uploading duplicates.
          </p>
        </div>

        <button
          type="button"
          className="homepage-media-secondary"
          onClick={() => void loadHomepage()}
          disabled={isLoading}
        >
          {isLoading ? (
            <LoaderCircle className="homepage-media-spin" size={17} />
          ) : (
            <RefreshCw size={17} />
          )}
          Refresh
        </button>
      </header>

      {error && (
        <div className="homepage-media-message error" role="alert">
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
        <div className="homepage-media-message success" role="status">
          <Check size={18} />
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

      <div className="homepage-media-tabs">
        {SECTIONS.map((section) => {
          const slides =
            section.placement === "HERO"
              ? heroSlides
              : beltSlides;

          const isActive =
            activePlacement === section.placement;

          return (
            <button
              key={section.placement}
              type="button"
              className={
                isActive
                  ? "homepage-media-tab active"
                  : "homepage-media-tab"
              }
              onClick={() => {
                setActivePlacement(section.placement);
                setShowImagePicker(false);
                setError("");
                setNotice("");
              }}
            >
              <span>{section.title}</span>
              <strong>{slides.length}</strong>
            </button>
          );
        })}
      </div>

      {SECTIONS.map((section) => {
        if (section.placement !== activePlacement) return null;

        return (
          <div
            className="homepage-media-section"
            key={section.placement}
          >
            <div className="homepage-media-section-heading">
              <div>
                <h2>{section.title}</h2>
                <p>{section.description}</p>
              </div>

              <div className="homepage-media-section-stats">
                <span>
                  {currentSlides.length}{" "}
                  {currentSlides.length === 1 ? "image" : "images"}
                </span>
                <span>{activeCount} active</span>
              </div>
            </div>

            <div className="homepage-media-toolbar">
              <button
                type="button"
                className="homepage-media-primary"
                onClick={() => {
                  setShowImagePicker((current) => !current);
                  setError("");
                }}
              >
                {showImagePicker ? (
                  <X size={17} />
                ) : (
                  <Plus size={17} />
                )}
                {showImagePicker
                  ? "Close image selector"
                  : "Add from Media Library"}
              </button>

              <button
                type="button"
                className="homepage-media-secondary"
                onClick={() => void saveOrder()}
                disabled={
                  isSavingOrder ||
                  isLoading ||
                  currentSlides.length < 2
                }
              >
                {isSavingOrder ? (
                  <LoaderCircle
                    className="homepage-media-spin"
                    size={17}
                  />
                ) : (
                  <Save size={17} />
                )}
                Save order
              </button>
            </div>

            {showImagePicker && (
              <div className="homepage-media-picker">
                <div className="homepage-media-picker-heading">
                  <div>
                    <h3>Select an image</h3>
                    <p>
                      Images already assigned to this section are
                      clearly marked below.
                    </p>
                  </div>

                  <div className="homepage-media-picker-summary">
                    <span>
                      <Check size={14} />
                      {assignedAssetIds.size} already assigned
                    </span>
                  </div>
                </div>

                <form
                  className="homepage-media-search"
                  onSubmit={handleSearch}
                >
                  <Search size={18} />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(event) =>
                      setSearchInput(event.target.value)
                    }
                    placeholder="Search filenames and alt text..."
                    aria-label="Search Media Library"
                  />
                  <button type="submit">Search</button>
                </form>

                {isLoadingAssets ? (
                  <div className="homepage-media-loading">
                    <LoaderCircle
                      className="homepage-media-spin"
                      size={26}
                    />
                    Loading Media Library...
                  </div>
                ) : assets.length === 0 ? (
                  <div className="homepage-media-empty">
                    No images found. Upload images in Gallery &amp;
                    media first.
                  </div>
                ) : (
                  <div className="homepage-media-asset-grid">
                    {assets.map((asset) => {
                      const alreadyAdded =
                        assignedAssetIds.has(asset.id);

                      const isCurrentlyAdding =
                        isAdding === asset.id;

                      return (
                        <article
                          className={[
                            "homepage-media-asset",
                            alreadyAdded ? "already-added" : "",
                            isCurrentlyAdding ? "adding" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          key={asset.id}
                        >
                          <div className="homepage-media-asset-preview">
                            <img
                              src={asset.url}
                              alt={asset.altText || asset.filename}
                              loading="lazy"
                            />

                            {alreadyAdded && (
                              <span className="homepage-media-assigned-badge">
                                <Check size={14} />
                                Already in this section
                              </span>
                            )}

                            {!alreadyAdded && (
                              <span className="homepage-media-available-badge">
                                Available
                              </span>
                            )}
                          </div>

                          <div className="homepage-media-asset-copy">
                            <strong title={asset.filename}>
                              {asset.filename}
                            </strong>

                            <span>{formatFileSize(asset.size)}</span>

                            <button
                              type="button"
                              className={
                                alreadyAdded
                                  ? "homepage-media-add-button added"
                                  : "homepage-media-add-button"
                              }
                              disabled={
                                alreadyAdded || isCurrentlyAdding
                              }
                              onClick={() => void addSlide(asset)}
                            >
                              {isCurrentlyAdding ? (
                                <>
                                  <LoaderCircle
                                    className="homepage-media-spin"
                                    size={15}
                                  />
                                  Adding image...
                                </>
                              ) : alreadyAdded ? (
                                <>
                                  <Check size={15} />
                                  Already added
                                </>
                              ) : (
                                <>
                                  <ImagePlus size={15} />
                                  Add image
                                </>
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                <p className="homepage-media-picker-note">
                  Showing up to {PAGE_SIZE} images from the Media
                  Library. Search to find a specific image.
                </p>
              </div>
            )}

            {isLoading ? (
              <div className="homepage-media-loading">
                <LoaderCircle
                  className="homepage-media-spin"
                  size={30}
                />
                Loading homepage configuration...
              </div>
            ) : currentSlides.length === 0 ? (
              <div className="homepage-media-empty">
                <ImagePlus size={35} />
                <h3>No images assigned yet</h3>
                <p>
                  Add photographs from your Media Library to start
                  building this section.
                </p>
                <button
                  type="button"
                  className="homepage-media-primary"
                  onClick={() => setShowImagePicker(true)}
                >
                  <Plus size={17} />
                  Choose images
                </button>
              </div>
            ) : (
              <div className="homepage-media-slide-list">
                {currentSlides.map((slide, index) => (
                  <article
                    className={`homepage-media-slide ${
                      slide.isActive ? "" : "inactive"
                    }`}
                    key={slide.id}
                  >
                    <div className="homepage-media-slide-number">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <img
                      className="homepage-media-slide-image"
                      src={slide.mediaAsset.url}
                      alt={
                        slide.mediaAsset.altText ||
                        slide.mediaAsset.filename
                      }
                      loading="lazy"
                    />

                    <div className="homepage-media-slide-details">
                      <strong>{slide.mediaAsset.filename}</strong>
                      <span>
                        {slide.mediaAsset.mimeType} ·{" "}
                        {formatFileSize(slide.mediaAsset.size)}
                      </span>

                      <span
                        className={
                          slide.isActive
                            ? "homepage-media-status active"
                            : "homepage-media-status inactive"
                        }
                      >
                        {slide.isActive ? "Active" : "Hidden"}
                      </span>
                    </div>

                    <div className="homepage-media-slide-actions">
                      <button
                        type="button"
                        onClick={() => moveSlide(index, -1)}
                        disabled={index === 0}
                        aria-label="Move image up"
                        title="Move up"
                      >
                        <ArrowUp size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => moveSlide(index, 1)}
                        disabled={
                          index === currentSlides.length - 1
                        }
                        aria-label="Move image down"
                        title="Move down"
                      >
                        <ArrowDown size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => void toggleSlide(slide)}
                        aria-label={
                          slide.isActive
                            ? "Hide image"
                            : "Activate image"
                        }
                        title={
                          slide.isActive
                            ? "Hide image"
                            : "Activate image"
                        }
                      >
                        {slide.isActive ? (
                          <EyeOff size={17} />
                        ) : (
                          <Eye size={17} />
                        )}
                      </button>

                      <button
                        type="button"
                        className="danger"
                        onClick={() => void removeSlide(slide)}
                        aria-label="Remove image from homepage"
                        title="Remove from homepage"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="homepage-media-footer-note">
              <AlertCircle size={16} />
              Changes to visibility take effect immediately. Reordering
              takes effect after you select Save order. Removing an
              image here does not delete the original Media Library
              asset.
            </div>
          </div>
        );
      })}
    </section>
  );
}
