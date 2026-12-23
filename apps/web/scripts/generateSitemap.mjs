// apps/web/scripts/generateSitemap.mjs
import fs from "fs";
import path from "path";
import { prisma } from "../../api/src/utils/db.js";

const SITE_URL = "https://goviet247.com";
const todayParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
}).formatToParts(new Date());
const today = ["year", "month", "day"]
  .map((part) => todayParts.find(({ type }) => type === part).value)
  .join("-");
const MAX_URLS_PER_SITEMAP = 45_000;
const PUBLIC_DIR = path.resolve("public");
const EDITORIAL_SITEMAP_FILE_NAME = "sitemap-editorial.xml";

// Maintain this per-URL manifest when the visible editorial content changes.
// Dates are the actual content revision dates, not the sitemap build date.
const editorialLastmodByPath = new Map(
  Object.entries(
    JSON.parse(
      fs.readFileSync(new URL("./editorialLastmod.json", import.meta.url), "utf8"),
    ),
  ),
);
for (const [routePath, date] of editorialLastmodByPath) {
  if (
    !/^[a-z0-9-]+$/.test(routePath) ||
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    date > today
  ) {
    throw new Error(`Invalid editorial lastmod: ${routePath} = ${date}`);
  }
}

const staticRoutes = [
  { path: "", priority: "1.0" },
  { path: "dat-xe", priority: "0.9" },
  { path: "privacy-policy", priority: "0.4" },
  // Explicitly routed canonical hub, not a database SeoRoute.
  { path: "xe-dua-don-san-bay", priority: "0.9" },
];

const seoRoutes = [];

let cursorPath;

try {
  while (true) {
    const batch = await prisma.seoRoute.findMany({
      // Keep sitemap chunks stable even if the database is recreated and IDs
      // are assigned in a different order.
      orderBy: { path: "asc" },
      take: 10_000,
      ...(cursorPath ? { cursor: { path: cursorPath }, skip: 1 } : {}),
      where: { source: { not: { startsWith: "V2" } } },
      select: { path: true, createdAt: true, updatedAt: true },
    });

    if (!batch.length) break;

    for (const route of batch) {
      const createdDate = route.createdAt.toISOString().slice(0, 10);
      const updatedDate = route.updatedAt.toISOString().slice(0, 10);

      seoRoutes.push({
        path: route.path,
        priority: route.path.includes("tp-hcm") ? "0.92" : "0.85",
        databaseLastmod: updatedDate,
        // A later calendar date is a reliable signal that the existing page
        // content changed. Freshly re-imported rows usually have identical
        // created/updated dates, so their previous sitemap date is preserved.
        lastmod: updatedDate > createdDate ? updatedDate : undefined,
      });
    }

    cursorPath = batch.at(-1).path;
  }
} finally {
  await prisma.$disconnect();
}

const allRoutes = [...staticRoutes, ...seoRoutes];

const pathMap = new Map();

for (const route of allRoutes) {
  if (pathMap.has(route.path)) {
    continue;
  }

  pathMap.set(route.path, route);
}

const uniqueRoutes = [...pathMap.values()];

const unescapeXml = (value) =>
  value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");

const escapeXml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const SITEMAP_INDEX_FILE_NAME = "sitemap.xml";
const getSitemapFileName = (index) => `sitemap-${index + 1}.xml`;

const existingLastmodByUrl = new Map();
const existingSitemapFiles = fs.existsSync(PUBLIC_DIR)
  ? fs
      .readdirSync(PUBLIC_DIR)
      .filter((fileName) => /^sitemap(?:-?\d+)?\.xml$/.test(fileName))
  : [];

for (const fileName of existingSitemapFiles) {
  const filePath = path.join(PUBLIC_DIR, fileName);
  const existingXml = fs.readFileSync(filePath, "utf8");
  const urlPattern = /<url>\s*<loc>([\s\S]*?)<\/loc>[\s\S]*?<lastmod>([\s\S]*?)<\/lastmod>[\s\S]*?<\/url>/g;

  for (const match of existingXml.matchAll(urlPattern)) {
    const loc = unescapeXml(match[1].trim());
    const lastmod = match[2].trim();

    if (!existingLastmodByUrl.has(loc)) {
      existingLastmodByUrl.set(loc, lastmod);
    }
  }
}

const routesWithMetadata = uniqueRoutes.map((route) => {
  const loc = route.path ? `${SITE_URL}/${route.path}` : `${SITE_URL}/`;

  const editorialLastmod = editorialLastmodByPath.get(route.path);
  const historicalLastmod = existingLastmodByUrl.get(loc);
  // Preserve verified sitemap history, and use the newest real revision from
  // either database content or source-controlled editorial content.
  // A DB re-import with equal createdAt/updatedAt cannot reset existing dates.
  const lastmod = [route.lastmod, historicalLastmod, editorialLastmod]
    .filter(Boolean)
    .sort()
    .at(-1) ?? route.databaseLastmod ?? today;
  return { ...route, loc, lastmod };
});

const sitemapChunks = [];

for (
  let start = 0;
  start < routesWithMetadata.length;
  start += MAX_URLS_PER_SITEMAP
) {
  sitemapChunks.push(
    routesWithMetadata.slice(start, start + MAX_URLS_PER_SITEMAP),
  );
}

function renderUrlset(routes) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map((route) => {
    return `  <url>
    <loc>${escapeXml(route.loc)}</loc>
    <lastmod>${route.lastmod}</lastmod>
    <priority>${route.priority}</priority>
  </url>`;
  })
  .join("\n\n")}
</urlset>
`;
}

// Standalone curated sitemap: the same canonical URLs and lastmod as the
// main sitemap, restricted to existing indexable routes + approved static hubs.
const editorialRoutes = routesWithMetadata.filter((route) =>
  editorialLastmodByPath.has(route.path),
);
const editorialPaths = new Set(editorialRoutes.map((route) => route.path));
const missingEditorialPaths = [...editorialLastmodByPath.keys()].filter(
  (routePath) => !editorialPaths.has(routePath),
);
if (missingEditorialPaths.length) {
  console.warn("⚠️ Editorial paths excluded (not in indexable sitemap):", missingEditorialPaths);
}
if (editorialRoutes.length > MAX_URLS_PER_SITEMAP) {
  throw new Error("Editorial sitemap exceeds URL limit; split it before deploying.");
}

const createdSitemapFiles = [];
const sitemapIndexEntries = [];

for (const [index, routes] of sitemapChunks.entries()) {
  const fileName = getSitemapFileName(index);
  const outputPath = path.join(PUBLIC_DIR, fileName);
  const isNewFile = !fs.existsSync(outputPath);
  const xml = renderUrlset(routes);

  fs.writeFileSync(outputPath, xml, "utf8");

  if (isNewFile) {
    createdSitemapFiles.push(fileName);
  }

  sitemapIndexEntries.push({
    fileName,
    lastmod: routes.reduce(
      (latest, route) => (route.lastmod > latest ? route.lastmod : latest),
      routes[0]?.lastmod ?? today,
    ),
  });

  console.log(`✅ ${fileName}: ${routes.length.toLocaleString("en-US")} URLs`);
}

const editorialOutputPath = path.join(PUBLIC_DIR, EDITORIAL_SITEMAP_FILE_NAME);
fs.writeFileSync(editorialOutputPath, renderUrlset(editorialRoutes), "utf8");
console.log(`✅ ${EDITORIAL_SITEMAP_FILE_NAME}: ${editorialRoutes.length} URLs`);

const sitemapIndexXml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapIndexEntries
  .map(({ fileName, lastmod }) => {
    return `  <sitemap>
    <loc>${escapeXml(`${SITE_URL}/${fileName}`)}</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>`;
  })
  .join("\n\n")}
</sitemapindex>
`;

fs.writeFileSync(
  path.join(PUBLIC_DIR, SITEMAP_INDEX_FILE_NAME),
  sitemapIndexXml,
  "utf8",
);

console.log(
  `✅ ${SITEMAP_INDEX_FILE_NAME}: ${sitemapIndexEntries.length.toLocaleString("en-US")} sitemap files`,
);

const generatedFileNames = new Set(
  sitemapChunks.map((_, index) => getSitemapFileName(index)),
);
generatedFileNames.add(SITEMAP_INDEX_FILE_NAME);
const staleSitemapFiles = existingSitemapFiles.filter(
  (fileName) => !generatedFileNames.has(fileName),
);

for (const fileName of staleSitemapFiles) {
  fs.unlinkSync(path.join(PUBLIC_DIR, fileName));
}

console.log(`✅ Total URLs: ${routesWithMetadata.length.toLocaleString("en-US")}`);
console.log(`✅ Maximum per sitemap: ${MAX_URLS_PER_SITEMAP.toLocaleString("en-US")}`);

if (createdSitemapFiles.length > 0) {
  console.log("\n🆕 New sitemap files created:");

  for (const fileName of createdSitemapFiles) {
    console.log(`   ${SITE_URL}/${fileName}`);
  }

  console.log(
    `⚠️ Deploy ${SITE_URL}/${SITEMAP_INDEX_FILE_NAME} and ${SITE_URL}/${EDITORIAL_SITEMAP_FILE_NAME}; submit the editorial sitemap separately in Google Search Console.`,
  );
}

if (staleSitemapFiles.length > 0) {
  console.log("\nRemoved stale generated sitemap files:");

  for (const fileName of staleSitemapFiles) {
    console.log(`   ${fileName}`);
  }
}
