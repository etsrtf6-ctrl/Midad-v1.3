import fs from "fs";
import os from "os";
import path from "path";
import zlib from "zlib";
import { pipeline } from "stream/promises";

const cwd = process.cwd();
const nodeModulesDir = path.join(cwd, "node_modules");
const primaryBin = path.join(nodeModulesDir, "opencode-ai", "bin", "opencode.exe");
const altBins = [
  path.join(nodeModulesDir, "opencode-ai", "bin", "opencode"),
  path.join(nodeModulesDir, "opencode-linux-x64-baseline", "bin", "opencode"),
  path.join(nodeModulesDir, "opencode-linux-x64", "bin", "opencode"),
  path.join(nodeModulesDir, "opencode-linux-x64-musl", "bin", "opencode"),
  path.join(nodeModulesDir, "opencode-linux-x64-baseline-musl", "bin", "opencode"),
  path.join(nodeModulesDir, "opencode-linux-arm64", "bin", "opencode"),
  path.join(nodeModulesDir, "opencode-linux-arm64-musl", "bin", "opencode"),
];

const gzTarget = path.join(nodeModulesDir, "opencode-ai", "bin", "opencode.exe.gz");
const zstTarget = path.join(nodeModulesDir, "opencode-ai", "bin", "opencode.exe.zst");
const extractedTmpBin = path.join(os.tmpdir(), "midad-opencode-bin", "opencode");
const archivePath = path.join(nodeModulesDir, ".midad-compressed-assets.zst");
const MIN_REAL_BINARY_BYTES = 1024 * 1024; // 1 MB (avoid re-compressing tiny shell launcher)
const HAS_ZSTD =
  typeof zlib.createZstdCompress === "function" &&
  typeof zlib.createZstdDecompress === "function" &&
  typeof zlib.zstdCompressSync === "function" &&
  typeof zlib.zstdDecompressSync === "function";

const LAUNCHER_SCRIPT = `#!/bin/sh
set -e
SELF="$0"
if command -v readlink >/dev/null 2>&1; then
  RESOLVED="$(readlink -f "$SELF" 2>/dev/null || echo "$SELF")"
else
  RESOLVED="$SELF"
fi
DIR="$(cd "$(dirname "$RESOLVED")" && pwd)"
ZST="$DIR/opencode.exe.zst"
GZ="$DIR/opencode.exe.gz"
OUT="\${TMPDIR:-/tmp}/midad-opencode-bin/opencode"
if [ ! -x "$OUT" ]; then
  mkdir -p "$(dirname "$OUT")"
  TMP_OUT="$OUT.tmp.$$"
  if [ -f "$ZST" ]; then
    node -e "const fs=require('fs'),z=require('zlib');fs.createReadStream(process.argv[1]).pipe(z.createZstdDecompress()).pipe(fs.createWriteStream(process.argv[2])).on('finish',()=>process.exit(0)).on('error',(e)=>{console.error(e);process.exit(1);});" "$ZST" "$TMP_OUT"
  elif [ -f "$GZ" ]; then
    if command -v gzip >/dev/null 2>&1; then
      gzip -dc "$GZ" > "$TMP_OUT"
    else
      node -e "const fs=require('fs'),z=require('zlib');fs.createReadStream(process.argv[1]).pipe(z.createGunzip()).pipe(fs.createWriteStream(process.argv[2]));" "$GZ" "$TMP_OUT"
    fi
  fi
  if [ -f "$TMP_OUT" ]; then
    chmod 0755 "$TMP_OUT"
    mv -f "$TMP_OUT" "$OUT"
  fi
fi
exec "$OUT" "$@"
`;

const EXTRA_LUCIDE_DTS = new Set([
  "lucide-react/dynamic.d.ts",
  "lucide-react/dynamicIconImports.d.ts",
  "lucide-react/dist/lucide-react.prefixed.d.ts",
  "lucide-react/dist/lucide-react.suffixed.d.ts",
]);

function isGlibcLinux() {
  if (process.platform !== "linux") return false;
  try {
    const report = typeof process.report?.getReport === "function" ? process.report.getReport() : null;
    return Boolean(report?.header?.glibcVersionRuntime);
  } catch {
    return false;
  }
}

function isLargeRealBinary(filePath) {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).size > MIN_REAL_BINARY_BYTES;
  } catch {
    return false;
  }
}

function fmtMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function compressOpenCodeBinary() {
  const sourceBin = [primaryBin, ...altBins].find((p) => isLargeRealBinary(p));

  if (HAS_ZSTD) {
    if (!fs.existsSync(zstTarget)) {
      const tmpZst = `${zstTarget}.${process.pid}.tmp`;
      const zstdStream = zlib.createZstdCompress({
        params: { [zlib.constants.ZSTD_c_compressionLevel]: 12 },
      });

      if (sourceBin) {
        fs.mkdirSync(path.dirname(zstTarget), { recursive: true });
        await pipeline(fs.createReadStream(sourceBin), zstdStream, fs.createWriteStream(tmpZst));
      } else if (isLargeRealBinary(extractedTmpBin)) {
        fs.mkdirSync(path.dirname(zstTarget), { recursive: true });
        await pipeline(fs.createReadStream(extractedTmpBin), zstdStream, fs.createWriteStream(tmpZst));
      } else if (fs.existsSync(gzTarget)) {
        fs.mkdirSync(path.dirname(zstTarget), { recursive: true });
        await pipeline(
          fs.createReadStream(gzTarget),
          zlib.createGunzip(),
          zstdStream,
          fs.createWriteStream(tmpZst)
        );
      }

      if (fs.existsSync(tmpZst)) {
        const size = fs.statSync(tmpZst).size;
        if (size > 10 * 1024 * 1024) {
          fs.renameSync(tmpZst, zstTarget);
          console.log(`[compress-opencode] opencode.exe.zst ready (${fmtMB(size)})`);
        } else {
          fs.rmSync(tmpZst, { force: true });
        }
      }
    }

    // Remove superseded gzip copy once Zstd archive is verified on disk
    if (fs.existsSync(zstTarget) && fs.statSync(zstTarget).size > 10 * 1024 * 1024 && fs.existsSync(gzTarget)) {
      try {
        fs.unlinkSync(gzTarget);
      } catch {
        // ignore
      }
    }
  } else if (sourceBin && !fs.existsSync(gzTarget)) {
    fs.mkdirSync(path.dirname(gzTarget), { recursive: true });
    const tmpGz = `${gzTarget}.${process.pid}.tmp`;
    await pipeline(
      fs.createReadStream(sourceBin),
      zlib.createGzip({ level: 9 }),
      fs.createWriteStream(tmpGz)
    );
    fs.renameSync(tmpGz, gzTarget);
  }

  // Remove duplicate uncompressed binary copies so publish stays well under size limits
  for (const p of altBins) {
    try {
      if (fs.existsSync(p)) {
        fs.unlinkSync(p);
      }
    } catch {
      // ignore permission errors
    }
  }

  // Keep node_modules/.bin/opencode working via a tiny lazy-decompress POSIX launcher (<1 KB)
  if (fs.existsSync(zstTarget) || fs.existsSync(gzTarget)) {
    try {
      fs.mkdirSync(path.dirname(primaryBin), { recursive: true });
      fs.writeFileSync(primaryBin, LAUNCHER_SCRIPT, { mode: 0o755 });
      fs.chmodSync(primaryBin, 0o755);
    } catch {
      // ignore if read-only
    }
  }
}

function shouldArchiveRelPath(relPath, glibcLinux) {
  if (relPath === ".midad-compressed-assets.zst") return false;
  if (relPath.startsWith("opencode-ai/")) return false;
  if (relPath.startsWith(".bin/")) return false;
  if (relPath.endsWith(".map")) return true;
  if (relPath.endsWith(".md") || relPath.endsWith(".MD") || relPath.endsWith(".flow")) return true;
  if (/^typescript\/lib\/(cs|de|es|fr|it|ja|ko|pl|pt-br|ru|tr|zh-cn|zh-tw)\//.test(relPath)) return true;
  if (relPath === "typescript/lib/typescript.js") return true;
  if (/^lucide-react\/dist\/(umd|cjs)\//.test(relPath)) return true;
  if (EXTRA_LUCIDE_DTS.has(relPath)) return true;
  if (/^date-fns\/.*cdn(\.min)?\.js$/.test(relPath)) return true;
  if (glibcLinux) {
    if (/^lightningcss-linux-x64-musl\/.*\.node$/.test(relPath)) return true;
    if (/^@tailwindcss\/oxide-linux-x64-musl\/.*\.node$/.test(relPath)) return true;
  }
  return false;
}

function decodeArchive(filePath) {
  const compressed = fs.readFileSync(filePath);
  const raw = zlib.zstdDecompressSync(compressed);
  const manifestLen = raw.readUInt32BE(0);
  const manifestJson = raw.subarray(4, 4 + manifestLen).toString("utf8");
  const entries = JSON.parse(manifestJson);
  const dataOffset = 4 + manifestLen;
  const map = new Map();
  let cursor = dataOffset;
  for (const ent of entries) {
    map.set(ent.p, {
      mode: ent.m,
      buf: raw.subarray(cursor, cursor + ent.s),
    });
    cursor += ent.s;
  }
  return map;
}

function encodeArchive(entriesMap) {
  const manifest = [];
  const chunks = [];
  for (const [relPath, { mode, buf }] of entriesMap.entries()) {
    manifest.push({ p: relPath, s: buf.length, m: mode });
    chunks.push(buf);
  }
  const manifestBuf = Buffer.from(JSON.stringify(manifest), "utf8");
  const header = Buffer.alloc(4);
  header.writeUInt32BE(manifestBuf.length, 0);
  const combined = Buffer.concat([header, manifestBuf, ...chunks]);
  return {
    rawSize: combined.length,
    compressed: zlib.zstdCompressSync(combined, {
      params: { [zlib.constants.ZSTD_c_compressionLevel]: 9 },
    }),
  };
}

function restoreNonRuntimeAssets() {
  if (!HAS_ZSTD || !fs.existsSync(archivePath)) {
    console.log("[compress-opencode] No compressed asset archive found to restore.");
    return;
  }
  const entries = decodeArchive(archivePath);
  let count = 0;
  for (const [relPath, { mode, buf }] of entries.entries()) {
    const absPath = path.join(nodeModulesDir, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, buf, { mode: mode || 0o644 });
    count++;
  }
  console.log(`[compress-opencode] Restored ${count} files from ${path.basename(archivePath)}.`);
}

function compressNonRuntimeAssets() {
  if (!HAS_ZSTD || !fs.existsSync(nodeModulesDir)) return;

  const glibcLinux = isGlibcLinux();
  const candidates = [];

  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isSymbolicLink()) continue;
      if (ent.isDirectory()) {
        walk(full);
      } else {
        const rel = path.relative(nodeModulesDir, full).replace(/\\/g, "/");
        if (shouldArchiveRelPath(rel, glibcLinux)) {
          candidates.push({ full, rel });
        }
      }
    }
  };
  walk(nodeModulesDir);

  if (candidates.length === 0) {
    return;
  }

  // Merge cleanly with any existing archive so postinstall stays lossless & idempotent
  const entriesMap = fs.existsSync(archivePath) ? decodeArchive(archivePath) : new Map();
  let newlyArchivedBytes = 0;
  for (const item of candidates) {
    const st = fs.statSync(item.full);
    const buf = fs.readFileSync(item.full);
    newlyArchivedBytes += buf.length;
    entriesMap.set(item.rel, { mode: st.mode & 0o777, buf });
  }

  const { rawSize, compressed } = encodeArchive(entriesMap);
  const tmpArchive = `${archivePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpArchive, compressed);

  // Verify archive integrity before removing uncompressed originals
  const verifyBuf = zlib.zstdDecompressSync(fs.readFileSync(tmpArchive));
  if (verifyBuf.length !== rawSize) {
    fs.rmSync(tmpArchive, { force: true });
    throw new Error("Compressed asset archive verification failed.");
  }
  fs.renameSync(tmpArchive, archivePath);

  for (const item of candidates) {
    try {
      fs.unlinkSync(item.full);
    } catch {
      // ignore read-only errors
    }
  }

  console.log(
    `[compress-opencode] Archived ${candidates.length} files (${fmtMB(newlyArchivedBytes)} raw) -> ${path.basename(archivePath)} (${fmtMB(compressed.length)} total for ${entriesMap.size} files)`
  );
}

const ESBUILD_BIN_PATHS = [
  "node_modules/@esbuild/linux-x64/bin/esbuild",
  "node_modules/tsx/node_modules/esbuild/node_modules/@esbuild/linux-x64/bin/esbuild",
  "node_modules/vite/node_modules/esbuild/node_modules/@esbuild/linux-x64/bin/esbuild",
];

function makeEsbuildLauncher(cacheTag) {
  return `#!/bin/sh
set -e
SELF="$0"
if command -v readlink >/dev/null 2>&1; then
  RESOLVED="$(readlink -f "$SELF" 2>/dev/null || echo "$SELF")"
else
  RESOLVED="$SELF"
fi
DIR="$(cd "$(dirname "$RESOLVED")" && pwd)"
ZST="$DIR/esbuild.zst"
OUT="\${TMPDIR:-/tmp}/midad-esbuild/${cacheTag}/esbuild"
if [ ! -x "$OUT" ] && [ -f "$ZST" ]; then
  mkdir -p "$(dirname "$OUT")"
  TMP_OUT="$OUT.tmp.$$"
  node -e "const fs=require('fs'),z=require('zlib');fs.writeFileSync(process.argv[2],z.zstdDecompressSync(fs.readFileSync(process.argv[1])));" "$ZST" "$TMP_OUT"
  chmod 0755 "$TMP_OUT"
  mv -f "$TMP_OUT" "$OUT"
fi
exec "$OUT" "$@"
`;
}

async function compressEsbuildBinaries() {
  if (!HAS_ZSTD) return;
  let savedBytes = 0;
  let count = 0;
  for (let i = 0; i < ESBUILD_BIN_PATHS.length; i++) {
    const rel = ESBUILD_BIN_PATHS[i];
    const binPath = path.join(cwd, rel);
    const zstPath = `${binPath}.zst`;
    if (isLargeRealBinary(binPath)) {
      try {
        const rawBuf = fs.readFileSync(binPath);
        const compressed = zlib.zstdCompressSync(rawBuf, {
          params: { [zlib.constants.ZSTD_c_compressionLevel]: 9 },
        });
        // Verify lossless round-trip before replacing binary with launcher
        const verified = zlib.zstdDecompressSync(compressed);
        if (verified.length !== rawBuf.length) {
          continue;
        }
        const tmpZst = `${zstPath}.${process.pid}.tmp`;
        fs.writeFileSync(tmpZst, compressed);
        fs.renameSync(tmpZst, zstPath);
        const cacheTag = `v${i}-${rawBuf.length}`;
        // Atomic rename avoids ETXTBSY when an active dev server process holds the old inode open
        const tmpLauncher = `${binPath}.launcher.${process.pid}.tmp`;
        fs.writeFileSync(tmpLauncher, makeEsbuildLauncher(cacheTag), { mode: 0o755 });
        fs.chmodSync(tmpLauncher, 0o755);
        fs.renameSync(tmpLauncher, binPath);
        savedBytes += rawBuf.length - compressed.length;
        count++;
      } catch (err) {
        console.warn(`[compress-opencode] skipped ${rel}:`, err?.message || err);
      }
    }
  }
  if (count > 0) {
    console.log(`[compress-opencode] Compressed ${count} esbuild binaries (saved ${fmtMB(savedBytes)})`);
  }
}

async function main() {
  if (process.argv.includes("--restore")) {
    restoreNonRuntimeAssets();
    return;
  }
  await compressOpenCodeBinary();
  await compressEsbuildBinaries();
  compressNonRuntimeAssets();
}

main().catch((err) => {
  console.warn("[compress-opencode] skipped:", err?.message || err);
});
