import { BlobServiceClient } from "@azure/storage-blob";
import type { Readable } from "stream";

function getBlobServiceClient(): BlobServiceClient {
  const connStr = process.env.AZURE_STORAGE_CONNECTION_STRING;
  if (!connStr) throw new Error("AZURE_STORAGE_CONNECTION_STRING is not set");
  return BlobServiceClient.fromConnectionString(connStr);
}

export async function uploadBlob(
  containerName: string,
  blobName: string,
  stream: NodeJS.ReadableStream,
  contentType: string,
  size?: number,
): Promise<string> {
  const client = getBlobServiceClient();
  const containerClient = client.getContainerClient(containerName);
  await containerClient.createIfNotExists({ access: "blob" });
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  await blockBlobClient.uploadStream(stream as Readable, undefined, undefined, {
    blobHTTPHeaders: { blobContentType: contentType },
  });

  return blockBlobClient.url;
}

export async function downloadBlobToBuffer(blobUrl: string): Promise<Buffer> {
  const url = new URL(blobUrl);
  const parts = url.pathname.split("/").filter(Boolean);
  const containerName = parts[0];
  const blobName = parts.slice(1).join("/");

  const client = getBlobServiceClient();
  const containerClient = client.getContainerClient(containerName);
  const blobClient = containerClient.getBlobClient(blobName);

  return blobClient.downloadToBuffer();
}

export async function deleteBlob(blobUrl: string): Promise<void> {
  const url = new URL(blobUrl);
  const parts = url.pathname.split("/").filter(Boolean);
  const containerName = parts[0];
  const blobName = parts.slice(1).join("/");

  const client = getBlobServiceClient();
  const containerClient = client.getContainerClient(containerName);
  await containerClient.deleteBlob(blobName, { deleteSnapshots: "include" });
}
