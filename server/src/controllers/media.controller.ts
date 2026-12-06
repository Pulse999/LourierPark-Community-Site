
import type { Request, Response, NextFunction } from "express";
import { put } from "@vercel/blob";

import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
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

    const contentType = req.headers["content-type"] ?? "";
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

    // Check the file signature instead of trusting the MIME header alone.
    const signatures: Record<string, number[]> = {
      "image/jpeg": [0xff, 0xd8, 0xff],
      "image/png": [0x89, 0x50, 0x4e, 0x47],
      "image/webp": [0x52, 0x49, 0x46, 0x46],
    };

    const signature = signatures[contentType];

    if (
      !signature.every((byte, index) => req.body[index] === byte) ||
      (contentType === "image/webp" &&
        req.body.toString("ascii", 8, 12) !== "WEBP")
    ) {
      res.status(400).json({
        status: "error",
        message: "The uploaded file is not a valid image.",
      });
      return;
    }

    const encodedName = String(
  req.headers["x-file-name"] || "article-image"
);

let originalName = "article-image";

try {
  originalName = decodeURIComponent(encodedName);
} catch {
  originalName = "article-image";
}

    const safeName = originalName
      .replace(/\.[^.]+$/, "")
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70) || "article-image";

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
