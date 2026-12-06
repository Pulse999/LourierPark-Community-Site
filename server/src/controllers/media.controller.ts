
import type { Request, Response, NextFunction } from "express";
import { put } from "@vercel/blob";

import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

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
  let originalName = "article-image";

  try {
    originalName = decodeURIComponent(encodedName);
  } catch {
    // Keep the fallback filename for malformed input.
  }

  // Remove the file extension without using a regular expression.
  const extensionIndex = originalName.lastIndexOf(".");

  if (extensionIndex > 0) {
    originalName = originalName.slice(0, extensionIndex);
  }

  const normalized = originalName.normalize("NFKD");

  let safeName = "";
  let previousWasSeparator = true;

  for (const character of normalized) {
    const code = character.charCodeAt(0);

    // Ignore combining diacritical marks.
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

  // Remove a trailing separator.
  if (safeName.endsWith("-")) {
    safeName = safeName.slice(0, -1);
  }

  if (safeName.endsWith("_")) {
    safeName = safeName.slice(0, -1);
  }

  return safeName || "article-image";
};

export const uploadArticleImage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const admin = (req as AuthenticatedRequest).admin;

    if (!admin) {
      res.status(401).json({
        status: "error",
        message: "Authentication required.",
      });
      return;
    }

    // Express returns a string or undefined, avoiding the
    // string | string[] header type ambiguity.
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

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({
        status: "error",
        message: "No image was received.",
      });
      return;
    }

    if (req.body.length > MAX_IMAGE_SIZE) {
      res.status(413).json({
        status: "error",
        message: "Images must be 4 MB or smaller.",
      });
      return;
    }

    // Validate the actual file signature.
    const signature = IMAGE_SIGNATURES[contentType];

    if (
      !signature ||
      !signature.every(
        (byte, index) => req.body[index] === byte
      ) ||
      (
        contentType === "image/webp" &&
        req.body.toString("ascii", 8, 12) !== "WEBP"
      )
    ) {
      res.status(400).json({
        status: "error",
        message: "The uploaded file is not a valid image.",
      });
      return;
    }

    const encodedName = req.get("x-file-name") || "article-image";
    const safeName = getSafeFilename(encodedName);

    const blob = await put(
      `articles/${safeName}.${extension}`,
      req.body,
      {
        access: "public",
        addRandomSuffix: true,
        contentType,
      }
    );

    res.status(201).json({
      status: "success",
      data: {
        url: blob.url,
        pathname: blob.pathname,
      },
    });
  } catch (error) {
    next(error);
  }
};
