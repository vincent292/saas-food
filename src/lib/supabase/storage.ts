import "server-only";
import {
  DeleteObjectsCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";
import { createAdminClient } from "./admin";

const supabaseBucketName = "restaurant-assets";
const defaultR2Region = "auto";
const privateUrlPrefix = "/api/storage/private";
const whatsappImageMaxBytes = 5 * 1024 * 1024;
const whatsappImageMaxSide = 1600;
const webpConvertibleMimeTypes = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/avif",
  "image/tiff",
  "image/heic",
  "image/heif",
  "image/bmp",
]);

async function ensureSilentWebp(file: File): Promise<File> {
  const mime = (file.type || "").toLowerCase();
  if (!mime.startsWith("image/") || mime === "image/webp" || mime === "image/svg+xml" || mime === "image/gif") {
    return file;
  }
  if (!webpConvertibleMimeTypes.has(mime)) {
    return file;
  }
  try {
    const buffer = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .webp({ quality: 92, smartSubsample: true, effort: 4 })
      .toBuffer();
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "imagen";
    return new File([arrayBuffer], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

let r2Client: S3Client | null = null;

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const publicBucket = process.env.R2_PUBLIC_BUCKET;
  const privateBucket = process.env.R2_PRIVATE_BUCKET;

  if (!accountId || !accessKeyId || !secretAccessKey || !publicBucket || !privateBucket) {
    return null;
  }

  return {
    endpoint: process.env.R2_ENDPOINT || `https://${accountId}.r2.cloudflarestorage.com`,
    accessKeyId,
    secretAccessKey,
    publicBucket,
    privateBucket,
    publicUrl: process.env.R2_PUBLIC_URL?.replace(/\/$/, "") || "",
    region: process.env.R2_REGION || defaultR2Region,
  };
}

function getR2Client() {
  const config = getR2Config();
  if (!config) {
    return null;
  }

  r2Client ??= new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return { client: r2Client, config };
}

function extensionFromFile(file: File) {
  const nameExtension = file.name.split(".").pop();
  if (nameExtension) {
    return nameExtension.toLowerCase();
  }

  return file.type.split("/").pop() || "bin";
}

export async function uploadPublicImage(file: File | null, folder: string, options?: { skipWebpConversion?: boolean }) {
  if (!file || file.size === 0) {
    return null;
  }

  const preparedFile = options?.skipWebpConversion ? file : await ensureSilentWebp(file);

  const r2 = getR2Client();
  if (r2) {
    if (!r2.config.publicUrl) {
      throw new Error("R2_PUBLIC_URL is required to upload public assets to R2.");
    }

    const extension = extensionFromFile(preparedFile);
    const path = `${folder}/${crypto.randomUUID()}.${extension}`;
    await putR2Object(r2.client, r2.config.publicBucket, path, preparedFile, "public, max-age=31536000, immutable");
    return `${r2.config.publicUrl}/${path}`;
  }

  const supabase = createAdminClient();
  if (!supabase) throw new Error("Public storage is not configured.");
  const extension = extensionFromFile(preparedFile);
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(supabaseBucketName).upload(path, preparedFile, {
    cacheControl: "3600",
    contentType: preparedFile.type,
    upsert: false,
  });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from(supabaseBucketName).getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadPublicWhatsAppImage(file: File | null, folder: string) {
  if (!file || file.size === 0) {
    return null;
  }

  const image = await createWhatsAppJpegFile(file);
  return uploadPublicImage(image, `${folder}/whatsapp`, { skipWebpConversion: true });
}

export async function uploadPrivateFile(file: File | null, folder: string) {
  if (!file || file.size === 0) {
    return null;
  }

  const preparedFile = await ensureSilentWebp(file);

  const r2 = getR2Client();
  if (!r2 || r2.config.privateBucket === r2.config.publicBucket) {
    throw new Error("Private storage is not configured.");
  }

  const extension = extensionFromFile(preparedFile);
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;
  await putR2Object(r2.client, r2.config.privateBucket, path, preparedFile, "private, no-store");
  return privateObjectUrl(path);
}

export async function uploadTemporaryPublicImage(file: File | null, folder: string, maxAgeSeconds = 60 * 60 * 24 * 2) {
  if (!file || file.size === 0) {
    return null;
  }

  const preparedFile = await ensureSilentWebp(file);

  const r2 = getR2Client();
  if (r2) {
    if (!r2.config.publicUrl) {
      throw new Error("R2_PUBLIC_URL is required to upload public assets to R2.");
    }

    const extension = extensionFromFile(preparedFile);
    const path = `${folder}/${crypto.randomUUID()}.${extension}`;
    await putR2Object(r2.client, r2.config.publicBucket, path, preparedFile, `public, max-age=${maxAgeSeconds}`, new Date(Date.now() + maxAgeSeconds * 1000));
    return `${r2.config.publicUrl}/${path}`;
  }

  return uploadPublicImage(preparedFile, folder);
}

export async function deletePublicFileUrl(url?: string | null) {
  if (!url) return;
  const r2 = getR2Client();
  if (!r2?.config.publicUrl) return;

  const publicPrefix = `${r2.config.publicUrl}/`;
  if (!url.startsWith(publicPrefix)) return;

  const key = decodeURIComponent(url.slice(publicPrefix.length));
  if (!key) return;

  await r2.client.send(
    new DeleteObjectCommand({
      Bucket: r2.config.publicBucket,
      Key: key,
    }),
  );
}

export async function getPrivateFileSignedUrl(path: string, options?: { downloadFileName?: string }) {
  const r2 = getR2Client();
  if (!r2 || r2.config.privateBucket === r2.config.publicBucket) {
    return null;
  }

  return getSignedUrl(
    r2.client,
    new GetObjectCommand({
      Bucket: r2.config.privateBucket,
      Key: path,
      ...(options?.downloadFileName ? { ResponseContentDisposition: attachmentDisposition(options.downloadFileName) } : {}),
    }),
    { expiresIn: 60 * 5 },
  );
}

async function putR2Object(client: S3Client, bucket: string, path: string, file: File, cacheControl: string, expiresAt?: Date) {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: path,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: file.type || "application/octet-stream",
      CacheControl: cacheControl,
      Expires: expiresAt,
    }),
  );
}

async function createWhatsAppJpegFile(file: File) {
  let quality = 86;
  let buffer = await renderWhatsAppJpeg(file, quality, whatsappImageMaxSide);

  while (buffer.byteLength > whatsappImageMaxBytes && quality > 48) {
    quality -= 8;
    buffer = await renderWhatsAppJpeg(file, quality, whatsappImageMaxSide);
  }

  if (buffer.byteLength > whatsappImageMaxBytes) {
    buffer = await renderWhatsAppJpeg(file, 48, 1200);
  }

  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;

  return new File([arrayBuffer], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
}

async function renderWhatsAppJpeg(file: File, quality: number, maxSide: number) {
  return sharp(Buffer.from(await file.arrayBuffer()))
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();
}

function privateObjectUrl(path: string) {
  return `${privateUrlPrefix}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function attachmentDisposition(fileName: string) {
  const safeName = (fileName || "comprobante").replace(/["\\\r\n]/g, "_");
  const asciiName = safeName.replace(/[^\x20-\x7e]/g, "_");
  return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`;
}

async function listStoragePaths(folder: string): Promise<string[]> {
  const admin = createAdminClient();
  if (!admin) throw new Error("storage-admin-required");
  const paths: string[] = [];
  for (let offset = 0;; offset += 100) {
    const { data, error } = await admin.storage.from(supabaseBucketName).list(folder, {
      limit: 100, offset, sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    for (const entry of data ?? []) {
      const path = `${folder}/${entry.name}`;
      if (entry.id || entry.metadata) paths.push(path);
      else paths.push(...await listStoragePaths(path));
    }
    if (!data || data.length < 100) return paths;
  }
}

async function deleteAssetFolder(folder: string, protectedPaths: ReadonlySet<string> = new Set()) {
  const admin = createAdminClient();
  if (!admin) throw new Error("storage-admin-required");
  const r2 = getR2Client();
  if (r2) {
    for (const bucket of new Set([r2.config.publicBucket, r2.config.privateBucket])) {
      await deleteR2Prefix(r2.client, bucket, `${folder}/`, protectedPaths);
    }
  }
  const paths = (await listStoragePaths(folder)).filter(path => !protectedPaths.has(path));
  for (let index = 0; index < paths.length; index += 100) {
    const { error } = await admin.storage.from(supabaseBucketName).remove(paths.slice(index, index + 100));
    if (error) throw error;
  }
  if ((await listStoragePaths(folder)).some(path => !protectedPaths.has(path))) throw new Error("storage-cleanup-incomplete");
}

export async function deleteRestaurantAssets(restaurantId: string, slug: string, protectedPaths: ReadonlySet<string> = new Set()) {
  for (const folder of new Set([`restaurants/${restaurantId}`, `restaurants/${slug}`])) {
    await deleteAssetFolder(folder, protectedPaths);
  }
}

export async function deleteOwnerBillingAssets(ownerId: string) {
  await deleteAssetFolder(`platform/owner-billing/${ownerId}`);
}

async function listR2Keys(client: S3Client, bucket: string, prefix: string) {
  const keys: string[] = [];
  let continuationToken: string | undefined;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: continuationToken }));
    keys.push(...(page.Contents ?? []).flatMap(entry => entry.Key ? [entry.Key] : []));
    continuationToken = page.NextContinuationToken;
  } while (continuationToken);
  return keys;
}

async function deleteR2Prefix(client: S3Client, bucket: string, prefix: string, protectedPaths: ReadonlySet<string>) {
  const keys = (await listR2Keys(client, bucket, prefix)).filter(key => !protectedPaths.has(key));
  for (let offset = 0; offset < keys.length; offset += 1000) {
    const objects = keys.slice(offset, offset + 1000).map(Key => ({ Key }));
    const result = await client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: objects } }));
    if (result.Errors?.length) throw new Error("r2-cleanup-incomplete");
  }
  if ((await listR2Keys(client, bucket, prefix)).some(key => !protectedPaths.has(key))) throw new Error("r2-cleanup-incomplete");
}
