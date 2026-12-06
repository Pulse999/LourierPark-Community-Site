import type { Request, Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../lib/prisma.js";

const CONTENT_TYPES = [
  "NEWS",
  "ANNOUNCEMENT",
  "MISSING_PERSON",
  "MISSING_PET",
  "SAFETY_ALERT",
] as const;

const CONTENT_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const;

const MISSING_ALERT_STATUSES = [
  "ACTIVE",
  "SIGHTED",
  "FOUND",
  "REUNITED",
  "CLOSED",
] as const;

type ContentType = (typeof CONTENT_TYPES)[number];
type ContentStatus = (typeof CONTENT_STATUSES)[number];
type MissingAlertStatus = (typeof MISSING_ALERT_STATUSES)[number];

type AlertFields = {
  lastSeenAt?: Date | null;
  lastSeenLocation?: string | null;
  personAge?: number | null;
  personDescription?: string | null;
  clothingDescription?: string | null;
  petName?: string | null;
  petSpecies?: string | null;
  petBreed?: string | null;
  petColor?: string | null;
  petDescription?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
};

const isContentType = (value: unknown): value is ContentType =>
  typeof value === "string" && CONTENT_TYPES.includes(value as ContentType);

const isContentStatus = (value: unknown): value is ContentStatus =>
  typeof value === "string" &&
  CONTENT_STATUSES.includes(value as ContentStatus);

const isMissingAlertStatus = (value: unknown): value is MissingAlertStatus =>
  typeof value === "string" &&
  MISSING_ALERT_STATUSES.includes(value as MissingAlertStatus);

const isMissingType = (type: ContentType): boolean =>
  type === "MISSING_PERSON" || type === "MISSING_PET";

const slugify = (value: string): string => {
  const normalized = value.normalize("NFKD").toLowerCase();
  let slug = "";
  let previousWasSeparator = true;

  for (const character of normalized) {
    const code = character.charCodeAt(0);

    // Ignore combining diacritical marks.
    if (code >= 0x0300 && code <= 0x036f) continue;

    const isLetter = code >= 97 && code <= 122;
    const isNumber = code >= 48 && code <= 57;

    if (isLetter || isNumber) {
      slug += character;
      previousWasSeparator = false;
    } else if (!previousWasSeparator) {
      slug += "-";
      previousWasSeparator = true;
    }
  }

  return slug.endsWith("-") ? slug.slice(0, -1) : slug;
};

const getAdmin = (req: Request) => (req as AuthenticatedRequest).admin;

const canPublish = (req: Request): boolean => {
  const admin = getAdmin(req);

  return Boolean(
    admin &&
    (admin.isSuperAdmin || admin.permissions.includes("content.publish")),
  );
};

const writeAuditLog = async (
  req: Request,
  action: string,
  resourceId: string,
  details?: Record<string, unknown>,
) => {
  const admin = getAdmin(req);

  if (!admin) return;

  await prisma.auditLog.create({
    data: {
      adminUserId: admin.id,
      action,
      resourceType: "COMMUNITY_POST",
      resourceId,
      details: details ? JSON.parse(JSON.stringify(details)) : undefined,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    },
  });
};

const generateUniqueSlug = async (
  title: string,
  excludeId?: string,
): Promise<string> => {
  const base = slugify(title);

  if (!base) {
    throw new Error("The title must contain letters or numbers.");
  }

  let slug = base;
  let counter = 2;

  while (
    await prisma.communityPost.findFirst({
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

const optionalStringFields = [
  "lastSeenLocation",
  "personDescription",
  "clothingDescription",
  "petName",
  "petSpecies",
  "petBreed",
  "petColor",
  "petDescription",
  "contactName",
  "contactPhone",
  "contactEmail",
] as const;

const isValidEmailAddress = (value: string): boolean => {
  const email = value.trim();

  if (!email || email.length > 254 || email.includes(" ")) return false;

  const atIndex = email.indexOf("@");
  if (
    atIndex <= 0 ||
    atIndex !== email.lastIndexOf("@") ||
    atIndex === email.length - 1
  ) {
    return false;
  }

  const localPart = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);

  if (
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..") ||
    !domain.includes(".")
  ) {
    return false;
  }

  return domain.split(".").every(
    (part) =>
      part.length > 0 &&
      !part.startsWith("-") &&
      !part.endsWith("-")
  );
};

const validateAlertFields = (body: Record<string, unknown>): string | null => {
  for (const field of optionalStringFields) {
    const value = body[field];

    if (value !== undefined && value !== null && typeof value !== "string") {
      return `${field} must be a string.`;
    }
  }

  if (
    typeof body.personAge === "number" &&
    (!Number.isInteger(body.personAge) ||
      body.personAge < 0 ||
      body.personAge > 120)
  ) {
    return "Person age must be a valid age between 0 and 120.";
  }

  if (
    body.personAge !== undefined &&
    body.personAge !== null &&
    typeof body.personAge !== "number"
  ) {
    return "Person age must be a number.";
  }

  if (body.lastSeenAt !== undefined && body.lastSeenAt !== null) {
    if (
      typeof body.lastSeenAt !== "string" ||
      Number.isNaN(Date.parse(body.lastSeenAt))
    ) {
      return "Last-seen date must be a valid date.";
    }
  }

  if (
    typeof body.contactEmail === "string" &&
    body.contactEmail.trim() &&
    !isValidEmailAddress(body.contactEmail)
  ) {
    return "Enter a valid contact email address.";
  }

  const maximumLengths: Record<string, number> = {
    lastSeenLocation: 300,
    personDescription: 2000,
    clothingDescription: 1500,
    petName: 120,
    petSpecies: 80,
    petBreed: 120,
    petColor: 120,
    petDescription: 2000,
    contactName: 150,
    contactPhone: 40,
    contactEmail: 254,
  };

  for (const [field, maximum] of Object.entries(maximumLengths)) {
    const value = body[field];

    if (typeof value === "string" && value.length > maximum) {
      return `${field} must be ${maximum} characters or fewer.`;
    }
  }

  return null;
};

const extractAlertFields = (body: Record<string, unknown>): AlertFields => {
  const fields: AlertFields = {};

  if (body.lastSeenAt !== undefined) {
    fields.lastSeenAt =
      body.lastSeenAt === null ? null : new Date(body.lastSeenAt as string);
  }

  if (body.lastSeenLocation !== undefined) {
    fields.lastSeenLocation =
      typeof body.lastSeenLocation === "string"
        ? body.lastSeenLocation.trim() || null
        : null;
  }

  if (body.personAge !== undefined) {
    fields.personAge =
      typeof body.personAge === "number" ? body.personAge : null;
  }

  for (const field of optionalStringFields) {
    if (field === "lastSeenLocation") continue;

    if (body[field] !== undefined) {
      const value = body[field];

      (fields as Record<string, unknown>)[field] =
        typeof value === "string" ? value.trim() || null : null;
    }
  }

  return fields;
};

const emptyAlertFields = {
  alertStatus: null,
  lastSeenAt: null,
  lastSeenLocation: null,
  personAge: null,
  personDescription: null,
  clothingDescription: null,
  petName: null,
  petSpecies: null,
  petBreed: null,
  petColor: null,
  petDescription: null,
  contactName: null,
  contactPhone: null,
  contactEmail: null,
};

// -----------------------------------------------------
// ADMIN: LIST POSTS
// GET /api/admin/news
// -----------------------------------------------------

export const getAdminPosts = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    const type = isContentType(req.query.type) ? req.query.type : undefined;

    const status = isContentStatus(req.query.status)
      ? req.query.status
      : undefined;

    const alertStatus = isMissingAlertStatus(req.query.alertStatus)
      ? req.query.alertStatus
      : undefined;

    const posts = await prisma.communityPost.findMany({
      where: {
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
        ...(alertStatus ? { alertStatus } : {}),
        ...(search
          ? {
              OR: [
                {
                  title: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  excerpt: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  lastSeenLocation: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  petName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        author: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.status(200).json({
      status: "ok",
      results: posts.length,
      data: posts,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: GET ONE POST
// GET /api/admin/news/:id
// -----------------------------------------------------

export const getAdminPostById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;

    if (typeof id !== "string") {
      res.status(400).json({
        status: "error",
        message: "Invalid post ID.",
      });
      return;
    }

    const post = await prisma.communityPost.findUnique({
      where: { id },
      include: {
        author: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!post) {
      res.status(404).json({
        status: "error",
        message: "Post not found.",
      });
      return;
    }

    res.status(200).json({
      status: "ok",
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: CREATE POST
// POST /api/admin/news
// -----------------------------------------------------

export const createPost = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const admin = getAdmin(req);

    if (!admin) {
      res.status(401).json({
        status: "error",
        message: "Authentication required.",
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;

    const type = body.type;
    const title = body.title;
    const excerpt = body.excerpt;
    const articleBody = body.body;
    const coverImage = body.coverImage;
    const isFeatured = body.isFeatured;
    const status = body.status;

    if (!isContentType(type)) {
      res.status(400).json({
        status: "error",
        message: "Select a valid content type.",
      });
      return;
    }

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 180
    ) {
      res.status(400).json({
        status: "error",
        message: "A title is required and must be 180 characters or fewer.",
      });
      return;
    }

    if (typeof articleBody !== "string" || !articleBody.trim()) {
      res.status(400).json({
        status: "error",
        message: "Article content is required.",
      });
      return;
    }

    if (
      excerpt !== undefined &&
      excerpt !== null &&
      (typeof excerpt !== "string" || excerpt.length > 500)
    ) {
      res.status(400).json({
        status: "error",
        message: "The excerpt must be 500 characters or fewer.",
      });
      return;
    }

    if (
      coverImage !== undefined &&
      coverImage !== null &&
      typeof coverImage !== "string"
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid cover image.",
      });
      return;
    }

    if (isFeatured !== undefined && typeof isFeatured !== "boolean") {
      res.status(400).json({
        status: "error",
        message: "Invalid featured setting.",
      });
      return;
    }

    const validationError = validateAlertFields(body);

    if (validationError) {
      res.status(400).json({
        status: "error",
        message: validationError,
      });
      return;
    }

    const requestedStatus = status ?? "DRAFT";

    if (!isContentStatus(requestedStatus)) {
      res.status(400).json({
        status: "error",
        message: "Invalid content status.",
      });
      return;
    }

    if (requestedStatus !== "DRAFT" && requestedStatus !== "PUBLISHED") {
      res.status(400).json({
        status: "error",
        message: "New posts can only be saved as drafts or published.",
      });
      return;
    }

    if (requestedStatus === "PUBLISHED" && !canPublish(req)) {
      res.status(403).json({
        status: "error",
        message: "You do not have permission to publish content.",
      });
      return;
    }

    const alertFields = isMissingType(type)
      ? extractAlertFields(body)
      : emptyAlertFields;

    const slug = await generateUniqueSlug(title.trim());

    const post = await prisma.communityPost.create({
      data: {
        type,
        title: title.trim(),
        slug,
        excerpt: typeof excerpt === "string" ? excerpt.trim() || null : null,
        body: articleBody,
        coverImage: typeof coverImage === "string" ? coverImage || null : null,
        isFeatured: typeof isFeatured === "boolean" ? isFeatured : false,
        status: requestedStatus,
        publishedAt: requestedStatus === "PUBLISHED" ? new Date() : null,
        ...alertFields,
        ...(isMissingType(type) ? { alertStatus: "ACTIVE" } : {}),
        authorId: admin.id,
      },
    });

    await writeAuditLog(
      req,
      requestedStatus === "PUBLISHED"
        ? "COMMUNITY_POST_PUBLISHED"
        : "COMMUNITY_POST_CREATED",
      post.id,
      {
        title: post.title,
        type: post.type,
        status: post.status,
        alertStatus: post.alertStatus,
      },
    );

    res.status(201).json({
      status: "ok",
      message:
        requestedStatus === "PUBLISHED"
          ? "Post published successfully."
          : "Draft saved successfully.",
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: UPDATE POST
// PATCH /api/admin/news/:id
// -----------------------------------------------------

export const updatePost = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const body = (req.body ?? {}) as Record<string, unknown>;

    if (typeof id !== "string") {
      res.status(400).json({
        status: "error",
        message: "Invalid post ID.",
      });
      return;
    }

    const existing = await prisma.communityPost.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({
        status: "error",
        message: "Post not found.",
      });
      return;
    }

    const { type, title, excerpt, coverImage, isFeatured } = body;

    const articleBody = body.body;

    if (type !== undefined && !isContentType(type)) {
      res.status(400).json({
        status: "error",
        message: "Invalid content type.",
      });
      return;
    }

    if (
      title !== undefined &&
      (typeof title !== "string" || !title.trim() || title.trim().length > 180)
    ) {
      res.status(400).json({
        status: "error",
        message: "The title must be between 1 and 180 characters.",
      });
      return;
    }

    if (
      excerpt !== undefined &&
      excerpt !== null &&
      (typeof excerpt !== "string" || excerpt.length > 500)
    ) {
      res.status(400).json({
        status: "error",
        message: "The excerpt must be 500 characters or fewer.",
      });
      return;
    }

    if (
      articleBody !== undefined &&
      (typeof articleBody !== "string" || !articleBody.trim())
    ) {
      res.status(400).json({
        status: "error",
        message: "Article content cannot be empty.",
      });
      return;
    }

    if (
      coverImage !== undefined &&
      coverImage !== null &&
      typeof coverImage !== "string"
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid cover image.",
      });
      return;
    }

    if (isFeatured !== undefined && typeof isFeatured !== "boolean") {
      res.status(400).json({
        status: "error",
        message: "Invalid featured setting.",
      });
      return;
    }

    const validationError = validateAlertFields(body);

    if (validationError) {
      res.status(400).json({
        status: "error",
        message: validationError,
      });
      return;
    }

    const nextType = (type ?? existing.type) as ContentType;

    const nextTitle =
      title === undefined ? existing.title : (title as string).trim();

    const slug =
      nextTitle !== existing.title
        ? await generateUniqueSlug(nextTitle, id)
        : existing.slug;

    const changingAwayFromMissing =
      isMissingType(existing.type as ContentType) && !isMissingType(nextType);

    const changingToMissing =
      !isMissingType(existing.type as ContentType) && isMissingType(nextType);

    const alertFields = isMissingType(nextType)
      ? extractAlertFields(body)
      : emptyAlertFields;

    const post = await prisma.communityPost.update({
      where: { id },
      data: {
        ...(type !== undefined ? { type: nextType } : {}),
        ...(title !== undefined ? { title: nextTitle, slug } : {}),
        ...(excerpt !== undefined
          ? {
              excerpt:
                typeof excerpt === "string" ? excerpt.trim() || null : null,
            }
          : {}),
        ...(articleBody !== undefined ? { body: articleBody as string } : {}),
        ...(coverImage !== undefined
          ? {
              coverImage:
                typeof coverImage === "string" ? coverImage || null : null,
            }
          : {}),
        ...(isFeatured !== undefined
          ? { isFeatured: isFeatured as boolean }
          : {}),
        ...alertFields,
        ...(changingToMissing ? { alertStatus: "ACTIVE" as const } : {}),
        ...(changingAwayFromMissing
          ? {
              alertStatus: null,
              lastSeenAt: null,
              lastSeenLocation: null,
              personAge: null,
              personDescription: null,
              clothingDescription: null,
              petName: null,
              petSpecies: null,
              petBreed: null,
              petColor: null,
              petDescription: null,
              contactName: null,
              contactPhone: null,
              contactEmail: null,
            }
          : {}),
      },
    });

    await writeAuditLog(req, "COMMUNITY_POST_UPDATED", post.id, {
      title: post.title,
      type: post.type,
      alertStatus: post.alertStatus,
    });

    res.status(200).json({
      status: "ok",
      message: "Post updated successfully.",
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: CHANGE PUBLICATION STATUS
// PATCH /api/admin/news/:id/status
// -----------------------------------------------------

export const updatePostStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const { status } = req.body ?? {};

    if (typeof id !== "string" || !isContentStatus(status)) {
      res.status(400).json({
        status: "error",
        message: "Invalid post ID or status.",
      });
      return;
    }

    if (status === "PUBLISHED" && !canPublish(req)) {
      res.status(403).json({
        status: "error",
        message: "You do not have permission to publish content.",
      });
      return;
    }

    const existing = await prisma.communityPost.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({
        status: "error",
        message: "Post not found.",
      });
      return;
    }

    const post = await prisma.communityPost.update({
      where: { id },
      data: {
        status,
        publishedAt:
          status === "PUBLISHED"
            ? (existing.publishedAt ?? new Date())
            : existing.publishedAt,
      },
    });

    await writeAuditLog(req, `COMMUNITY_POST_${status}`, post.id, {
      previousStatus: existing.status,
      newStatus: status,
    });

    res.status(200).json({
      status: "ok",
      message: `Post status changed to ${status.toLowerCase()}.`,
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: UPDATE MISSING PERSON / PET ALERT STATUS
// PATCH /api/admin/news/:id/alert-status
// -----------------------------------------------------

export const updateMissingAlertStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const { alertStatus } = req.body ?? {};

    if (typeof id !== "string" || !isMissingAlertStatus(alertStatus)) {
      res.status(400).json({
        status: "error",
        message: "Invalid post ID or alert status.",
      });
      return;
    }

    const existing = await prisma.communityPost.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({
        status: "error",
        message: "Post not found.",
      });
      return;
    }

    if (!isMissingType(existing.type as ContentType)) {
      res.status(400).json({
        status: "error",
        message:
          "Alert status can only be changed for missing-person or missing-pet posts.",
      });
      return;
    }

    const post = await prisma.communityPost.update({
      where: { id },
      data: { alertStatus },
    });

    await writeAuditLog(req, "MISSING_ALERT_STATUS_UPDATED", post.id, {
      previousAlertStatus: existing.alertStatus,
      newAlertStatus: alertStatus,
      title: post.title,
      type: post.type,
    });

    res.status(200).json({
      status: "ok",
      message: `Alert status changed to ${alertStatus.toLowerCase()}.`,
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: DELETE POST
// DELETE /api/admin/news/:id
// -----------------------------------------------------

export const deletePost = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;

    if (typeof id !== "string") {
      res.status(400).json({
        status: "error",
        message: "Invalid post ID.",
      });
      return;
    }

    const existing = await prisma.communityPost.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({
        status: "error",
        message: "Post not found.",
      });
      return;
    }

    const admin = getAdmin(req);

    await prisma.$transaction([
      prisma.auditLog.create({
        data: {
          adminUserId: admin?.id,
          action: "COMMUNITY_POST_DELETED",
          resourceType: "COMMUNITY_POST",
          resourceId: existing.id,
          details: {
            title: existing.title,
            type: existing.type,
            status: existing.status,
            alertStatus: existing.alertStatus,
          },
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
        },
      }),
      prisma.communityPost.delete({
        where: { id },
      }),
    ]);

    res.status(200).json({
      status: "ok",
      message: "Post deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUBLIC: LIST PUBLISHED POSTS
// GET /api/news
// -----------------------------------------------------

export const getPublishedPosts = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const type = isContentType(req.query.type) ? req.query.type : undefined;

    const posts = await prisma.communityPost.findMany({
      where: {
        status: "PUBLISHED",
        ...(type ? { type } : {}),
      },
      orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
      select: {
        id: true,
        type: true,
        title: true,
        slug: true,
        excerpt: true,
        coverImage: true,
        isFeatured: true,
        publishedAt: true,
        alertStatus: true,
        lastSeenAt: true,
        lastSeenLocation: true,
        personAge: true,
        personDescription: true,
        clothingDescription: true,
        petName: true,
        petSpecies: true,
        petBreed: true,
        petColor: true,
        petDescription: true,
        contactName: true,
        contactPhone: true,
        contactEmail: true,
      },
    });

    res.status(200).json({
      status: "ok",
      results: posts.length,
      data: posts,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUBLIC: GET ONE PUBLISHED POST
// GET /api/news/:slug
// -----------------------------------------------------

export const getPublishedPostBySlug = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { slug } = req.params;

    if (typeof slug !== "string") {
      res.status(400).json({
        status: "error",
        message: "Invalid post slug.",
      });
      return;
    }

    const post = await prisma.communityPost.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
      },
      select: {
        id: true,
        type: true,
        title: true,
        slug: true,
        excerpt: true,
        body: true,
        coverImage: true,
        isFeatured: true,
        publishedAt: true,
        alertStatus: true,
        lastSeenAt: true,
        lastSeenLocation: true,
        personAge: true,
        personDescription: true,
        clothingDescription: true,
        petName: true,
        petSpecies: true,
        petBreed: true,
        petColor: true,
        petDescription: true,
        contactName: true,
        contactPhone: true,
        contactEmail: true,
        author: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!post) {
      res.status(404).json({
        status: "error",
        message: "News article not found.",
      });
      return;
    }

    res.status(200).json({
      status: "ok",
      data: post,
    });
  } catch (error) {
    next(error);
  }
};
