
import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";

// -----------------------------------------------------
// PUBLIC: GET PUBLISHED ORGANISATIONS
// GET /api/organisations
// -----------------------------------------------------

export const getPublishedOrganisations = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const organisations = await prisma.communityOrganisation.findMany({
      where: {
        status: "PUBLISHED",
      },
      orderBy: [
        { publishedAt: "desc" },
        { name: "asc" },
      ],
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        category: true,
        logo: true,
        coverImage: true,
        email: true,
        phone: true,
        website: true,
        address: true,
        facebook: true,
        instagram: true,
        publishedAt: true,
      },
    });

    res.status(200).json({
      status: "success",
      results: organisations.length,
      data: organisations,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUBLIC: GET ONE PUBLISHED ORGANISATION
// GET /api/organisations/:slug
// -----------------------------------------------------

export const getPublishedOrganisationBySlug = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const slug = req.params.slug;

    if (typeof slug !== "string" || !slug.trim()) {
      res.status(400).json({
        status: "error",
        message: "Invalid organisation slug.",
      });
      return;
    }

    const organisation = await prisma.communityOrganisation.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        category: true,
        logo: true,
        coverImage: true,
        email: true,
        phone: true,
        website: true,
        address: true,
        facebook: true,
        instagram: true,
        publishedAt: true,
      },
    });

    if (!organisation) {
      res.status(404).json({
        status: "error",
        message: "Community organisation not found.",
      });
      return;
    }

    res.status(200).json({
      status: "success",
      data: organisation,
    });
  } catch (error) {
    next(error);
  }
};
