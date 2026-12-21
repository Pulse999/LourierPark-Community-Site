
import type { Request, Response, NextFunction } from "express";
import { del, put } from "@vercel/blob";

import { prisma } from "../lib/prisma.js";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 100;

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const IMAGE_SIGNATURES: Record<string, number[]> = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47],
  "image/webp": [0x52, 0x49, 0x46, 0x46],
};

const getSafeFilename = (encodedName: string): string => {
  let originalName = "community-image";

  try {
    originalName = decodeURIComponent(encodedName);
  } catch {
    // Use the fallback filename.
  }

  const extensionIndex = originalName.lastIndexOf(".");

  if (extensionIndex > 0) {
    originalName = originalName.slice(0, extensionIndex);
  }

  const normalized = originalName.normalize("NFKD");

  let safeName = "";
  let previousWasSeparator = true;

  for (const character of normalized) {
    const code = character.charCodeAt(0);

    if (code >= 0x0300 && code <= 0x036f) {
      continue;
    }

    const isLetter =
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122);

    const isNumber = code >= 48 && code <= 57;

    const isAllowedSymbol =
      character === "_" || character === "-";

    if (isLetter || isNumber || isAllowedSymbol) {
      safeName += character;
      previousWasSeparator = false;
    } else if (!previousWasSeparator) {
      safeName += "-";
      previousWasSeparator = true;
    }

    if (safeName.length >= 70) {
      break;
    }
  }

  if (safeName.endsWith("-") || safeName.endsWith("_")) {
    safeName = safeName.slice(0, -1);
  }

  return safeName || "community-image";
};

const getAdmin = (req: Request) =>
  (req as AuthenticatedRequest).admin;

const getErrorCode = (error: unknown): string | undefined => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }

  return undefined;
};

// GET /api/admin/media
export const getMediaAssets = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const pageValue = Number(req.query.page);
    const limitValue = Number(req.query.limit);

    const page =
      Number.isInteger(pageValue) && pageValue > 0
        ? pageValue
        : 1;

    const limit =
      Number.isInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, MAX_PAGE_SIZE)
        : DEFAULT_PAGE_SIZE;

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 100)
        : "";

    const where = search
      ? {
          OR: [
            {
              filename: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              altText: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        }
      : {};

    const [assets, total] = await Promise.all([
      prisma.mediaAsset.findMany({
        where,
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          uploadedBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          homepageSlides: {
            select: {
              id: true,
              placement: true,
              isActive: true,
            },
          },
        },
      }),
      prisma.mediaAsset.count({ where }),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        assets,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/admin/media/upload
export const uploadArticleImage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  let uploadedBlobUrl: string | undefined;

  try {
    const admin = getAdmin(req);

    if (!admin) {
      res.status(401).json({
        status: "error",
        message: "Authentication required.",
      });
      return;
    }

    const contentType = (req.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    const extension = ALLOWED_TYPES[contentType];

    if (!extension) {
      res.status(415).json({
        status: "error",
        message: "Only JPEG, PNG and WebP images are supported.",
      });
      return;
    }

    const requestBody: unknown = req.body;

    if (!Buffer.isBuffer(requestBody)) {
      res.status(400).json({
        status: "error",
        message: "No valid image data was received.",
      });
      return;
    }

    const imageBuffer = Buffer.from(requestBody);

    if (imageBuffer.length === 0) {
      res.status(400).json({
        status: "error",
        message: "No image was received.",
      });
      return;
    }

    if (imageBuffer.length > MAX_IMAGE_SIZE) {
      res.status(413).json({
        status: "error",
        message: "Images must be 4 MB or smaller.",
      });
      return;
    }

    const signature = IMAGE_SIGNATURES[contentType];

    if (
      !signature ||
      !signature.every(
        (byte, index) => imageBuffer[index] === byte
      ) ||
      (
        contentType === "image/webp" &&
        imageBuffer.toString("ascii", 8, 12) !== "WEBP"
      )
    ) {
      res.status(400).json({
        status: "error",
        message: "The uploaded file is not a valid image.",
      });
      return;
    }

    const encodedName =
      req.get("x-file-name") || "community-image";

    const safeName = getSafeFilename(encodedName);
    const filename = `${safeName}.${extension}`;

    const blob = await put(
      `community-media/${filename}`,
      imageBuffer,
      {
        access: "public",
        addRandomSuffix: true,
        contentType,
      }
    );

    uploadedBlobUrl = blob.url;

    const asset = await prisma.mediaAsset.create({
      data: {
        filename,
        url: blob.url,
        mimeType: contentType,
        type: "IMAGE",
        size: imageBuffer.length,
        uploadedById: admin.id,
      },
    });

    res.status(201).json({
      status: "success",
      data: {
        id: asset.id,
        url: asset.url,
        pathname: blob.pathname,
        filename: asset.filename,
        mimeType: asset.mimeType,
        size: asset.size,
        createdAt: asset.createdAt,
      },
    });
  } catch (error) {
    if (uploadedBlobUrl) {
      try {
        await del(uploadedBlobUrl);
      } catch {
        // Preserve the original error.
      }
    }

    next(error);
  }
};

// PATCH /api/admin/media/:id
export const updateMediaAsset = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id =
      typeof req.params.id === "string"
        ? req.params.id
        : "";

    if (!id) {
      res.status(400).json({
        status: "error",
        message: "A valid media asset ID is required.",
      });
      return;
    }

    const { filename, altText } = req.body ?? {};

    const data: {
      filename?: string;
      altText?: string | null;
    } = {};

    if (filename !== undefined) {
      if (
        typeof filename !== "string" ||
        filename.trim().length === 0 ||
        filename.trim().length > 150
      ) {
        res.status(400).json({
          status: "error",
          message: "Filename must contain between 1 and 150 characters.",
        });
        return;
      }

      data.filename = filename.trim();
    }

    if (altText !== undefined) {
      if (
        altText !== null &&
        (
          typeof altText !== "string" ||
          altText.length > 500
        )
      ) {
        res.status(400).json({
          status: "error",
          message: "Alt text must be 500 characters or fewer.",
        });
        return;
      }

      data.altText =
        typeof altText === "string"
          ? altText.trim()
          : null;
    }

    if (Object.keys(data).length === 0) {
      res.status(400).json({
        status: "error",
        message: "No valid media changes were provided.",
      });
      return;
    }

    const asset = await prisma.mediaAsset.update({
      where: { id },
      data,
    });

    res.status(200).json({
      status: "success",
      data: asset,
    });
  } catch (error) {
    if (getErrorCode(error) === "P2025") {
      res.status(404).json({
        status: "error",
        message: "Media asset not found.",
      });
      return;
    }

    next(error);
  }
};

// DELETE /api/admin/media/:id
export const deleteMediaAsset = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id =
      typeof req.params.id === "string"
        ? req.params.id
        : "";

    if (!id) {
      res.status(400).json({
        status: "error",
        message: "A valid media asset ID is required.",
      });
      return;
    }

    const asset = await prisma.mediaAsset.findUnique({
      where: { id },
      include: {
        homepageSlides: {
          select: {
            placement: true,
          },
        },
      },
    });

    if (!asset) {
      res.status(404).json({
        status: "error",
        message: "Media asset not found.",
      });
      return;
    }

    if (asset.homepageSlides.length > 0) {
      res.status(409).json({
        status: "error",
        message: "This image is being used on the homepage. Remove it from all homepage sections before deleting it.",
        data: {
          references: asset.homepageSlides.map(
            (slide) => slide.placement
          ),
        },
      });
      return;
    }

    await del(asset.url);

    await prisma.mediaAsset.delete({
      where: { id },
    });

    res.status(200).json({
      status: "success",
      message: "Media asset deleted successfully.",
      data: {
        id: asset.id,
      },
    });
  } catch (error) {
    if (getErrorCode(error) === "P2025") {
      res.status(404).json({
        status: "error",
        message: "Media asset not found.",
      });
      return;
    }

    if (getErrorCode(error) === "P2003") {
      res.status(409).json({
        status: "error",
        message: "This image is still referenced by website content and cannot be deleted.",
      });
      return;
    }

    next(error);
  }
};
