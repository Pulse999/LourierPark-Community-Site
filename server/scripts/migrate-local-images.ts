
import "dotenv/config";

import { createHash } from "node:crypto";
import {
  readdir,
  readFile,
  stat,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { del, put } from "@vercel/blob";

import { prisma } from "../src/lib/prisma.js";

const scriptDirectory = path.dirname(
  fileURLToPath(import.meta.url)
);

const IMAGE_DIRECTORY = path.resolve(
  scriptDirectory,
  "../../public/images"
);

const DRY_RUN =
  process.env.MIGRATION_DRY_RUN === "true";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

type MigrationFile = {
  absolutePath: string;
  relativePath: string;
  filename: string;
  size: number;
  mimeType: string;
};

type MigrationResult = {
  uploaded: number;
  skipped: number;
  failed: number;
};

const getImageFiles = async (
  directory: string
): Promise<string[]> => {
  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...await getImageFiles(fullPath));
      continue;
    }

    if (entry.isFile()) {
      const extension = path.extname(entry.name).toLowerCase();

      if (MIME_TYPES[extension]) {
        files.push(fullPath);
      }
    }
  }

  return files.sort((a, b) => a.localeCompare(b));
};

const getFileDetails = async (
  absolutePath: string
): Promise<MigrationFile> => {
  const fileStats = await stat(absolutePath);

  const extension = path.extname(absolutePath).toLowerCase();
  const mimeType = MIME_TYPES[extension];

  if (!mimeType) {
    throw new Error(`Unsupported image extension: ${extension}`);
  }

  const relativePath = path.relative(
    IMAGE_DIRECTORY,
    absolutePath
  );

  return {
    absolutePath,
    relativePath,
    filename: path.basename(absolutePath),
    size: fileStats.size,
    mimeType,
  };
};

const getFileHash = (buffer: Buffer): string => {
  return createHash("sha256")
    .update(buffer)
    .digest("hex");
};

const migrateImage = async (
  file: MigrationFile,
  result: MigrationResult
): Promise<void> => {
  let uploadedBlobUrl: string | undefined;

  try {
    const buffer = await readFile(file.absolutePath);
    const hash = getFileHash(buffer);

    // Avoid registering an image already present with the
    // same filename, file size and MIME type.
    const existingAsset = await prisma.mediaAsset.findFirst({
      where: {
        filename: file.filename,
        size: file.size,
        mimeType: file.mimeType,
        type: "IMAGE",
      },
      select: {
        id: true,
      },
    });

    if (existingAsset) {
      console.log(
        `SKIPPED  ${file.relativePath} (already registered)`
      );

      result.skipped++;
      return;
    }

    const blobPath = [
      "community-media",
      "migrated",
      file.relativePath.split(path.sep).join("/"),
    ].join("/");

    if (DRY_RUN) {
      console.log(
        `DRY RUN  ${file.relativePath} (${hash.slice(0, 12)})`
      );

      result.skipped++;
      return;
    }

    const blob = await put(blobPath, buffer, {
      access: "public",
      addRandomSuffix: true,
      contentType: file.mimeType,
    });

    uploadedBlobUrl = blob.url;

    await prisma.mediaAsset.create({
      data: {
        filename: file.filename,
        url: blob.url,
        mimeType: file.mimeType,
        type: "IMAGE",
        size: buffer.length,
      },
    });

    console.log(
      `UPLOADED ${file.relativePath}`
    );

    result.uploaded++;
  } catch (error) {
    if (uploadedBlobUrl) {
      try {
        await del(uploadedBlobUrl);
      } catch (cleanupError) {
        console.error(
          `WARNING: Could not remove orphaned Blob for ${file.relativePath}:`,
          cleanupError
        );
      }
    }

    console.error(
      `FAILED   ${file.relativePath}:`,
      error instanceof Error ? error.message : error
    );

    result.failed++;
  }
};

const main = async (): Promise<void> => {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !DRY_RUN) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN is missing. Check your server environment."
    );
  }

  console.log("\n======================================");
  console.log(" LOURIERPARK IMAGE MIGRATION");
  console.log("======================================\n");

  console.log(`Image directory: ${IMAGE_DIRECTORY}`);
  console.log(`Dry run: ${DRY_RUN ? "YES" : "NO"}`);

  const files = await getImageFiles(IMAGE_DIRECTORY);

  console.log(`\nFound ${files.length} image files.\n`);

  if (files.length === 0) {
    console.log("No images were found.");
    return;
  }

  const result: MigrationResult = {
    uploaded: 0,
    skipped: 0,
    failed: 0,
  };

  for (const absolutePath of files) {
    const file = await getFileDetails(absolutePath);

    await migrateImage(file, result);
  }

  console.log("\n======================================");
  console.log(" MIGRATION SUMMARY");
  console.log("======================================");
  console.log(`Total files: ${files.length}`);
  console.log(`Uploaded:    ${result.uploaded}`);
  console.log(`Skipped:     ${result.skipped}`);
  console.log(`Failed:      ${result.failed}`);
  console.log("======================================\n");

  if (result.failed > 0) {
    process.exitCode = 1;
  }
};

main()
  .catch((error) => {
    console.error("\nMigration stopped:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
