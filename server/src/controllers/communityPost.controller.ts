
import type { Request, Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../lib/prisma.js";

const CONTENT_TYPES = ["NEWS", "ANNOUNCEMENT"] as const;

const CONTENT_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const;

type ContentType = (typeof CONTENT_TYPES)[number];
type ContentStatus = (typeof CONTENT_STATUSES)[number];

const isContentType = (value: unknown): value is ContentType =>
  typeof value === "string" &&
  CONTENT_TYPES.includes(value as ContentType);

const isContentStatus = (value: unknown): value is ContentStatus =>
  typeof value === "string" &&
  CONTENT_STATUSES.includes(value as ContentStatus);

const slugify = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const getAdmin = (req: Request) =>
  (req as AuthenticatedRequest).admin;

const canPublish = (req: Request): boolean => {
  const admin = getAdmin(req);

  return Boolean(
    admin &&
      (admin.isSuperAdmin ||
        admin.permissions.includes("content.publish"))
  );
};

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
      resourceType: "COMMUNITY_POST",
      resourceId,
      details: details
        ? JSON.parse(JSON.stringify(details))
        : undefined,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    },
  });
};

const generateUniqueSlug = async (
  title: string,
  excludeId?: string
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

// -----------------------------------------------------
// ADMIN: LIST POSTS
// GET /api/admin/news
// -----------------------------------------------------

export const getAdminPosts = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    const type = isContentType(req.query.type)
      ? req.query.type
      : undefined;

    const status = isContentStatus(req.query.status)
      ? req.query.status
      : undefined;

    const posts = await prisma.communityPost.findMany({
      where: {
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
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
  next: NextFunction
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
  next: NextFunction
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

    const {
      type,
      title,
      excerpt,
      body,
      coverImage,
      isFeatured,
      status,
    } = req.body ?? {};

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
        message:
          "A title is required and must be 180 characters or fewer.",
      });
      return;
    }

    if (typeof body !== "string" || !body.trim()) {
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

    if (
      isFeatured !== undefined &&
      typeof isFeatured !== "boolean"
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid featured setting.",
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

    if (
      requestedStatus !== "DRAFT" &&
      requestedStatus !== "PUBLISHED"
    ) {
      res.status(400).json({
        status: "error",
        message:
          "New posts can only be saved as drafts or published.",
      });
      return;
    }

    // Only administrators with publishing permission may publish.
    if (
      requestedStatus === "PUBLISHED" &&
      !canPublish(req)
    ) {
      res.status(403).json({
        status: "error",
        message: "You do not have permission to publish content.",
      });
      return;
    }

    const slug = await generateUniqueSlug(title.trim());

    const post = await prisma.communityPost.create({
      data: {
        type,
        title: title.trim(),
        slug,
        excerpt: excerpt?.trim() || null,
        body,
        coverImage: coverImage || null,
        isFeatured: isFeatured ?? false,
        status: requestedStatus,
        publishedAt:
          requestedStatus === "PUBLISHED" ? new Date() : null,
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
      }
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
  next: NextFunction
) => {
  try {
    const { id } = req.params;

    const {
      type,
      title,
      excerpt,
      body,
      coverImage,
      isFeatured,
    } = req.body ?? {};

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

    if (type !== undefined && !isContentType(type)) {
      res.status(400).json({
        status: "error",
        message: "Invalid content type.",
      });
      return;
    }

    if (
      title !== undefined &&
      (typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 180)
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
      body !== undefined &&
      (typeof body !== "string" || !body.trim())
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

    if (
      isFeatured !== undefined &&
      typeof isFeatured !== "boolean"
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid featured setting.",
      });
      return;
    }

    const nextTitle =
      title === undefined ? existing.title : title.trim();

    const slug =
      nextTitle !== existing.title
        ? await generateUniqueSlug(nextTitle, id)
        : existing.slug;

    const post = await prisma.communityPost.update({
      where: { id },
      data: {
        ...(type !== undefined ? { type } : {}),
        ...(title !== undefined
          ? { title: nextTitle, slug }
          : {}),
        ...(excerpt !== undefined
          ? { excerpt: excerpt?.trim() || null }
          : {}),
        ...(body !== undefined ? { body } : {}),
        ...(coverImage !== undefined
          ? { coverImage: coverImage || null }
          : {}),
        ...(isFeatured !== undefined ? { isFeatured } : {}),
      },
    });

    await writeAuditLog(
      req,
      "COMMUNITY_POST_UPDATED",
      post.id,
      {
        title: post.title,
        type: post.type,
      }
    );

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
// ADMIN: CHANGE POST STATUS
// PATCH /api/admin/news/:id/status
// -----------------------------------------------------

export const updatePostStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const { status } = req.body ?? {};

    if (
      typeof id !== "string" ||
      !isContentStatus(status)
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid post ID or status.",
      });
      return;
    }

    // Publishing and republishing require explicit permission.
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
            ? existing.publishedAt ?? new Date()
            : existing.publishedAt,
      },
    });

    await writeAuditLog(
      req,
      `COMMUNITY_POST_${status}`,
      post.id,
      {
        previousStatus: existing.status,
        newStatus: status,
      }
    );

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
// ADMIN: DELETE POST
// DELETE /api/admin/news/:id
// -----------------------------------------------------

export const deletePost = async (
  req: Request,
  res: Response,
  next: NextFunction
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
  next: NextFunction
) => {
  try {
    const type = isContentType(req.query.type)
      ? req.query.type
      : undefined;

    const posts = await prisma.communityPost.findMany({
      where: {
        status: "PUBLISHED",
        ...(type ? { type } : {}),
      },
      orderBy: [
        { isFeatured: "desc" },
        { publishedAt: "desc" },
      ],
      select: {
        id: true,
        type: true,
        title: true,
        slug: true,
        excerpt: true,
        coverImage: true,
        isFeatured: true,
        publishedAt: true,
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
  next: NextFunction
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
