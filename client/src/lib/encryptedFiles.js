import api from "../api/api.js";
import { decryptFile } from "../crypto/files.js";
import { IMAGE_TYPES } from "./images.js";
import { AUDIO_TYPES, VIDEO_TYPES, baseType } from "./attachments.js";

// fileId -> Promise<object URL>: each attachment is downloaded and decrypted
// once per session. My own files are put here right after upload.
const fileUrls = new Map();
// The same, for files that are already decrypted: shown straight away (my own
// files, or ones opened before), without pressing Play again.
const readyUrls = new Map();

export const rememberFile = (fileId, url) => {
  fileUrls.set(fileId, Promise.resolve(url));
  readyUrls.set(fileId, url);
};

export const getReadyUrl = (fileId) => readyUrls.get(fileId) ?? null;

// The type comes from the sender (inside the encrypted message), so it is
// only trusted for what the browser plays or shows inline: an image, video or
// audio type.
// Anything else, and every "file", is plain bytes (application/octet-stream):
// a blob typed text/html or SVG, opened in a tab, would run as a page of this
// site.
const safeType = (kind, mime) => {
  const type = baseType(mime);
  if (kind === "image" && IMAGE_TYPES.includes(type)) return type;
  if (kind === "video" && VIDEO_TYPES.includes(type)) return type;
  if (kind === "audio" && AUDIO_TYPES.includes(type)) return type;
  return "application/octet-stream";
};

// Downloads and decrypts one attachment: a Blob of a type that is safe to show.
export const downloadDecrypted = async (fileId, file, kind, onProgress) => {
  const res = await api.get(`/uploads/${fileId}`, {
    responseType: "arraybuffer",
    onDownloadProgress: (e) => e.total && onProgress?.(e.loaded / e.total),
  });
  return new Blob([await decryptFile(res.data, file)], { type: safeType(kind, file.mime) });
};

// The same as an object URL, to show or play it.
// onProgress(0..1) reports the download of the first request for this file.
export const loadDecrypted = (fileId, file, kind, onProgress) => {
  if (!fileUrls.has(fileId)) {
    const url = downloadDecrypted(fileId, file, kind, onProgress).then((blob) => {
      const objectUrl = URL.createObjectURL(blob);
      readyUrls.set(fileId, objectUrl);
      return objectUrl;
    });
    url.catch(() => fileUrls.delete(fileId)); // so "Try again" downloads again
    fileUrls.set(fileId, url);
  }
  return fileUrls.get(fileId);
};

// Saves a (decrypted) blob URL under a file name.
export const saveFile = (url, name) => {
  const link = document.createElement("a");
  link.href = url;
  link.download = name || "file";
  link.click();
};

// A photo's or video's name when saved: the sender's file name, with the
// extension of its real type (the saved bytes are that type), or "OpenChat
// photo.jpg" and the like.
const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
export const mediaFileName = (kind, file) => {
  const base = (file.name ?? "").replace(/\.[^.]*$/, "").trim() || `OpenChat ${kind === "video" ? "video" : "photo"}`;
  const extension = EXTENSIONS[baseType(file.mime)] ?? (kind === "video" ? "mp4" : "jpg");
  return `${base}.${extension}`;
};
