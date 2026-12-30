
import type { Request, Response, NextFunction } from "express";

import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

type SlidePlacement = "HERO" | "COMMUNITY_BELT";

const VALID_PLACEMENTS: SlidePlacement[] = [
  "HERO",
  "COMMUNITY_BELT",
];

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

const getAdmin = (req: Request) =>
  (req as AuthenticatedRequest).admin;

// GET /api/homepage
export const getPublicHomepageSlides = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const slides = await prisma.homepageSlide.findMany({
      where: {
        isActive: true,
      },
      orderBy: [
        { placement: "asc" },
        { sortOrder: "asc" },
        { createdAt: "asc" },
      ],
      include: {
        mediaAsset: {
          select: {
            id: true,
            filename: true,
            url: true,
            altText: true,
          },
        },
      },
    });

    res.status(200).json({
      status: "success",
      data: {
        hero: slides
          .filter((slide) => slide.placement === "HERO")
          .map((slide) => ({
            id: slide.id,
            sortOrder: slide.sortOrder,
            media: slide.mediaAsset,
          })),
        communityBelt: slides
          .filter((slide) => slide.placement === "COMMUNITY_BELT")
          .map((slide) => ({
            id: slide.id,
            sortOrder: slide.sortOrder,
            media: slide.mediaAsset,
          })),
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/homepage
export const getAdminHomepageSlides = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const slides = await prisma.homepageSlide.findMany({
      orderBy: [
        { placement: "asc" },
        { sortOrder: "asc" },
        { createdAt: "asc" },
      ],
      include: {
        mediaAsset: {
          select: {
            id: true,
            filename: true,
            url: true,
            mimeType: true,
            size: true,
            altText: true,
          },
        },
      },
    });

    res.status(200).json({
      status: "success",
      data: {
        hero: slides.filter((slide) => slide.placement === "HERO"),
        communityBelt: slides.filter(
          (slide) => slide.placement === "COMMUNITY_BELT"
        ),
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/admin/homepage/slides
export const addHomepageSlide = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const admin = getAdmin(req);

    if (!admin) {
      res.status(401).json({
        status: "error",
        message: "Authentication required.",
      });
      return;
    }

    const { mediaAssetId, placement } = req.body ?? {};

    if (
      typeof mediaAssetId !== "string" ||
      mediaAssetId.trim().length === 0
    ) {
      res.status(400).json({
        status: "error",
        message: "A valid media asset ID is required.",
      });
      return;
    }

    if (
      typeof placement !== "string" ||
      !VALID_PLACEMENTS.includes(placement as SlidePlacement)
    ) {
      res.status(400).json({
        status: "error",
        message: "Placement must be HERO or COMMUNITY_BELT.",
      });
      return;
    }

    const mediaAsset = await prisma.mediaAsset.findUnique({
      where: {
        id: mediaAssetId,
      },
      select: {
        id: true,
        type: true,
      },
    });

    if (!mediaAsset || mediaAsset.type !== "IMAGE") {
      res.status(404).json({
        status: "error",
        message: "Image not found in the Media Library.",
      });
      return;
    }

    const existingSlide = await prisma.homepageSlide.findUnique({
      where: {
        placement_mediaAssetId: {
          placement: placement as SlidePlacement,
          mediaAssetId,
        },
      },
    });

    if (existingSlide) {
      res.status(409).json({
        status: "error",
        message: "This image is already assigned to this homepage section.",
      });
      return;
    }

    const lastSlide = await prisma.homepageSlide.findFirst({
      where: {
        placement: placement as SlidePlacement,
      },
      orderBy: {
        sortOrder: "desc",
      },
      select: {
        sortOrder: true,
      },
    });

    const slide = await prisma.homepageSlide.create({
      data: {
        placement: placement as SlidePlacement,
        mediaAssetId,
        sortOrder: lastSlide ? lastSlide.sortOrder + 1 : 0,
        isActive: true,
      },
      include: {
        mediaAsset: true,
      },
    });

    res.status(201).json({
      status: "success",
      message: "Homepage image added successfully.",
      data: slide,
    });
  } catch (error) {
    if (getErrorCode(error) === "P2002") {
      res.status(409).json({
        status: "error",
        message: "This image is already assigned to this homepage section.",
      });
      return;
    }

    next(error);
  }
};

// PATCH /api/admin/homepage/slides/:id
export const updateHomepageSlide = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id =
      typeof req.params.id === "string" ? req.params.id : "";

    if (!id) {
      res.status(400).json({
        status: "error",
        message: "A valid homepage slide ID is required.",
      });
      return;
    }

    const { isActive } = req.body ?? {};

    if (typeof isActive !== "boolean") {
      res.status(400).json({
        status: "error",
        message: "isActive must be a boolean value.",
      });
      return;
    }

    const slide = await prisma.homepageSlide.update({
      where: {
        id,
      },
      data: {
        isActive,
      },
      include: {
        mediaAsset: true,
      },
    });

    res.status(200).json({
      status: "success",
      message: "Homepage slide updated successfully.",
      data: slide,
    });
  } catch (error) {
    if (getErrorCode(error) === "P2025") {
      res.status(404).json({
        status: "error",
        message: "Homepage slide not found.",
      });
      return;
    }

    next(error);
  }
};

// PUT /api/admin/homepage/reorder
export const reorderHomepageSlides = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { placement, slideIds } = req.body ?? {};

    // Validate the requested homepage section.
    if (
      typeof placement !== "string" ||
      !VALID_PLACEMENTS.includes(placement as SlidePlacement)
    ) {
      res.status(400).json({
        status: "error",
        message: "Placement must be HERO or COMMUNITY_BELT.",
      });
      return;
    }

    // Validate the submitted IDs.
    if (
      !Array.isArray(slideIds) ||
      !slideIds.every(
        (id: unknown) =>
          typeof id === "string" && id.trim().length > 0
      ) ||
      new Set(slideIds).size !== slideIds.length
    ) {
      res.status(400).json({
        status: "error",
        message: "slideIds must be an array of unique slide IDs.",
      });
      return;
    }

    // Retrieve all slides in the selected section.
    const currentSlides = await prisma.homepageSlide.findMany({
      where: {
        placement: placement as SlidePlacement,
      },
      select: {
        id: true,
      },
    });

    const currentIds = new Set(
      currentSlides.map((slide) => slide.id)
    );

    const submittedIds = new Set<string>(slideIds);

    // Prevent missing, duplicate or foreign slide IDs.
    if (
      currentIds.size !== submittedIds.size ||
      [...currentIds].some((id) => !submittedIds.has(id))
    ) {
      res.status(400).json({
        status: "error",
        message:
          "The submitted order must contain every slide in this section exactly once.",
      });
      return;
    }

    // Update all slide positions using one atomic SQL statement.
    // This avoids multiple Prisma updates and transaction timeouts.
    // Casting the database column to text avoids depending on
    // the PostgreSQL enum's actual type name.
    if (slideIds.length > 0) {
      const orderedValues = Prisma.join(
        slideIds.map(
          (id: string, index: number) =>
            Prisma.sql`(${id}, ${index})`
        )
      );

      await prisma.$executeRaw(
        Prisma.sql`
          UPDATE "HomepageSlide" AS slide
          SET
            "sortOrder" = ordered."sortOrder",
            "updatedAt" = NOW()
          FROM (
            VALUES ${orderedValues}
          ) AS ordered("id", "sortOrder")
          WHERE
            slide."id" = ordered."id"
            AND slide."placement"::text = ${placement}
        `
      );
    }

    // Return the updated section in its saved order.
    const slides = await prisma.homepageSlide.findMany({
      where: {
        placement: placement as SlidePlacement,
      },
      orderBy: [
        { sortOrder: "asc" },
        { createdAt: "asc" },
      ],
      include: {
        mediaAsset: true,
      },
    });

    res.status(200).json({
      status: "success",
      message: "Homepage image order saved successfully.",
      data: slides,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/admin/homepage/slides/:id
export const removeHomepageSlide = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id =
      typeof req.params.id === "string" ? req.params.id : "";

    if (!id) {
      res.status(400).json({
        status: "error",
        message: "A valid homepage slide ID is required.",
      });
      return;
    }

    await prisma.homepageSlide.delete({
      where: {
        id,
      },
    });

    res.status(200).json({
      status: "success",
      message:
        "Image removed from the homepage. The Media Library original is unchanged.",
      data: {
        id,
      },
    });
  } catch (error) {
    if (getErrorCode(error) === "P2025") {
      res.status(404).json({
        status: "error",
        message: "Homepage slide not found.",
      });
      return;
    }

    next(error);
  }
};
