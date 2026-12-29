
import type { Request, Response, NextFunction } from "express";
import { del, put } from "@vercel/blob";

import { prisma } from "../lib/prisma.js";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

// -----------------------------------------------------
// CONSTANTS AND TYPES
// -----------------------------------------------------

const BUSINESS_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const;

type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;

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

const BUSINESS_IMAGE_PREFIX = "business-directory/";

const getAdmin = (req: Request) =>
  (req as AuthenticatedRequest).admin;

/**
 * Re-check permissions inside sensitive controller actions.
 * Route-level requirePermission middleware should remain in place;
 * this is an additional defence-in-depth check.
 */
const hasPermission = (
  req: Request,
  permission: string
): boolean => {
  const admin = getAdmin(req);

  return Boolean(
    admin &&
      (admin.isSuperAdmin || admin.permissions.includes(permission))
  );
};

const isBusinessStatus = (value: unknown): value is BusinessStatus =>
  typeof value === "string" &&
  BUSINESS_STATUSES.includes(value as BusinessStatus);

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

// -----------------------------------------------------
// VALIDATION HELPERS
// -----------------------------------------------------

const optionalString = (
  value: unknown,
  maximumLength: number
): boolean =>
  value === undefined ||
  value === null ||
  (
    typeof value === "string" &&
    value.trim().length <= maximumLength
  );

const isValidEmail = (value: string): boolean => {
  const email = value.trim();

  if (email.length === 0 || email.length > 254) {
    return false;
  }

  const atIndex = email.indexOf("@");

  if (
    atIndex <= 0 ||
    atIndex !== email.lastIndexOf("@") ||
    atIndex > 64
  ) {
    return false;
  }

  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);

  if (
    !domain.includes(".") ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..")
  ) {
    return false;
  }

  return domain.split(".").every(
    (part) =>
      part.length > 0 &&
      part.length <= 63 &&
      !part.startsWith("-") &&
      !part.endsWith("-")
  );
};

const slugify = (value: string): string => {
  const normalized = value
    .slice(0, 180)
    .normalize("NFKD")
    .toLowerCase();

  let result = "";
  let previousWasHyphen = false;

  for (const character of normalized) {
    const code = character.charCodeAt(0);

    if (code >= 0x0300 && code <= 0x036f) {
      continue;
    }

    const isLetter = code >= 97 && code <= 122;
    const isDigit = code >= 48 && code <= 57;

    if (isLetter || isDigit) {
      result += character;
      previousWasHyphen = false;
    } else if (result.length > 0 && !previousWasHyphen) {
      result += "-";
      previousWasHyphen = true;
    }
  }

  return previousWasHyphen
    ? result.slice(0, -1)
    : result;
};

const generateBusinessSlug = async (
  name: string,
  excludeId?: string
): Promise<string> => {
  const base = slugify(name);

  if (!base) {
    throw new Error("The business name must contain letters or numbers.");
  }

  let slug = base;
  let counter = 2;

  while (
    await prisma.business.findFirst({
      where: {
        slug,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    })
  ) {
    slug = `${base}-${counter}`;
    counter += 1;
  }

  return slug;
};

const isValidHttpUrl = (value: string): boolean => {
  try {
    const url = new URL(value);

    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

const isAllowedBusinessImageUrl = (value: string): boolean => {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".public.blob.vercel-storage.com") &&
      url.pathname.startsWith(`/${BUSINESS_IMAGE_PREFIX}`) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

const isValidBusinessHours = (
  value: unknown
): value is Array<{
  day: number;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
}> => {
  if (!Array.isArray(value) || value.length > 7) {
    return false;
  }

  const days = new Set<number>();

  for (const item of value) {
    if (
      typeof item !== "object" ||
      item === null
    ) {
      return false;
    }

    const hour = item as Record<string, unknown>;

    if (
      !Number.isInteger(hour.day) ||
      (hour.day as number) < 0 ||
      (hour.day as number) > 6 ||
      days.has(hour.day as number) ||
      typeof hour.isClosed !== "boolean"
    ) {
      return false;
    }

    days.add(hour.day as number);

    const opensAt = hour.opensAt;
    const closesAt = hour.closesAt;

    const validTime = (time: unknown) =>
      time === null ||
      (
        typeof time === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
      );

    if (!validTime(opensAt) || !validTime(closesAt)) {
      return false;
    }

    if (
      !hour.isClosed &&
      (typeof opensAt !== "string" || typeof closesAt !== "string")
    ) {
      return false;
    }
  }

  return true;
};

const normalizeBusinessHours = (
  hours: Array<{
    day: number;
    opensAt: string | null;
    closesAt: string | null;
    isClosed: boolean;
  }>
) =>
  hours.map((hour) => ({
    day: hour.day,
    opensAt: hour.isClosed ? null : hour.opensAt,
    closesAt: hour.isClosed ? null : hour.closesAt,
    isClosed: hour.isClosed,
  }));

const isStringArray = (
  value: unknown,
  maximumItems = 50,
  maximumLength = 150
): value is string[] =>
  Array.isArray(value) &&
  value.length <= maximumItems &&
  value.every(
    (item) =>
      typeof item === "string" &&
      item.trim().length > 0 &&
      item.trim().length <= maximumLength
  );

// -----------------------------------------------------
// AUDIT LOGGING
// -----------------------------------------------------

const writeAuditLog = async (
  req: Request,
  action: string,
  resourceType: string,
  resourceId: string,
  details?: Record<string, unknown>
) => {
  const admin = getAdmin(req);

  if (!admin) return;

  await prisma.auditLog.create({
    data: {
      adminUserId: admin.id,
      action,
      resourceType,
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
// IMAGE UPLOAD HELPERS
// -----------------------------------------------------

const getSafeFilename = (encodedName: string): string => {
  let originalName = "business-image";

  try {
    originalName = decodeURIComponent(encodedName);
  } catch {
    // Use the fallback.
  }

  originalName = originalName
    .split(/[\\/]/)
    .pop()!
    .replace(/\.[^.]+$/, "");

  let result = "";
  let previousWasSeparator = true;

  for (const character of originalName.normalize("NFKD")) {
    const code = character.charCodeAt(0);

    if (code >= 0x0300 && code <= 0x036f) {
      continue;
    }

    const letter =
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122);

    const number = code >= 48 && code <= 57;

    if (letter || number || character === "-" || character === "_") {
      result += character;
      previousWasSeparator = false;
    } else if (!previousWasSeparator) {
      result += "-";
      previousWasSeparator = true;
    }

    if (result.length >= 70) break;
  }

  return result.replace(/[-_]$/, "") || "business-image";
};

// POST /api/admin/businesses/images/upload
export const uploadBusinessImage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  let uploadedUrl: string | undefined;

  try {
    const admin = getAdmin(req);

    if (!admin) {
      sendError(res, 401, "Authentication required.");
      return;
    }

    // Uploading is permitted to administrators who can create
    // or update business records.
    if (
      !admin.isSuperAdmin &&
      !admin.permissions.includes("businesses.create") &&
      !admin.permissions.includes("businesses.update")
    ) {
      sendError(res, 403, "You do not have permission to upload business images.");
      return;
    }

    const contentType = (req.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    const extension = ALLOWED_TYPES[contentType];

    if (!extension) {
      sendError(res, 415, "Only JPEG, PNG and WebP images are supported.");
      return;
    }

    const requestBody: unknown = req.body;

    if (!Buffer.isBuffer(requestBody) || requestBody.length === 0) {
      sendError(res, 400, "No valid image data was received.");
      return;
    }

    const imageBuffer = Buffer.from(requestBody);

    if (imageBuffer.length > MAX_IMAGE_SIZE) {
      sendError(res, 413, "Images must be 4 MB or smaller.");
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
      sendError(res, 400, "The uploaded file is not a valid image.");
      return;
    }

    const filename = `${getSafeFilename(
      req.get("x-file-name") || "business-image"
    )}.${extension}`;

    const blob = await put(
      `${BUSINESS_IMAGE_PREFIX}${filename}`,
      imageBuffer,
      {
        access: "public",
        addRandomSuffix: true,
        contentType,
      }
    );

    uploadedUrl = blob.url;

    res.status(201).json({
      status: "success",
      message: "Business image uploaded successfully.",
      data: {
        url: blob.url,
        pathname: blob.pathname,
        filename,
        mimeType: contentType,
        size: imageBuffer.length,
      },
    });
  } catch (error) {
    if (uploadedUrl) {
      try {
        await del(uploadedUrl);
      } catch {
        // Preserve the original error.
      }
    }

    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: LIST BUSINESSES
// GET /api/admin/businesses
// -----------------------------------------------------

export const getAdminBusinesses = async (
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

    const status = isBusinessStatus(req.query.status)
      ? req.query.status
      : undefined;

    const categoryId =
      typeof req.query.categoryId === "string"
        ? req.query.categoryId
        : undefined;

    const featured =
      req.query.featured === "true"
        ? true
        : req.query.featured === "false"
          ? false
          : undefined;

    const where = {
      ...(status ? { status } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(featured !== undefined ? { isFeatured: featured } : {}),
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
                tagline: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
    };

    const [businesses, total, counts] = await Promise.all([
      prisma.business.findMany({
        where,
        orderBy: [
          { updatedAt: "desc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          category: true,
          images: {
            orderBy: { sortOrder: "asc" },
          },
          hours: {
            orderBy: { day: "asc" },
          },
        },
      }),

      prisma.business.count({ where }),

      prisma.business.groupBy({
        by: ["status"],
        _count: {
          _all: true,
        },
      }),
    ]);

    const statusCounts = {
      DRAFT: 0,
      PUBLISHED: 0,
      UNPUBLISHED: 0,
      ARCHIVED: 0,
    };

    for (const item of counts) {
      statusCounts[item.status] = item._count._all;
    }

    res.status(200).json({
      status: "success",
      data: {
        businesses,
        statistics: {
          total: await prisma.business.count(),
          published: statusCounts.PUBLISHED,
          drafts: statusCounts.DRAFT,
          unpublished: statusCounts.UNPUBLISHED,
          archived: statusCounts.ARCHIVED,
          featured: await prisma.business.count({
            where: { isFeatured: true },
          }),
        },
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

// -----------------------------------------------------
// ADMIN: GET ONE BUSINESS
// GET /api/admin/businesses/:id
// -----------------------------------------------------

export const getAdminBusinessById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !id) {
      sendError(res, 400, "A valid business ID is required.");
      return;
    }

    const business = await prisma.business.findUnique({
      where: { id },
      include: {
        category: true,
        images: {
          orderBy: { sortOrder: "asc" },
        },
        hours: {
          orderBy: { day: "asc" },
        },
      },
    });

    if (!business) {
      sendError(res, 404, "Business not found.");
      return;
    }

    res.status(200).json({
      status: "success",
      data: business,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// BUSINESS INPUT VALIDATION
// -----------------------------------------------------

const validateBusinessInput = (
  body: Record<string, unknown>,
  creating: boolean
): string | null => {
  if (
    creating &&
    (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.trim().length > 180
    )
  ) {
    return "A business name is required (maximum 180 characters).";
  }

  if (
    creating &&
    (
      typeof body.description !== "string" ||
      !body.description.trim()
    )
  ) {
    return "A business description is required.";
  }

  if (
    body.name !== undefined &&
    (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.trim().length > 180
    )
  ) {
    return "Business name must contain between 1 and 180 characters.";
  }

  if (
    body.description !== undefined &&
    (
      typeof body.description !== "string" ||
      !body.description.trim()
    )
  ) {
    return "Business description cannot be empty.";
  }

  if (!optionalString(body.tagline, 250)) {
    return "Tagline must be 250 characters or fewer.";
  }

  if (!optionalString(body.phone, 40)) {
    return "Phone number must be 40 characters or fewer.";
  }

  if (!optionalString(body.whatsapp, 40)) {
    return "WhatsApp number must be 40 characters or fewer.";
  }

  if (!optionalString(body.email, 254)) {
    return "Email address is too long.";
  }

  if (
    typeof body.email === "string" &&
    body.email.trim() &&
    !isValidEmail(body.email)
  ) {
    return "Enter a valid business email address.";
  }

  if (!optionalString(body.website, 2048)) {
    return "Website URL is too long.";
  }

  if (
    typeof body.website === "string" &&
    body.website.trim() &&
    !isValidHttpUrl(body.website)
  ) {
    return "Enter a valid business website URL.";
  }

  if (!optionalString(body.address, 500)) {
    return "Address must be 500 characters or fewer.";
  }

  if (!optionalString(body.facebook, 2048)) {
    return "Facebook URL is too long.";
  }

  if (!optionalString(body.instagram, 2048)) {
    return "Instagram URL is too long.";
  }

  for (const field of ["facebook", "instagram"] as const) {
    const value = body[field];

    if (
      typeof value === "string" &&
      value.trim() &&
      !isValidHttpUrl(value)
    ) {
      return `Enter a valid ${field} URL.`;
    }
  }

  for (const field of ["logo", "coverImage"] as const) {
    const value = body[field];

    if (
      value !== undefined &&
      value !== null &&
      (
        typeof value !== "string" ||
        value.length > 2048 ||
        !isAllowedBusinessImageUrl(value)
      )
    ) {
      return `Invalid ${field === "logo" ? "logo" : "cover image"} URL. Upload the image again.`;
    }
  }

  if (
    body.categoryId !== undefined &&
    (
      typeof body.categoryId !== "string" ||
      !body.categoryId.trim()
    )
  ) {
    return "Select a valid business category.";
  }

  if (
    body.services !== undefined &&
    !isStringArray(body.services, 50, 150)
  ) {
    return "Services must be a list of up to 50 text items.";
  }

  if (
    body.isFeatured !== undefined &&
    typeof body.isFeatured !== "boolean"
  ) {
    return "Featured status must be true or false.";
  }

  if (
    body.status !== undefined &&
    !isBusinessStatus(body.status)
  ) {
    return "Invalid business status.";
  }

  if (
    body.images !== undefined &&
    (
      !Array.isArray(body.images) ||
      body.images.length > 30 ||
      !body.images.every(
        (image) =>
          typeof image === "object" &&
          image !== null &&
          typeof (image as Record<string, unknown>).url === "string" &&
          isAllowedBusinessImageUrl(
            (image as Record<string, unknown>).url as string
          ) &&
          (
            (image as Record<string, unknown>).altText === undefined ||
            (image as Record<string, unknown>).altText === null ||
            (
              typeof (image as Record<string, unknown>).altText === "string" &&
              ((image as Record<string, unknown>).altText as string).length <= 500
            )
          )
      )
    )
  ) {
    return "One or more gallery images are invalid.";
  }

  if (
    body.hours !== undefined &&
    !isValidBusinessHours(body.hours)
  ) {
    return "The business opening hours are invalid.";
  }

  return null;
};

// -----------------------------------------------------
// ADMIN: CREATE BUSINESS
// POST /api/admin/businesses
// -----------------------------------------------------

export const createBusiness = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const admin = getAdmin(req);

    if (!admin) {
      sendError(res, 401, "Authentication required.");
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;

    const validationError = validateBusinessInput(body, true);

    if (validationError) {
      sendError(res, 400, validationError);
      return;
    }

    if (
      body.status === "PUBLISHED" &&
      !admin.isSuperAdmin &&
      !admin.permissions.includes("businesses.publish")
    ) {
      sendError(res, 403, "You do not have permission to publish businesses.");
      return;
    }

    const category = await prisma.businessCategory.findUnique({
      where: { id: body.categoryId as string },
      select: { id: true },
    });

    if (!category) {
      sendError(res, 400, "The selected business category does not exist.");
      return;
    }

    const status = (body.status ?? "DRAFT") as BusinessStatus;

    const slug = await generateBusinessSlug(body.name as string);

    const hours = (body.hours ?? []) as Array<{
      day: number;
      opensAt: string | null;
      closesAt: string | null;
      isClosed: boolean;
    }>;

    const images = (body.images ?? []) as Array<{
      url: string;
      altText?: string | null;
    }>;

    const business = await prisma.business.create({
      data: {
        name: (body.name as string).trim(),
        slug,
        tagline:
          typeof body.tagline === "string"
            ? body.tagline.trim() || null
            : null,
        description: (body.description as string).trim(),
        coverImage:
          typeof body.coverImage === "string"
            ? body.coverImage
            : null,
        logo:
          typeof body.logo === "string"
            ? body.logo
            : null,
        services: Array.isArray(body.services)
          ? body.services.map((item) => item.trim())
          : [],
        phone:
          typeof body.phone === "string"
            ? body.phone.trim() || null
            : null,
        whatsapp:
          typeof body.whatsapp === "string"
            ? body.whatsapp.trim() || null
            : null,
        email:
          typeof body.email === "string"
            ? body.email.trim().toLowerCase() || null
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
        categoryId: category.id,
        isFeatured: body.isFeatured === true,
        status,
        publishedAt: status === "PUBLISHED" ? new Date() : null,

        hours: {
          create: normalizeBusinessHours(hours),
        },

        images: {
          create: images.map((image, index) => ({
            url: image.url,
            altText: image.altText ?? null,
            sortOrder: index,
          })),
        },
      },
      include: {
        category: true,
        images: {
          orderBy: { sortOrder: "asc" },
        },
        hours: {
          orderBy: { day: "asc" },
        },
      },
    });

    await writeAuditLog(
      req,
      status === "PUBLISHED"
        ? "BUSINESS_PUBLISHED"
        : "BUSINESS_CREATED",
      "BUSINESS",
      business.id,
      {
        name: business.name,
        status: business.status,
        categoryId: business.categoryId,
      }
    );

    res.status(201).json({
      status: "success",
      message:
        status === "PUBLISHED"
          ? "Business published successfully."
          : "Business draft created successfully.",
      data: business,
    });
  } catch (error) {
    if (getErrorCode(error) === "P2002") {
      sendError(res, 409, "A business with this information already exists.");
      return;
    }

    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: UPDATE BUSINESS
// PATCH /api/admin/businesses/:id
// -----------------------------------------------------

export const updateBusiness = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !id) {
      sendError(res, 400, "A valid business ID is required.");
      return;
    }

    const existing = await prisma.business.findUnique({
      where: { id },
      include: {
        images: true,
        hours: true,
      },
    });

    if (!existing) {
      sendError(res, 404, "Business not found.");
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;

    const validationError = validateBusinessInput(body, false);

    if (validationError) {
      sendError(res, 400, validationError);
      return;
    }

    if (
      body.status !== undefined &&
      body.status !== existing.status
    ) {
      sendError(
        res,
        400,
        "Change publication status through the dedicated status endpoint."
      );
      return;
    }

    if (
      body.isFeatured !== undefined &&
      body.isFeatured !== existing.isFeatured
    ) {
      sendError(
        res,
        400,
        "Change featured status through the dedicated feature endpoint."
      );
      return;
    }

    if (body.categoryId !== undefined) {
      const category = await prisma.businessCategory.findUnique({
        where: { id: body.categoryId as string },
        select: { id: true },
      });

      if (!category) {
        sendError(res, 400, "The selected business category does not exist.");
        return;
      }
    }

    const nextName =
      typeof body.name === "string"
        ? body.name.trim()
        : existing.name;

    const slug =
      nextName !== existing.name
        ? await generateBusinessSlug(nextName, id)
        : existing.slug;

    const updateData = {
      ...(body.name !== undefined
        ? { name: nextName, slug }
        : {}),

      ...(body.tagline !== undefined
        ? {
            tagline:
              typeof body.tagline === "string"
                ? body.tagline.trim() || null
                : null,
          }
        : {}),

      ...(body.description !== undefined
        ? { description: (body.description as string).trim() }
        : {}),

      ...(body.logo !== undefined
        ? {
            logo:
              typeof body.logo === "string"
                ? body.logo
                : null,
          }
        : {}),

      ...(body.coverImage !== undefined
        ? {
            coverImage:
              typeof body.coverImage === "string"
                ? body.coverImage
                : null,
          }
        : {}),

      ...(body.services !== undefined
        ? {
            services: (body.services as string[]).map(
              (service) => service.trim()
            ),
          }
        : {}),

      ...(body.phone !== undefined
        ? {
            phone:
              typeof body.phone === "string"
                ? body.phone.trim() || null
                : null,
          }
        : {}),

      ...(body.whatsapp !== undefined
        ? {
            whatsapp:
              typeof body.whatsapp === "string"
                ? body.whatsapp.trim() || null
                : null,
          }
        : {}),

      ...(body.email !== undefined
        ? {
            email:
              typeof body.email === "string"
                ? body.email.trim().toLowerCase() || null
                : null,
          }
        : {}),

      ...(body.website !== undefined
        ? {
            website:
              typeof body.website === "string"
                ? body.website.trim() || null
                : null,
          }
        : {}),

      ...(body.address !== undefined
        ? {
            address:
              typeof body.address === "string"
                ? body.address.trim() || null
                : null,
          }
        : {}),

      ...(body.facebook !== undefined
        ? {
            facebook:
              typeof body.facebook === "string"
                ? body.facebook.trim() || null
                : null,
          }
        : {}),

      ...(body.instagram !== undefined
        ? {
            instagram:
              typeof body.instagram === "string"
                ? body.instagram.trim() || null
                : null,
          }
        : {}),

      ...(body.categoryId !== undefined
        ? { categoryId: body.categoryId as string }
        : {}),
    };

    const hours = body.hours as
      | Array<{
          day: number;
          opensAt: string | null;
          closesAt: string | null;
          isClosed: boolean;
        }>
      | undefined;

    const images = body.images as
      | Array<{
          url: string;
          altText?: string | null;
        }>
      | undefined;

    const business = await prisma.$transaction(async (tx) => {
      await tx.business.update({
        where: { id },
        data: updateData,
      });

      if (hours !== undefined) {
        await tx.businessHour.deleteMany({
          where: { businessId: id },
        });

        if (hours.length > 0) {
          await tx.businessHour.createMany({
            data: normalizeBusinessHours(hours).map((hour) => ({
              ...hour,
              businessId: id,
            })),
          });
        }
      }

      if (images !== undefined) {
        await tx.businessImage.deleteMany({
          where: { businessId: id },
        });

        if (images.length > 0) {
          await tx.businessImage.createMany({
            data: images.map((image, index) => ({
              businessId: id,
              url: image.url,
              altText: image.altText ?? null,
              sortOrder: index,
            })),
          });
        }
      }

      return tx.business.findUniqueOrThrow({
        where: { id },
        include: {
          category: true,
          images: {
            orderBy: { sortOrder: "asc" },
          },
          hours: {
            orderBy: { day: "asc" },
          },
        },
      });
    });

    await writeAuditLog(
      req,
      "BUSINESS_UPDATED",
      "BUSINESS",
      business.id,
      {
        name: business.name,
        changedFields: Object.keys(body),
      }
    );

    res.status(200).json({
      status: "success",
      message: "Business updated successfully.",
      data: business,
    });
  } catch (error) {
    if (getErrorCode(error) === "P2002") {
      sendError(res, 409, "A business with this information already exists.");
      return;
    }

    if (getErrorCode(error) === "P2025") {
      sendError(res, 404, "Business not found.");
      return;
    }

    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: UPDATE BUSINESS STATUS
// PATCH /api/admin/businesses/:id/status
// -----------------------------------------------------

export const updateBusinessStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!hasPermission(req, "businesses.publish")) {
      sendError(
        res,
        403,
        "You do not have permission to change business publication status."
      );
      return;
    }

    const id = req.params.id;
    const { status } = req.body ?? {};

    if (typeof id !== "string" || !isBusinessStatus(status)) {
      sendError(res, 400, "Invalid business ID or status.");
      return;
    }

    const existing = await prisma.business.findUnique({
      where: { id },
    });

    if (!existing) {
      sendError(res, 404, "Business not found.");
      return;
    }

    const business = await prisma.business.update({
      where: { id },
      data: {
        status,
        publishedAt:
          status === "PUBLISHED"
            ? existing.publishedAt ?? new Date()
            : existing.publishedAt,
      },
    });

    await writeAuditLog(
      req,
      `BUSINESS_${status}`,
      "BUSINESS",
      business.id,
      {
        previousStatus: existing.status,
        newStatus: status,
      }
    );

    res.status(200).json({
      status: "success",
      message: `Business status changed to ${status.toLowerCase()}.`,
      data: business,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: FEATURE / UNFEATURE BUSINESS
// PATCH /api/admin/businesses/:id/feature
// -----------------------------------------------------

export const updateBusinessFeatured = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!hasPermission(req, "businesses.feature")) {
      sendError(
        res,
        403,
        "You do not have permission to change featured business listings."
      );
      return;
    }

    const id = req.params.id;
    const { isFeatured } = req.body ?? {};

    if (
      typeof id !== "string" ||
      typeof isFeatured !== "boolean"
    ) {
      sendError(res, 400, "Invalid business ID or featured value.");
      return;
    }

    const existing = await prisma.business.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        isFeatured: true,
      },
    });

    if (!existing) {
      sendError(res, 404, "Business not found.");
      return;
    }

    const business = await prisma.business.update({
      where: { id },
      data: { isFeatured },
    });

    await writeAuditLog(
      req,
      isFeatured ? "BUSINESS_FEATURED" : "BUSINESS_UNFEATURED",
      "BUSINESS",
      business.id,
      {
        name: business.name,
        previousValue: existing.isFeatured,
        newValue: isFeatured,
      }
    );

    res.status(200).json({
      status: "success",
      message: isFeatured
        ? "Business featured successfully."
        : "Business removed from featured listings.",
      data: business,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: DELETE BUSINESS
// DELETE /api/admin/businesses/:id
// -----------------------------------------------------

export const deleteBusiness = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !id) {
      sendError(res, 400, "A valid business ID is required.");
      return;
    }

    const existing = await prisma.business.findUnique({
      where: { id },
      include: {
        images: true,
      },
    });

    if (!existing) {
      sendError(res, 404, "Business not found.");
      return;
    }

    const candidateUrls = [
      existing.logo,
      existing.coverImage,
      ...existing.images.map((image) => image.url),
    ].filter((url): url is string => Boolean(url));

    // Only consider URLs belonging to this business's Blob folder.
    const businessUrls = candidateUrls.filter(
      (url) => isAllowedBusinessImageUrl(url)
    );

    // Delete database records and write the audit record atomically.
    await prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          adminUserId: getAdmin(req)?.id,
          action: "BUSINESS_DELETED",
          resourceType: "BUSINESS",
          resourceId: existing.id,
          details: {
            name: existing.name,
            slug: existing.slug,
            status: existing.status,
          },
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
        },
      });

      await tx.business.delete({
        where: { id },
      });
    });

    // The database record is now gone. Delete only URLs that
    // are not referenced by another business or media asset.
    const uniqueUrls = [...new Set(businessUrls)];

    for (const url of uniqueUrls) {
      const [otherBusinessReference, mediaReference] =
        await Promise.all([
          prisma.business.findFirst({
            where: {
              OR: [
                { logo: url },
                { coverImage: url },
                { images: { some: { url } } },
              ],
            },
            select: { id: true },
          }),

          prisma.mediaAsset.findFirst({
            where: { url },
            select: { id: true },
          }),
        ]);

      if (!otherBusinessReference && !mediaReference) {
        try {
          await del(url);
        } catch (error) {
          // Database deletion succeeded. Blob cleanup can be retried
          // separately if the Blob service is temporarily unavailable.
          console.error("Business image Blob cleanup failed:", error);
        }
      }
    }

    res.status(200).json({
      status: "success",
      message: "Business deleted successfully.",
      data: {
        id: existing.id,
      },
    });
  } catch (error) {
    if (getErrorCode(error) === "P2025") {
      sendError(res, 404, "Business not found.");
      return;
    }

    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: LIST BUSINESS CATEGORIES
// GET /api/admin/businesses/categories
// -----------------------------------------------------

export const getAdminBusinessCategories = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const categories = await prisma.businessCategory.findMany({
      orderBy: [
        { sortOrder: "asc" },
        { name: "asc" },
      ],
      include: {
        _count: {
          select: {
            businesses: true,
          },
        },
      },
    });

    res.status(200).json({
      status: "success",
      data: categories,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// CATEGORY SLUG GENERATION
// -----------------------------------------------------

const generateCategorySlug = async (
  name: string,
  excludeId?: string
): Promise<string> => {
  const base = slugify(name);

  if (!base) {
    throw new Error("The category name must contain letters or numbers.");
  }

  let slug = base;
  let counter = 2;

  while (
    await prisma.businessCategory.findFirst({
      where: {
        slug,
        ...(excludeId ? { id: { not: excludeId } } : {}),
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
// ADMIN: CREATE BUSINESS CATEGORY
// POST /api/admin/businesses/categories
// -----------------------------------------------------

export const createBusinessCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;

    const { name, description, icon, sortOrder } = body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 100
    ) {
      sendError(res, 400, "Category name is required (maximum 100 characters).");
      return;
    }

    if (!optionalString(description, 500)) {
      sendError(res, 400, "Category description must be 500 characters or fewer.");
      return;
    }

    if (!optionalString(icon, 80)) {
      sendError(res, 400, "Category icon must be 80 characters or fewer.");
      return;
    }

    if (
      sortOrder !== undefined &&
      (
        !Number.isInteger(sortOrder) ||
        (sortOrder as number) < 0 ||
        (sortOrder as number) > 10000
      )
    ) {
      sendError(res, 400, "Category sort order must be a valid positive number.");
      return;
    }

    const slug = await generateCategorySlug(name.trim());

    const category = await prisma.businessCategory.create({
      data: {
        name: name.trim(),
        slug,
        description:
          typeof description === "string"
            ? description.trim() || null
            : null,
        icon:
          typeof icon === "string"
            ? icon.trim() || null
            : null,
        sortOrder:
          typeof sortOrder === "number"
            ? sortOrder
            : 0,
      },
    });

    await writeAuditLog(
      req,
      "BUSINESS_CATEGORY_CREATED",
      "BUSINESS_CATEGORY",
      category.id,
      {
        name: category.name,
        slug: category.slug,
      }
    );

    res.status(201).json({
      status: "success",
      message: "Business category created successfully.",
      data: category,
    });
  } catch (error) {
    if (getErrorCode(error) === "P2002") {
      sendError(res, 409, "A category with that name or slug already exists.");
      return;
    }

    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: UPDATE BUSINESS CATEGORY
// PATCH /api/admin/businesses/categories/:id
// -----------------------------------------------------

export const updateBusinessCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params.id;
    const body = (req.body ?? {}) as Record<string, unknown>;

    if (typeof id !== "string" || !id) {
      sendError(res, 400, "A valid category ID is required.");
      return;
    }

    const existing = await prisma.businessCategory.findUnique({
      where: { id },
    });

    if (!existing) {
      sendError(res, 404, "Business category not found.");
      return;
    }

    const { name, description, icon, sortOrder } = body;

    if (
      name !== undefined &&
      (
        typeof name !== "string" ||
        !name.trim() ||
        name.trim().length > 100
      )
    ) {
      sendError(res, 400, "Category name must contain between 1 and 100 characters.");
      return;
    }

    if (
      description !== undefined &&
      !optionalString(description, 500)
    ) {
      sendError(res, 400, "Category description must be 500 characters or fewer.");
      return;
    }

    if (
      icon !== undefined &&
      !optionalString(icon, 80)
    ) {
      sendError(res, 400, "Category icon must be 80 characters or fewer.");
      return;
    }

    if (
      sortOrder !== undefined &&
      (
        !Number.isInteger(sortOrder) ||
        (sortOrder as number) < 0 ||
        (sortOrder as number) > 10000
      )
    ) {
      sendError(res, 400, "Category sort order must be a valid positive number.");
      return;
    }

    const nextName =
      typeof name === "string"
        ? name.trim()
        : existing.name;

    const slug =
      nextName !== existing.name
        ? await generateCategorySlug(nextName, id)
        : existing.slug;

    const category = await prisma.businessCategory.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: nextName, slug } : {}),
        ...(description !== undefined
          ? {
              description:
                typeof description === "string"
                  ? description.trim() || null
                  : null,
            }
          : {}),
        ...(icon !== undefined
          ? {
              icon:
                typeof icon === "string"
                  ? icon.trim() || null
                  : null,
            }
          : {}),
        ...(sortOrder !== undefined
          ? { sortOrder: sortOrder as number }
          : {}),
      },
    });

    await writeAuditLog(
      req,
      "BUSINESS_CATEGORY_UPDATED",
      "BUSINESS_CATEGORY",
      category.id,
      {
        name: category.name,
        changedFields: Object.keys(body),
      }
    );

    res.status(200).json({
      status: "success",
      message: "Business category updated successfully.",
      data: category,
    });
  } catch (error) {
    if (getErrorCode(error) === "P2002") {
      sendError(res, 409, "A category with that name or slug already exists.");
      return;
    }

    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: DELETE BUSINESS CATEGORY
// DELETE /api/admin/businesses/categories/:id
// -----------------------------------------------------

export const deleteBusinessCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !id) {
      sendError(res, 400, "A valid category ID is required.");
      return;
    }

    const category = await prisma.businessCategory.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            businesses: true,
          },
        },
      },
    });

    if (!category) {
      sendError(res, 404, "Business category not found.");
      return;
    }

    if (category._count.businesses > 0) {
      res.status(409).json({
        status: "error",
        message:
          "This category still contains business listings. Move those businesses to another category before deleting it.",
        data: {
          businessCount: category._count.businesses,
        },
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          adminUserId: getAdmin(req)?.id,
          action: "BUSINESS_CATEGORY_DELETED",
          resourceType: "BUSINESS_CATEGORY",
          resourceId: category.id,
          details: {
            name: category.name,
            slug: category.slug,
          },
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
        },
      });

      await tx.businessCategory.delete({
        where: { id },
      });
    });

    res.status(200).json({
      status: "success",
      message: "Business category deleted successfully.",
      data: {
        id: category.id,
      },
    });
  } catch (error) {
    if (getErrorCode(error) === "P2003") {
      sendError(res, 409, "This category is still referenced by business listings.");
      return;
    }

    if (getErrorCode(error) === "P2025") {
      sendError(res, 404, "Business category not found.");
      return;
    }

    next(error);
  }
};
