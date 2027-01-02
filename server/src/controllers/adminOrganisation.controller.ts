
import type { Request, Response, NextFunction } from "express";

import { prisma } from "../lib/prisma.js";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

// -----------------------------------------------------
// CONSTANTS AND TYPES
// -----------------------------------------------------

const ORGANISATION_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const;

type OrganisationStatus =
  (typeof ORGANISATION_STATUSES)[number];

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

type OrganisationUpdateData = {
  name?: string;
  slug?: string;
  description?: string;
  category?: string | null;
  logo?: string | null;
  coverImage?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  isFeatured?: boolean;
};

// -----------------------------------------------------
// ADMIN AND REQUEST HELPERS
// -----------------------------------------------------

const getAdmin = (req: Request) =>
  (req as AuthenticatedRequest).admin;

const getOrganisationId = (
  req: Request
): string | null => {
  const id = req.params.id;

  return typeof id === "string" && id.trim()
    ? id.trim()
    : null;
};

const sendError = (
  res: Response,
  statusCode: number,
  message: string
) => {
  res.status(statusCode).json({
    status: "error",
    message,
  });
};

const hasPermission = (
  req: Request,
  permission: string
): boolean => {
  const admin = getAdmin(req);

  return Boolean(
    admin &&
      (admin.isSuperAdmin ||
        admin.permissions.includes(permission))
  );
};

const isOrganisationStatus = (
  value: unknown
): value is OrganisationStatus =>
  typeof value === "string" &&
  ORGANISATION_STATUSES.includes(
    value as OrganisationStatus
  );

// -----------------------------------------------------
// VALIDATION HELPERS
// -----------------------------------------------------

const isValidEmail = (value: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

const isValidHttpUrl = (value: string): boolean => {
  try {
    const url = new URL(value);

    return (
      (url.protocol === "https:" ||
        url.protocol === "http:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

const slugify = (value: string): string =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);

const generateOrganisationSlug = async (
  name: string,
  excludeId?: string
): Promise<string> => {
  const base = slugify(name);

  if (!base) {
    throw new Error(
      "The organisation name must contain letters or numbers."
    );
  }

  let slug = base;
  let counter = 2;

  while (
    await prisma.communityOrganisation.findFirst({
      where: {
        slug,
        ...(excludeId
          ? { id: { not: excludeId } }
          : {}),
      },
      select: { id: true },
    })
  ) {
    slug = `${base}-${counter}`;
    counter += 1;
  }

  return slug;
};

// -----------------------------------------------------
// AUDIT LOGGING
// -----------------------------------------------------

const writeAuditLog = async (
  req: Request,
  action: string,
  resourceId: string,
  details?: Record<string, unknown>
) => {
  const admin = getAdmin(req);

  if (!admin) return;

  await prisma.auditLog.create({
    data: {
      adminUserId: admin.id,
      action,
      resourceType: "CommunityOrganisation",
      resourceId,
      details: details
        ? JSON.parse(JSON.stringify(details))
        : undefined,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    },
  });
};

// -----------------------------------------------------
// ORGANISATION INPUT VALIDATION
// -----------------------------------------------------

const validateOrganisationInput = (
  body: Record<string, unknown>,
  creating = false
): string | null => {
  if (
    creating &&
    (typeof body.name !== "string" ||
      !body.name.trim())
  ) {
    return "Organisation name is required.";
  }

  if (
    creating &&
    (typeof body.description !== "string" ||
      !body.description.trim())
  ) {
    return "Organisation description is required.";
  }

  const stringLimits: Record<string, number> = {
    name: 180,
    description: 10000,
    category: 100,
    logo: 2048,
    coverImage: 2048,
    email: 254,
    phone: 40,
    website: 2048,
    address: 500,
    facebook: 2048,
    instagram: 2048,
  };

  for (const [field, maximum] of Object.entries(
    stringLimits
  )) {
    if (
      body[field] !== undefined &&
      body[field] !== null &&
      (typeof body[field] !== "string" ||
        (body[field] as string).trim().length >
          maximum)
    ) {
      return `${field} must be a valid text value of no more than ${maximum} characters.`;
    }
  }

  const urlFields = [
    "logo",
    "coverImage",
    "website",
    "facebook",
    "instagram",
  ];

  for (const field of urlFields) {
    const value = body[field];

    if (
      typeof value === "string" &&
      value.trim() &&
      !isValidHttpUrl(value.trim())
    ) {
      return `${field} must be a valid HTTP or HTTPS URL.`;
    }
  }

  if (
    typeof body.email === "string" &&
    body.email.trim() &&
    !isValidEmail(body.email)
  ) {
    return "Please provide a valid email address.";
  }

  if (
    body.isFeatured !== undefined &&
    typeof body.isFeatured !== "boolean"
  ) {
    return "isFeatured must be true or false.";
  }

  return null;
};

// -----------------------------------------------------
// PRISMA SELECT
// -----------------------------------------------------

const organisationSelect = {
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
  status: true,
  isFeatured: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

// -----------------------------------------------------
// GET ALL ORGANISATIONS
// GET /api/admin/organisations
// -----------------------------------------------------

export const getAdminOrganisations = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    const status =
      typeof req.query.status === "string"
        ? req.query.status
        : "";

    const page = Math.max(
      1,
      Number.parseInt(
        String(req.query.page ?? "1"),
        10
      ) || 1
    );

    const requestedLimit = Number.parseInt(
      String(req.query.limit ?? DEFAULT_PAGE_SIZE),
      10
    );

    const limit = Math.min(
      MAX_PAGE_SIZE,
      Math.max(
        1,
        requestedLimit || DEFAULT_PAGE_SIZE
      )
    );

    const where = {
      ...(search
        ? {
            OR: [
              {
                name: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                description: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                category: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
      ...(isOrganisationStatus(status)
        ? { status }
        : {}),
    };

    const [organisations, total] =
      await prisma.$transaction([
        prisma.communityOrganisation.findMany({
          where,
          select: organisationSelect,
          orderBy: [
            { updatedAt: "desc" },
            { name: "asc" },
          ],
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.communityOrganisation.count({
          where,
        }),
      ]);

    res.json({
      status: "success",
      data: organisations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// GET ORGANISATION BY ID
// GET /api/admin/organisations/:id
// -----------------------------------------------------

export const getAdminOrganisationById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const organisationId = getOrganisationId(req);

    if (!organisationId) {
      sendError(res, 400, "Invalid organisation ID.");
      return;
    }

    const organisation =
      await prisma.communityOrganisation.findUnique({
        where: {
          id: organisationId,
        },
        select: organisationSelect,
      });

    if (!organisation) {
      sendError(res, 404, "Organisation not found.");
      return;
    }

    res.json({
      status: "success",
      data: organisation,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// CREATE ORGANISATION
// POST /api/admin/organisations
// -----------------------------------------------------

export const createOrganisation = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!hasPermission(req, "organisations.create")) {
      sendError(
        res,
        403,
        "You do not have permission to create organisations."
      );
      return;
    }

    const body = req.body as Record<string, unknown>;

    const validationError =
      validateOrganisationInput(body, true);

    if (validationError) {
      sendError(res, 400, validationError);
      return;
    }

    const name = (body.name as string).trim();

    const slug =
      await generateOrganisationSlug(name);

    const organisation =
      await prisma.communityOrganisation.create({
        data: {
          name,
          slug,
          description: (
            body.description as string
          ).trim(),

          category:
            typeof body.category === "string"
              ? body.category.trim() || null
              : null,

          logo:
            typeof body.logo === "string"
              ? body.logo.trim() || null
              : null,

          coverImage:
            typeof body.coverImage === "string"
              ? body.coverImage.trim() || null
              : null,

          email:
            typeof body.email === "string"
              ? body.email.trim() || null
              : null,

          phone:
            typeof body.phone === "string"
              ? body.phone.trim() || null
              : null,

          website:
            typeof body.website === "string"
              ? body.website.trim() || null
              : null,

          address:
            typeof body.address === "string"
              ? body.address.trim() || null
              : null,

          facebook:
            typeof body.facebook === "string"
              ? body.facebook.trim() || null
              : null,

          instagram:
            typeof body.instagram === "string"
              ? body.instagram.trim() || null
              : null,

          isFeatured: body.isFeatured === true,
          status: "DRAFT",
        },
        select: organisationSelect,
      });

    await writeAuditLog(
      req,
      "ORGANISATION_CREATED",
      organisation.id,
      {
        name: organisation.name,
      }
    );

    res.status(201).json({
      status: "success",
      message: "Organisation created successfully.",
      data: organisation,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// UPDATE ORGANISATION
// PATCH /api/admin/organisations/:id
// -----------------------------------------------------

export const updateOrganisation = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!hasPermission(req, "organisations.update")) {
      sendError(
        res,
        403,
        "You do not have permission to update organisations."
      );
      return;
    }

    const organisationId = getOrganisationId(req);

    if (!organisationId) {
      sendError(res, 400, "Invalid organisation ID.");
      return;
    }

    const body = req.body as Record<string, unknown>;

    const validationError =
      validateOrganisationInput(body);

    if (validationError) {
      sendError(res, 400, validationError);
      return;
    }

    if ("status" in body || "slug" in body) {
      sendError(
        res,
        400,
        "Status and slug cannot be changed through this endpoint."
      );
      return;
    }

    const existing =
      await prisma.communityOrganisation.findUnique({
        where: {
          id: organisationId,
        },
        select: {
          id: true,
          name: true,
        },
      });

    if (!existing) {
      sendError(res, 404, "Organisation not found.");
      return;
    }

    const data: OrganisationUpdateData = {};

    const textFields = [
      "category",
      "logo",
      "coverImage",
      "email",
      "phone",
      "website",
      "address",
      "facebook",
      "instagram",
    ] as const;

    for (const field of textFields) {
      if (field in body) {
        const value = body[field];

        data[field] =
          typeof value === "string"
            ? value.trim() || null
            : null;
      }
    }

    if (typeof body.name === "string") {
      if (!body.name.trim()) {
        sendError(
          res,
          400,
          "Organisation name cannot be empty."
        );
        return;
      }

      data.name = body.name.trim();

      if (body.name.trim() !== existing.name) {
        data.slug =
          await generateOrganisationSlug(
            body.name.trim(),
            existing.id
          );
      }
    }

    if (typeof body.description === "string") {
      if (!body.description.trim()) {
        sendError(
          res,
          400,
          "Organisation description cannot be empty."
        );
        return;
      }

      data.description = body.description.trim();
    }

    if (typeof body.isFeatured === "boolean") {
      data.isFeatured = body.isFeatured;
    }

    if (Object.keys(data).length === 0) {
      sendError(
        res,
        400,
        "No valid changes were supplied."
      );
      return;
    }

    const organisation =
      await prisma.communityOrganisation.update({
        where: {
          id: existing.id,
        },
        data,
        select: organisationSelect,
      });

    await writeAuditLog(
      req,
      "ORGANISATION_UPDATED",
      organisation.id,
      {
        updatedFields: Object.keys(data),
      }
    );

    res.json({
      status: "success",
      message: "Organisation updated successfully.",
      data: organisation,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// UPDATE ORGANISATION STATUS
// PATCH /api/admin/organisations/:id/status
// -----------------------------------------------------

export const updateOrganisationStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!hasPermission(req, "organisations.publish")) {
      sendError(
        res,
        403,
        "You do not have permission to manage publication."
      );
      return;
    }

    const organisationId = getOrganisationId(req);

    if (!organisationId) {
      sendError(res, 400, "Invalid organisation ID.");
      return;
    }

    const { status } = req.body as {
      status?: unknown;
    };

    if (!isOrganisationStatus(status)) {
      sendError(
        res,
        400,
        "A valid organisation status is required."
      );
      return;
    }

    const existing =
      await prisma.communityOrganisation.findUnique({
        where: {
          id: organisationId,
        },
        select: {
          id: true,
          status: true,
          publishedAt: true,
          name: true,
          description: true,
        },
      });

    if (!existing) {
      sendError(res, 404, "Organisation not found.");
      return;
    }

    if (
      status === "PUBLISHED" &&
      existing.status !== "PUBLISHED"
    ) {
      if (
        !existing.name.trim() ||
        !existing.description.trim()
      ) {
        sendError(
          res,
          400,
          "The organisation needs a name and description before publication."
        );
        return;
      }
    }

    const organisation =
      await prisma.communityOrganisation.update({
        where: {
          id: existing.id,
        },
        data: {
          status,
          publishedAt:
            status === "PUBLISHED"
              ? existing.publishedAt ?? new Date()
              : existing.publishedAt,
        },
        select: organisationSelect,
      });

    await writeAuditLog(
      req,
      "ORGANISATION_STATUS_CHANGED",
      organisation.id,
      {
        previousStatus: existing.status,
        newStatus: status,
      }
    );

    res.json({
      status: "success",
      message: `Organisation status changed to ${status}.`,
      data: organisation,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// DELETE ORGANISATION
// DELETE /api/admin/organisations/:id
// -----------------------------------------------------

export const deleteOrganisation = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!hasPermission(req, "organisations.delete")) {
      sendError(
        res,
        403,
        "You do not have permission to delete organisations."
      );
      return;
    }

    const organisationId = getOrganisationId(req);

    if (!organisationId) {
      sendError(res, 400, "Invalid organisation ID.");
      return;
    }

    const existing =
      await prisma.communityOrganisation.findUnique({
        where: {
          id: organisationId,
        },
        select: {
          id: true,
          name: true,
        },
      });

    if (!existing) {
      sendError(res, 404, "Organisation not found.");
      return;
    }

    await prisma.communityOrganisation.delete({
      where: {
        id: existing.id,
      },
    });

    await writeAuditLog(
      req,
      "ORGANISATION_DELETED",
      existing.id,
      {
        name: existing.name,
      }
    );

    res.json({
      status: "success",
      message: "Organisation deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};
