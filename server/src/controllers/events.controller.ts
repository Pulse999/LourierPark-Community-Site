import type { Request, Response, NextFunction } from "express";
import { createHash, randomBytes } from "node:crypto";
import { put } from "@vercel/blob";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../lib/prisma.js";

const EVENT_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "CANCELLED",
  "COMPLETED",
  "ARCHIVED",
] as const;

const SUBMISSION_STATUSES = [
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
] as const;

const SUBMITTER_TYPES = ["RESIDENT", "ORGANISATION"] as const;

type EventStatus = (typeof EVENT_STATUSES)[number];
type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];
type SubmitterType = (typeof SUBMITTER_TYPES)[number];

const generateTrackingReference = (): string => {
  const value = randomBytes(20).toString("hex").toUpperCase();
  const groups = value.match(/.{1,8}/g) ?? [];
  return `LP-EVT-${groups.join("-")}`;
};

const normalizeTrackingReference = (value: string): string =>
  value.trim().toUpperCase().replace(/[\s-]/g, "");

const hashTrackingReference = (value: string): string =>
  createHash("sha256").update(normalizeTrackingReference(value)).digest("hex");

const getDefaultPublicStatusMessage = (status: SubmissionStatus): string => {
  switch (status) {
    case "PENDING":
      return "Your event suggestion has been received and is awaiting review.";
    case "UNDER_REVIEW":
      return "Your event suggestion is currently being reviewed by our team.";
    case "APPROVED":
      return "Your event suggestion has been approved and the event has been published.";
    case "REJECTED":
      return "Your event suggestion could not be approved. Please contact the community administrators if you need further information.";
    case "WITHDRAWN":
      return "This event suggestion has been withdrawn.";
  }
};

const isEventStatus = (value: unknown): value is EventStatus =>
  typeof value === "string" && EVENT_STATUSES.includes(value as EventStatus);

const isSubmissionStatus = (value: unknown): value is SubmissionStatus =>
  typeof value === "string" &&
  SUBMISSION_STATUSES.includes(value as SubmissionStatus);

const isSubmitterType = (value: unknown): value is SubmitterType =>
  typeof value === "string" && SUBMITTER_TYPES.includes(value as SubmitterType);

const getAdmin = (req: Request) => (req as AuthenticatedRequest).admin;

const canPublishEvents = (req: Request): boolean => {
  const admin = getAdmin(req);

  return Boolean(
    admin &&
    (admin.isSuperAdmin || admin.permissions.includes("events.publish")),
  );
};

const slugify = (value: string): string => {
  const normalized = value.slice(0, 180).normalize("NFKD").toLowerCase();

  let result = "";
  let previousWasHyphen = false;

  for (const character of normalized) {
    const code = character.charCodeAt(0);

    // Skip combining diacritical marks.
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

  return previousWasHyphen ? result.slice(0, -1) : result;
};

const generateUniqueSlug = async (
  title: string,
  excludeId?: string,
): Promise<string> => {
  const base = slugify(title);

  if (!base) {
    throw new Error("The event title must contain letters or numbers.");
  }

  let slug = base;
  let counter = 2;

  while (
    await prisma.communityEvent.findFirst({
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

const isValidEmail = (value: string): boolean => {
  const email = value.trim();
  for (const character of email) {
    if (character.trim() === "") {
      return false;
    }
  }

  if (email.length === 0 || email.length > 254) {
    return false;
  }

  const atIndex = email.indexOf("@");

  if (atIndex <= 0 || atIndex !== email.lastIndexOf("@") || atIndex > 64) {
    return false;
  }

  const localPart = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);

  if (!domain || domain.length > 253 || !domain.includes(".")) {
    return false;
  }

  if (
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..")
  ) {
    return false;
  }

  const domainParts = domain.split(".");

  return domainParts.every(
    (part) =>
      part.length > 0 &&
      part.length <= 63 &&
      !part.startsWith("-") &&
      !part.endsWith("-"),
  );
};

const parseDate = (value: unknown): Date | null => {
  if (typeof value !== "string" || !value.trim()) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const validateEventDates = (
  startAt: Date | null,
  endAt: Date | null,
): string | null => {
  if (!startAt) return "A valid event start date is required.";

  if (endAt && endAt <= startAt) {
    return "The event end date must be after the start date.";
  }

  return null;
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
      resourceType: "COMMUNITY_EVENT",
      resourceId,
      details: details ? JSON.parse(JSON.stringify(details)) : undefined,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    },
  });
};

const EVENT_POSTER_MAX_SIZE = 4 * 1024 * 1024;

const getSafePosterFilename = (value: string): string => {
  const cleaned = value
    .split(/[\\/]/)
    .pop()!
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);

  return cleaned || "event-poster";
};

const isAllowedEventPosterUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);

    return (
      parsed.protocol === "https:" &&
      parsed.hostname.endsWith(".public.blob.vercel-storage.com") &&
      parsed.pathname.startsWith("/community-event-posters/") &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
};

// -----------------------------------------------------
// PUBLIC: UPLOAD AN EVENT SUGGESTION POSTER
// POST /api/events/poster-upload
// -----------------------------------------------------

export const uploadEventPoster = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const contentType = req
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();
    const requestBody: unknown = req.body;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!contentType || !allowedTypes.includes(contentType)) {
      res.status(415).json({
        status: "error",
        message: "Only JPEG, PNG and WebP poster images are accepted.",
      });
      return;
    }

    if (!Buffer.isBuffer(requestBody) || requestBody.length === 0) {
      res.status(400).json({
        status: "error",
        message: "Please select a valid poster image.",
      });
      return;
    }

    if (requestBody.length > EVENT_POSTER_MAX_SIZE) {
      res.status(413).json({
        status: "error",
        message: "The poster image must be 4 MB or smaller.",
      });
      return;
    }

    const imageBuffer: Buffer = requestBody;
    const isJpeg =
      contentType === "image/jpeg" &&
      imageBuffer.length >= 3 &&
      imageBuffer[0] === 0xff &&
      imageBuffer[1] === 0xd8 &&
      imageBuffer[2] === 0xff;

    const isPng =
      contentType === "image/png" &&
      imageBuffer.length >= 8 &&
      imageBuffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

    const isWebp =
      contentType === "image/webp" &&
      imageBuffer.length >= 12 &&
      imageBuffer.toString("ascii", 0, 4) === "RIFF" &&
      imageBuffer.toString("ascii", 8, 12) === "WEBP";

    if (!isJpeg && !isPng && !isWebp) {
      res.status(400).json({
        status: "error",
        message: "The uploaded file does not match its image type.",
      });
      return;
    }

    const suppliedFilename = req.get("x-file-name") || "event-poster";
    const filename = getSafePosterFilename(suppliedFilename);

    const blob = await put(`community-event-posters/${filename}`, imageBuffer, {
      access: "public",
      addRandomSuffix: true,
      contentType,
    });

    res.status(201).json({
      status: "ok",
      message: "Event poster uploaded successfully.",
      data: {
        url: blob.url,
        pathname: blob.pathname,
      },
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUBLIC: LIST PUBLISHED EVENTS
// GET /api/events
// -----------------------------------------------------

export const getPublishedEvents = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    const categoryId =
      typeof req.query.categoryId === "string"
        ? req.query.categoryId
        : undefined;

    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);

    if (req.query.from && !from) {
      res.status(400).json({
        status: "error",
        message: "Invalid start-date filter.",
      });
      return;
    }

    if (req.query.to && !to) {
      res.status(400).json({
        status: "error",
        message: "Invalid end-date filter.",
      });
      return;
    }

    if (from && to && to < from) {
      res.status(400).json({
        status: "error",
        message: "The end-date filter must be after the start date.",
      });
      return;
    }

    const events = await prisma.communityEvent.findMany({
      where: {
        status: "PUBLISHED",
        ...(categoryId ? { categoryId } : {}),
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
                  description: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  venueName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
        ...(from || to
          ? {
              startAt: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      orderBy: [{ startAt: "asc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        coverImage: true,
        startAt: true,
        endAt: true,
        timezone: true,
        allDay: true,
        venueName: true,
        address: true,
        latitude: true,
        longitude: true,
        publishedAt: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    res.status(200).json({
      status: "ok",
      results: events.length,
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUBLIC: GET ONE PUBLISHED EVENT
// GET /api/events/:slug
// -----------------------------------------------------

export const getPublishedEventBySlug = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { slug } = req.params;

    if (typeof slug !== "string") {
      res.status(400).json({
        status: "error",
        message: "Invalid event slug.",
      });
      return;
    }

    const event = await prisma.communityEvent.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
      },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        coverImage: true,
        startAt: true,
        endAt: true,
        timezone: true,
        allDay: true,
        venueName: true,
        address: true,
        latitude: true,
        longitude: true,
        publishedAt: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
          },
        },
      },
    });

    if (!event) {
      res.status(404).json({
        status: "error",
        message: "Event not found.",
      });
      return;
    }

    res.status(200).json({
      status: "ok",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUBLIC: SUBMIT AN EVENT SUGGESTION
// POST /api/events/suggestions
// -----------------------------------------------------

export const submitEventSuggestion = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;

    const {
      eventTitle,
      description,
      coverImage,
      suggestedStartAt,
      suggestedEndAt,
      venueName,
      address,
      submitterType,
      submitterName,
      submitterEmail,
      submitterPhone,
      organisationName,
    } = body;

    if (
      typeof eventTitle !== "string" ||
      !eventTitle.trim() ||
      eventTitle.trim().length > 180
    ) {
      res.status(400).json({
        status: "error",
        message: "An event title is required (maximum 180 characters).",
      });
      return;
    }

    if (
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 10000
    ) {
      res.status(400).json({
        status: "error",
        message: "A description is required (maximum 10,000 characters).",
      });
      return;
    }

    const startAt = parseDate(suggestedStartAt);
    const endAt =
      suggestedEndAt === undefined ||
      suggestedEndAt === null ||
      suggestedEndAt === ""
        ? null
        : parseDate(suggestedEndAt);

    const dateError = validateEventDates(startAt, endAt);

    if (dateError) {
      res.status(400).json({
        status: "error",
        message: dateError,
      });
      return;
    }

    if (
      suggestedEndAt !== undefined &&
      suggestedEndAt !== null &&
      suggestedEndAt !== "" &&
      !endAt
    ) {
      res.status(400).json({
        status: "error",
        message: "The event end date is invalid.",
      });
      return;
    }

    if (!isSubmitterType(submitterType)) {
      res.status(400).json({
        status: "error",
        message:
          "Select whether you are submitting as a resident or organisation.",
      });
      return;
    }

    if (
      typeof submitterName !== "string" ||
      !submitterName.trim() ||
      submitterName.trim().length > 150
    ) {
      res.status(400).json({
        status: "error",
        message: "Your name is required (maximum 150 characters).",
      });
      return;
    }

    if (typeof submitterEmail !== "string" || !isValidEmail(submitterEmail)) {
      res.status(400).json({
        status: "error",
        message: "Enter a valid email address.",
      });
      return;
    }

    if (
      submitterPhone !== undefined &&
      submitterPhone !== null &&
      (typeof submitterPhone !== "string" || submitterPhone.length > 40)
    ) {
      res.status(400).json({
        status: "error",
        message: "The phone number must be 40 characters or fewer.",
      });
      return;
    }

    if (
      venueName !== undefined &&
      venueName !== null &&
      (typeof venueName !== "string" || venueName.length > 180)
    ) {
      res.status(400).json({
        status: "error",
        message: "The venue name must be 180 characters or fewer.",
      });
      return;
    }

    if (
      address !== undefined &&
      address !== null &&
      (typeof address !== "string" || address.length > 300)
    ) {
      res.status(400).json({
        status: "error",
        message: "The address must be 300 characters or fewer.",
      });
      return;
    }

    if (
      organisationName !== undefined &&
      organisationName !== null &&
      (typeof organisationName !== "string" || organisationName.length > 180)
    ) {
      res.status(400).json({
        status: "error",
        message: "The organisation name must be 180 characters or fewer.",
      });
      return;
    }

    if (
      submitterType === "ORGANISATION" &&
      (typeof organisationName !== "string" || !organisationName.trim())
    ) {
      res.status(400).json({
        status: "error",
        message:
          "An organisation name is required for organisation submissions.",
      });
      return;
    }

    if (
      coverImage !== undefined &&
      coverImage !== null &&
      (typeof coverImage !== "string" ||
        coverImage.length > 2048 ||
        !isAllowedEventPosterUrl(coverImage))
    ) {
      res.status(400).json({
        status: "error",
        message:
          "The event poster URL is invalid. Please upload the poster again.",
      });
      return;
    }

    // The raw reference is returned to the resident once. Only its hash is stored.
    const trackingReference = generateTrackingReference();
    const trackingReferenceHash = hashTrackingReference(trackingReference);

    const submission = await prisma.eventSubmission.create({
      data: {
        eventTitle: eventTitle.trim(),
        description: description.trim(),
        coverImage: typeof coverImage === "string" ? coverImage : null,
        suggestedStartAt: startAt!,
        suggestedEndAt: endAt,
        timezone: "Africa/Johannesburg",
        venueName:
          typeof venueName === "string" ? venueName.trim() || null : null,
        address: typeof address === "string" ? address.trim() || null : null,
        submitterType,
        submitterName: submitterName.trim(),
        submitterEmail: submitterEmail.trim().toLowerCase(),
        submitterPhone:
          typeof submitterPhone === "string"
            ? submitterPhone.trim() || null
            : null,
        organisationName:
          typeof organisationName === "string"
            ? organisationName.trim() || null
            : null,
        trackingReferenceHash,

        statusHistory: {
          create: {
            previousStatus: null,
            newStatus: "PENDING",
            publicMessage: getDefaultPublicStatusMessage("PENDING"),
          },
        },
      },
      select: {
        id: true,
        eventTitle: true,
        status: true,
        createdAt: true,
      },
    });
    res.status(201).json({
      status: "ok",
      message:
        "Your event suggestion has been submitted. Save your tracking reference to check its progress later.",
      data: { ...submission, trackingReference },
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUBLIC: TRACK AN EVENT SUGGESTION
// POST /api/events/track
// -----------------------------------------------------

export const trackEventSubmission = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const reference = body.trackingReference;

    if (
      typeof reference !== "string" ||
      reference.length > 100 ||
      !/^LP-EVT(?:-[A-F0-9]{8}){5}$/i.test(reference.trim())
    ) {
      res.status(400).json({
        status: "error",
        message: "Enter a valid event submission tracking reference.",
      });
      return;
    }

    const submission = await prisma.eventSubmission.findUnique({
      where: { trackingReferenceHash: hashTrackingReference(reference) },
      select: {
        eventTitle: true,
        suggestedStartAt: true,
        suggestedEndAt: true,
        timezone: true,
        status: true,
        createdAt: true,
        statusHistory: {
          where: { publicMessage: { not: null } },
          orderBy: { createdAt: "asc" },
          select: {
            previousStatus: true,
            newStatus: true,
            publicMessage: true,
            createdAt: true,
          },
        },
      },
    });

    if (!submission) {
      res.status(404).json({
        status: "error",
        message: "We could not find a submission with that tracking reference.",
      });
      return;
    }

    res.status(200).json({ status: "ok", data: submission });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: LIST EVENTS
// GET /api/admin/events
// -----------------------------------------------------

export const getAdminEvents = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    const status = isEventStatus(req.query.status)
      ? req.query.status
      : undefined;

    const events = await prisma.communityEvent.findMany({
      where: {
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
                  description: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  venueName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ startAt: "desc" }],
      include: {
        category: true,
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.status(200).json({
      status: "ok",
      results: events.length,
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: GET ONE EVENT
// GET /api/admin/events/:id
// -----------------------------------------------------

export const getAdminEventById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;

    if (typeof id !== "string") {
      res.status(400).json({
        status: "error",
        message: "Invalid event ID.",
      });
      return;
    }

    const event = await prisma.communityEvent.findUnique({
      where: { id },
      include: {
        category: true,
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!event) {
      res.status(404).json({
        status: "error",
        message: "Event not found.",
      });
      return;
    }

    res.status(200).json({
      status: "ok",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: CREATE EVENT
// POST /api/admin/events
// -----------------------------------------------------

export const createEvent = async (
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

    const {
      title,
      description,
      coverImage,
      startAt: rawStartAt,
      endAt: rawEndAt,
      allDay,
      venueName,
      address,
      latitude,
      longitude,
      categoryId,
      status: rawStatus,
    } = body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 180
    ) {
      res.status(400).json({
        status: "error",
        message: "An event title is required (maximum 180 characters).",
      });
      return;
    }

    if (typeof description !== "string" || !description.trim()) {
      res.status(400).json({
        status: "error",
        message: "An event description is required.",
      });
      return;
    }

    const startAt = parseDate(rawStartAt);
    const endAt =
      rawEndAt === undefined || rawEndAt === null || rawEndAt === ""
        ? null
        : parseDate(rawEndAt);

    const dateError = validateEventDates(startAt, endAt);

    if (dateError) {
      res.status(400).json({
        status: "error",
        message: dateError,
      });
      return;
    }

    if (
      rawEndAt !== undefined &&
      rawEndAt !== null &&
      rawEndAt !== "" &&
      !endAt
    ) {
      res.status(400).json({
        status: "error",
        message: "The event end date is invalid.",
      });
      return;
    }

    if (allDay !== undefined && typeof allDay !== "boolean") {
      res.status(400).json({
        status: "error",
        message: "The all-day setting must be true or false.",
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
      venueName !== undefined &&
      venueName !== null &&
      (typeof venueName !== "string" || venueName.length > 180)
    ) {
      res.status(400).json({
        status: "error",
        message: "The venue name must be 180 characters or fewer.",
      });
      return;
    }

    if (
      address !== undefined &&
      address !== null &&
      (typeof address !== "string" || address.length > 300)
    ) {
      res.status(400).json({
        status: "error",
        message: "The address must be 300 characters or fewer.",
      });
      return;
    }

    if (
      latitude !== undefined &&
      latitude !== null &&
      (typeof latitude !== "number" || latitude < -90 || latitude > 90)
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid event latitude.",
      });
      return;
    }

    if (
      longitude !== undefined &&
      longitude !== null &&
      (typeof longitude !== "number" || longitude < -180 || longitude > 180)
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid event longitude.",
      });
      return;
    }

    if (
      categoryId !== undefined &&
      categoryId !== null &&
      typeof categoryId !== "string"
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid event category.",
      });
      return;
    }

    if (categoryId) {
      const category = await prisma.eventCategory.findUnique({
        where: { id: categoryId as string },
        select: { id: true },
      });

      if (!category) {
        res.status(400).json({
          status: "error",
          message: "The selected event category does not exist.",
        });
        return;
      }
    }

    const status = rawStatus ?? "DRAFT";

    if (status !== "DRAFT" && status !== "PUBLISHED") {
      res.status(400).json({
        status: "error",
        message: "New events can only be saved as drafts or published.",
      });
      return;
    }

    if (status === "PUBLISHED" && !canPublishEvents(req)) {
      res.status(403).json({
        status: "error",
        message: "You do not have permission to publish events.",
      });
      return;
    }

    const slug = await generateUniqueSlug(title.trim());

    const event = await prisma.communityEvent.create({
      data: {
        title: title.trim(),
        slug,
        description: description.trim(),
        coverImage:
          typeof coverImage === "string" ? coverImage.trim() || null : null,
        startAt: startAt!,
        endAt,
        timezone: "Africa/Johannesburg",
        allDay: typeof allDay === "boolean" ? allDay : false,
        venueName:
          typeof venueName === "string" ? venueName.trim() || null : null,
        address: typeof address === "string" ? address.trim() || null : null,
        latitude: typeof latitude === "number" ? latitude : null,
        longitude: typeof longitude === "number" ? longitude : null,
        categoryId:
          typeof categoryId === "string" && categoryId ? categoryId : null,
        status: status as EventStatus,
        publishedAt: status === "PUBLISHED" ? new Date() : null,
        createdById: admin.id,
      },
    });

    await writeAuditLog(
      req,
      status === "PUBLISHED"
        ? "COMMUNITY_EVENT_PUBLISHED"
        : "COMMUNITY_EVENT_CREATED",
      event.id,
      {
        title: event.title,
        status: event.status,
      },
    );

    res.status(201).json({
      status: "ok",
      message:
        status === "PUBLISHED"
          ? "Event published successfully."
          : "Event draft saved successfully.",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: UPDATE EVENT
// PATCH /api/admin/events/:id
// -----------------------------------------------------

export const updateEvent = async (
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
        message: "Invalid event ID.",
      });
      return;
    }

    const existing = await prisma.communityEvent.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({
        status: "error",
        message: "Event not found.",
      });
      return;
    }

    const {
      title,
      description,
      coverImage,
      startAt: rawStartAt,
      endAt: rawEndAt,
      allDay,
      venueName,
      address,
      latitude,
      longitude,
      categoryId,
    } = body;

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
      description !== undefined &&
      (typeof description !== "string" || !description.trim())
    ) {
      res.status(400).json({
        status: "error",
        message: "The event description cannot be empty.",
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

    if (allDay !== undefined && typeof allDay !== "boolean") {
      res.status(400).json({
        status: "error",
        message: "The all-day setting must be true or false.",
      });
      return;
    }

    if (
      venueName !== undefined &&
      venueName !== null &&
      (typeof venueName !== "string" || venueName.length > 180)
    ) {
      res.status(400).json({
        status: "error",
        message: "The venue name must be 180 characters or fewer.",
      });
      return;
    }

    if (
      address !== undefined &&
      address !== null &&
      (typeof address !== "string" || address.length > 300)
    ) {
      res.status(400).json({
        status: "error",
        message: "The address must be 300 characters or fewer.",
      });
      return;
    }

    if (
      latitude !== undefined &&
      latitude !== null &&
      (typeof latitude !== "number" || latitude < -90 || latitude > 90)
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid event latitude.",
      });
      return;
    }

    if (
      longitude !== undefined &&
      longitude !== null &&
      (typeof longitude !== "number" || longitude < -180 || longitude > 180)
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid event longitude.",
      });
      return;
    }

    if (
      categoryId !== undefined &&
      categoryId !== null &&
      typeof categoryId !== "string"
    ) {
      res.status(400).json({
        status: "error",
        message: "Invalid event category.",
      });
      return;
    }

    if (categoryId) {
      const category = await prisma.eventCategory.findUnique({
        where: { id: categoryId as string },
        select: { id: true },
      });

      if (!category) {
        res.status(400).json({
          status: "error",
          message: "The selected event category does not exist.",
        });
        return;
      }
    }

    const nextStartAt =
      rawStartAt === undefined ? existing.startAt : parseDate(rawStartAt);

    const nextEndAt =
      rawEndAt === undefined
        ? existing.endAt
        : rawEndAt === null || rawEndAt === ""
          ? null
          : parseDate(rawEndAt);

    const dateError = validateEventDates(nextStartAt, nextEndAt);

    if (dateError) {
      res.status(400).json({
        status: "error",
        message: dateError,
      });
      return;
    }

    if (
      rawEndAt !== undefined &&
      rawEndAt !== null &&
      rawEndAt !== "" &&
      !nextEndAt
    ) {
      res.status(400).json({
        status: "error",
        message: "The event end date is invalid.",
      });
      return;
    }

    if (rawStartAt !== undefined && !parseDate(rawStartAt)) {
      res.status(400).json({
        status: "error",
        message: "The event start date is invalid.",
      });
      return;
    }

    const nextTitle = typeof title === "string" ? title.trim() : existing.title;

    const slug =
      nextTitle !== existing.title
        ? await generateUniqueSlug(nextTitle, id)
        : existing.slug;

    const event = await prisma.communityEvent.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title: nextTitle, slug } : {}),
        ...(description !== undefined
          ? { description: (description as string).trim() }
          : {}),
        ...(coverImage !== undefined
          ? {
              coverImage:
                typeof coverImage === "string"
                  ? coverImage.trim() || null
                  : null,
            }
          : {}),
        ...(rawStartAt !== undefined ? { startAt: nextStartAt! } : {}),
        ...(rawEndAt !== undefined ? { endAt: nextEndAt } : {}),
        ...(allDay !== undefined ? { allDay: allDay as boolean } : {}),
        ...(venueName !== undefined
          ? {
              venueName:
                typeof venueName === "string" ? venueName.trim() || null : null,
            }
          : {}),
        ...(address !== undefined
          ? {
              address:
                typeof address === "string" ? address.trim() || null : null,
            }
          : {}),
        ...(latitude !== undefined
          ? { latitude: typeof latitude === "number" ? latitude : null }
          : {}),
        ...(longitude !== undefined
          ? { longitude: typeof longitude === "number" ? longitude : null }
          : {}),
        ...(categoryId !== undefined
          ? {
              categoryId:
                typeof categoryId === "string" && categoryId
                  ? categoryId
                  : null,
            }
          : {}),
      },
    });

    await writeAuditLog(req, "COMMUNITY_EVENT_UPDATED", event.id, {
      title: event.title,
      status: event.status,
    });

    res.status(200).json({
      status: "ok",
      message: "Event updated successfully.",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: UPDATE EVENT STATUS
// PATCH /api/admin/events/:id/status
// -----------------------------------------------------

export const updateEventStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const { status } = req.body ?? {};

    if (typeof id !== "string" || !isEventStatus(status)) {
      res.status(400).json({
        status: "error",
        message: "Invalid event ID or status.",
      });
      return;
    }

    if (status === "PUBLISHED" && !canPublishEvents(req)) {
      res.status(403).json({
        status: "error",
        message: "You do not have permission to publish events.",
      });
      return;
    }

    const existing = await prisma.communityEvent.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({
        status: "error",
        message: "Event not found.",
      });
      return;
    }

    const event = await prisma.communityEvent.update({
      where: { id },
      data: {
        status,
        publishedAt:
          status === "PUBLISHED"
            ? (existing.publishedAt ?? new Date())
            : existing.publishedAt,
      },
    });

    await writeAuditLog(req, `COMMUNITY_EVENT_${status}`, event.id, {
      previousStatus: existing.status,
      newStatus: status,
    });

    res.status(200).json({
      status: "ok",
      message: `Event status changed to ${status.toLowerCase()}.`,
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: DELETE EVENT
// DELETE /api/admin/events/:id
// -----------------------------------------------------

export const deleteEvent = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;

    if (typeof id !== "string") {
      res.status(400).json({
        status: "error",
        message: "Invalid event ID.",
      });
      return;
    }

    const existing = await prisma.communityEvent.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({
        status: "error",
        message: "Event not found.",
      });
      return;
    }

    const admin = getAdmin(req);

    await prisma.$transaction([
      prisma.auditLog.create({
        data: {
          adminUserId: admin?.id,
          action: "COMMUNITY_EVENT_DELETED",
          resourceType: "COMMUNITY_EVENT",
          resourceId: existing.id,
          details: {
            title: existing.title,
            status: existing.status,
          },
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
        },
      }),
      prisma.communityEvent.delete({
        where: { id },
      }),
    ]);

    res.status(200).json({
      status: "ok",
      message: "Event deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: LIST EVENT SUBMISSIONS
// GET /api/admin/events/submissions
// -----------------------------------------------------

export const getEventSubmissions = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const status = isSubmissionStatus(req.query.status)
      ? req.query.status
      : undefined;

    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    const submissions = await prisma.eventSubmission.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                {
                  eventTitle: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  submitterName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  submitterEmail: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }],
      include: {
        reviewer: {
          select: {
            id: true,
            name: true,
          },
        },
        publishedEvent: {
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
          },
        },
      },
    });

    res.status(200).json({
      status: "ok",
      results: submissions.length,
      data: submissions,
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// ADMIN: REVIEW EVENT SUBMISSION
// PATCH /api/admin/events/submissions/:id/review
// -----------------------------------------------------

export const reviewEventSubmission = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const admin = getAdmin(req);
    if (!admin) {
      res
        .status(401)
        .json({ status: "error", message: "Authentication required." });
      return;
    }

    const { id } = req.params;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const { status, reviewNotes, publicMessage } = body;

    if (
      typeof id !== "string" ||
      (status !== "UNDER_REVIEW" &&
        status !== "APPROVED" &&
        status !== "REJECTED")
    ) {
      res.status(400).json({
        status: "error",
        message: "Select a valid submission review status.",
      });
      return;
    }

    if (
      reviewNotes !== undefined &&
      reviewNotes !== null &&
      (typeof reviewNotes !== "string" || reviewNotes.length > 2000)
    ) {
      res.status(400).json({
        status: "error",
        message: "Review notes must be 2,000 characters or fewer.",
      });
      return;
    }

    if (
      publicMessage !== undefined &&
      publicMessage !== null &&
      (typeof publicMessage !== "string" || publicMessage.trim().length > 2000)
    ) {
      res.status(400).json({
        status: "error",
        message: "Public update messages must be 2,000 characters or fewer.",
      });
      return;
    }

    const existing = await prisma.eventSubmission.findUnique({ where: { id } });
    if (!existing) {
      res
        .status(404)
        .json({ status: "error", message: "Event submission not found." });
      return;
    }

    if (
      existing.status === "APPROVED" ||
      existing.status === "REJECTED" ||
      existing.status === "WITHDRAWN"
    ) {
      res.status(400).json({
        status: "error",
        message: "This submission has already been resolved.",
      });
      return;
    }

    if (status === "APPROVED" && !canPublishEvents(req)) {
      res.status(403).json({
        status: "error",
        message: "You do not have permission to approve and publish events.",
      });
      return;
    }

    const nextPublicMessage =
      typeof publicMessage === "string" && publicMessage.trim()
        ? publicMessage.trim()
        : getDefaultPublicStatusMessage(status);

    if (status === "UNDER_REVIEW" || status === "REJECTED") {
      const submission = await prisma.$transaction(async (tx) => {
        const updated = await tx.eventSubmission.update({
          where: { id },
          data: {
            status,
            reviewerId: admin.id,
            reviewNotes:
              typeof reviewNotes === "string"
                ? reviewNotes.trim() || null
                : existing.reviewNotes,
            reviewedAt: new Date(),
          },
        });

        await tx.eventSubmissionStatusHistory.create({
          data: {
            submissionId: id,
            previousStatus: existing.status,
            newStatus: status,
            publicMessage: nextPublicMessage,
            changedById: admin.id,
          },
        });

        await tx.auditLog.create({
          data: {
            adminUserId: admin.id,
            action:
              status === "UNDER_REVIEW"
                ? "EVENT_SUBMISSION_UNDER_REVIEW"
                : "EVENT_SUBMISSION_REJECTED",
            resourceType: "EVENT_SUBMISSION",
            resourceId: id,
            details: {
              eventTitle: updated.eventTitle,
              previousStatus: existing.status,
              newStatus: status,
            },
            ipAddress: req.ip,
            userAgent: req.get("user-agent"),
          },
        });

        return updated;
      });

      res.status(200).json({
        status: "ok",
        message:
          status === "UNDER_REVIEW"
            ? "Submission marked as under review."
            : "Event suggestion rejected.",
        data: submission,
      });
      return;
    }

    const slug = await generateUniqueSlug(existing.eventTitle);
    const result = await prisma.$transaction(async (tx) => {
      const event = await tx.communityEvent.create({
        data: {
          title: existing.eventTitle,
          slug,
          description: existing.description,
          coverImage: existing.coverImage,
          startAt: existing.suggestedStartAt,
          endAt: existing.suggestedEndAt,
          timezone: existing.timezone,
          allDay: false,
          venueName: existing.venueName,
          address: existing.address,
          status: "PUBLISHED",
          publishedAt: new Date(),
          createdById: admin.id,
          sourceSubmissionId: existing.id,
        },
      });

      const submission = await tx.eventSubmission.update({
        where: { id },
        data: {
          status: "APPROVED",
          reviewerId: admin.id,
          reviewNotes:
            typeof reviewNotes === "string"
              ? reviewNotes.trim() || null
              : existing.reviewNotes,
          reviewedAt: new Date(),
        },
      });

      await tx.eventSubmissionStatusHistory.create({
        data: {
          submissionId: id,
          previousStatus: existing.status,
          newStatus: "APPROVED",
          publicMessage: nextPublicMessage,
          changedById: admin.id,
        },
      });

      await tx.auditLog.create({
        data: {
          adminUserId: admin.id,
          action: "EVENT_SUBMISSION_APPROVED",
          resourceType: "EVENT_SUBMISSION",
          resourceId: submission.id,
          details: {
            eventTitle: submission.eventTitle,
            publishedEventId: event.id,
            previousStatus: existing.status,
            newStatus: "APPROVED",
          },
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
        },
      });

      return { event, submission };
    });

    res.status(200).json({
      status: "ok",
      message: "Suggestion approved and event published successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
