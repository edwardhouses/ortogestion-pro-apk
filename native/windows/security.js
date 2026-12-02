"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");

function isTrustedAppUrl(value) {
  try {
    const url = value instanceof URL ? value : new URL(value);
    return url.protocol === "ortogestion:" &&
      url.hostname === "app" &&
      !url.username &&
      !url.password &&
      !url.port;
  } catch {
    return false;
  }
}

async function resolveAppAsset(root, pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/") ||
      pathname.includes("\\") || pathname.includes("\0")) {
    throw new Error("Invalid asset path");
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    throw new Error("Malformed URL encoding");
  }
  if (decoded.includes("\\") || decoded.includes("\0")) {
    throw new Error("Invalid asset path");
  }

  const normalized = decoded === "/" ? "/index.html" : decoded;
  // Electron ASAR es un sistema de archivos virtual: realpath() puede fallar
  // dentro de app.asar aunque stat/readFile sí puedan leer sus recursos.
  const rootPath = path.resolve(root);
  const candidate = path.resolve(rootPath, "." + normalized);
  const lexicalRelative = path.relative(rootPath, candidate);
  if (lexicalRelative === ".." || lexicalRelative.startsWith(".." + path.sep) ||
      path.isAbsolute(lexicalRelative)) {
    throw new Error("Path traversal blocked");
  }

  const isInsideAsar = rootPath.split(path.sep).some(part => /\.asar$/i.test(part));
  if (isInsideAsar) {
    // El contenido del ASAR es de solo lectura y no admite enlaces simbólicos
    // internos; se aplica contención léxica y se verifica que sea un archivo.
    const stat = await fs.stat(candidate);
    if (!stat.isFile()) throw new Error("Asset is not a regular file");
    return candidate;
  }

  const realRoot = await fs.realpath(rootPath);
  const realCandidate = path.resolve(realRoot, "." + normalized);
  const realTarget = await fs.realpath(realCandidate);
  const relative = path.relative(realRoot, realTarget);
  if (relative === ".." || relative.startsWith(".." + path.sep) ||
      path.isAbsolute(relative)) {
    throw new Error("Resolved path escapes application assets");
  }

  const stat = await fs.stat(realTarget);
  if (!stat.isFile()) throw new Error("Asset is not a regular file");
  return realTarget;
}

module.exports = { isTrustedAppUrl, resolveAppAsset };
