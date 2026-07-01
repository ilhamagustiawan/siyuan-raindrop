import type {KernelApi} from "../kernel-api";
import type {RaindropClient} from "./api";
import {
    Result,
    type Result as ResultType,
} from "./result";
import type {RaindropSettings} from "./settings";
import {
    RaindropError,
    type RaindropBookmark,
    type RaindropError as ErrorType,
} from "./types";

const MAX_ARCHIVE_BYTES = 10_000_000;
const MAX_ASSET_BYTES = 50_000_000;
const OPTIONAL_START = "<!-- raindrop-optional-content:start -->";
const OPTIONAL_END = "<!-- raindrop-optional-content:end -->";

export type OptionalContentRequest = {
    readonly bookmark: RaindropBookmark;
    readonly client: RaindropClient;
    readonly kernel: KernelApi;
    readonly settings: RaindropSettings;
    readonly existingAttrs: Readonly<Record<string, string>>;
};

export type OptionalContent = {
    readonly markdown: string;
    readonly attrs: Readonly<Record<string, string>>;
    readonly warnings: readonly string[];
};

type DownloadedAsset = {
    readonly url: string;
    readonly path: string;
    readonly markdown: string;
};

export const RaindropAssets = {
    async fetchOptionalContent(request: OptionalContentRequest): Promise<ResultType<OptionalContent, ErrorType>> {
        const warnings: string[] = [];
        const attrs: Record<string, string> = {};
        const sections: string[] = [];
        const existingAssetPaths = parseStringRecord(request.existingAttrs["custom-raindrop_asset_paths"]);
        const nextAssetPaths: Record<string, string> = {...existingAssetPaths};

        const html = await fetchArchiveHtml(request, warnings);
        if (html !== "") {
            attrs["custom-raindrop_archive_status"] = "fetched";
        }

        if (request.settings.enableCoverDownload && request.bookmark.coverUrl !== "") {
            const cover = await saveRemoteAsset(request, request.bookmark.coverUrl, "cover", existingAssetPaths);
            if (cover.ok) {
                nextAssetPaths[cover.value.url] = cover.value.path;
                attrs["custom-raindrop_cover_path"] = cover.value.path;
                sections.push(["## Cover", "", cover.value.markdown].join("\n"));
            } else {
                warnings.push(RaindropError.describe(cover.error));
            }
        }

        if (request.settings.enableArchive && html !== "") {
            const archive = htmlToMarkdown(html, false).trim();
            if (archive !== "") {
                sections.push(["## Archive", "", archive].join("\n"));
            }
        }

        if (request.settings.enableArticleExtraction && html !== "") {
            const article = htmlToMarkdown(html, true).trim();
            if (article !== "") {
                sections.push(["## Article", "", article].join("\n"));
            } else {
                warnings.push(`Raindrop ${request.bookmark.id} article extraction found no readable content.`);
            }
        }

        if (request.settings.enableAssetDownload) {
            const assets = await fetchAttachmentAssets(request, existingAssetPaths, warnings);
            if (assets.length > 0) {
                assets.forEach((asset) => {
                    nextAssetPaths[asset.url] = asset.path;
                });
                sections.push(["## Assets", "", assets.map((asset) => asset.markdown).join("\n")].join("\n"));
            }
        }

        attrs["custom-raindrop_asset_paths"] = JSON.stringify(nextAssetPaths);
        attrs["custom-raindrop_asset_urls"] = JSON.stringify(Object.keys(nextAssetPaths));

        return Result.ok({
            markdown: sections.length === 0 ? "" : [OPTIONAL_START, ...sections, OPTIONAL_END].join("\n\n"),
            attrs,
            warnings,
        });
    },
} as const;

export const appendOptionalContent = (body: string, optionalMarkdown: string): string => {
    const withoutOld = removeManagedBlock(body).trim();
    if (optionalMarkdown.trim() === "") {
        return withoutOld;
    }
    return [withoutOld, optionalMarkdown.trim()].filter(Boolean).join("\n\n");
};

const fetchArchiveHtml = async (request: OptionalContentRequest, warnings: string[]): Promise<string> => {
    if (!request.settings.enableArchive && !request.settings.enableArticleExtraction) {
        return "";
    }
    const result = await request.client.getPermanentCopy(request.bookmark.id);
    if (!result.ok) {
        warnings.push(RaindropError.describe(result.error));
        return "";
    }
    if (result.value.length > MAX_ARCHIVE_BYTES) {
        warnings.push(`Raindrop ${request.bookmark.id} archive exceeded 10 MB. Bookmark synced without archive.`);
        return "";
    }
    return result.value;
};

const fetchAttachmentAssets = async (
    request: OptionalContentRequest,
    existingAssetPaths: Readonly<Record<string, string>>,
    warnings: string[],
): Promise<readonly DownloadedAsset[]> => {
    const urls = unique(assetUrls(request.bookmark));
    const assets: DownloadedAsset[] = [];
    for (const url of urls) {
        const result = await saveRemoteAsset(request, url, "asset", existingAssetPaths);
        if (result.ok) {
            assets.push(result.value);
        } else {
            warnings.push(RaindropError.describe(result.error));
        }
    }
    return assets;
};

const saveRemoteAsset = async (
    request: OptionalContentRequest,
    url: string,
    kind: "asset" | "cover",
    existingAssetPaths: Readonly<Record<string, string>>,
): Promise<ResultType<DownloadedAsset, ErrorType>> => {
    const existingPath = existingAssetPaths[url];
    if (existingPath !== undefined && existingPath !== "") {
        return Result.ok({url, path: existingPath, markdown: assetMarkdown(kind, url, existingPath)});
    }

    const fetched = await fetchBinary(url);
    if (!fetched.ok) {
        return fetched;
    }
    const name = assetName(request.bookmark.id, url, fetched.value.contentType);
    const saved = await request.kernel.saveAsset({
        name,
        content: fetched.value.content,
        contentType: fetched.value.contentType,
    });
    if (!saved.ok) {
        return saved;
    }
    return Result.ok({url, path: saved.value, markdown: assetMarkdown(kind, url, saved.value)});
};

const fetchBinary = async (
    url: string,
): Promise<ResultType<{readonly content: ArrayBuffer; readonly contentType: string;}, ErrorType>> => {
    try {
        const response = await fetch(url);
        if (!response.ok) {
            return Result.err({
                type: "asset",
                message: `Asset download failed for ${url}: HTTP ${response.status}. Bookmark kept remote URL.`,
            });
        }
        const size = Number(response.headers.get("Content-Length"));
        if (Number.isFinite(size) && size > MAX_ASSET_BYTES) {
            return Result.err({
                type: "asset",
                message: `Asset ${url} exceeds 50 MB. Bookmark kept remote URL.`,
            });
        }
        const content = await response.arrayBuffer();
        if (content.byteLength > MAX_ASSET_BYTES) {
            return Result.err({
                type: "asset",
                message: `Asset ${url} exceeds 50 MB after download. Bookmark kept remote URL.`,
            });
        }
        return Result.ok({
            content,
            contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
        });
    } catch {
        return Result.err({
            type: "asset",
            message: `Network failed while downloading asset ${url}. Bookmark kept remote URL.`,
        });
    }
};

const assetUrls = (bookmark: RaindropBookmark): readonly string[] => {
    const urls: string[] = [];
    if (bookmark.file !== null || isBinaryBookmark(bookmark)) {
        urls.push(bookmark.url);
    }
    urls.push(...bookmark.mediaUrls);
    return urls.filter((url) => url !== "" && url !== bookmark.coverUrl);
};

const isBinaryBookmark = (bookmark: RaindropBookmark): boolean => {
    switch (bookmark.type) {
        case "audio":
        case "book":
        case "document":
        case "image":
        case "video":
            return true;
        default:
            return false;
    }
};

const assetMarkdown = (kind: "asset" | "cover", url: string, path: string): string => {
    if (kind === "cover" || isImagePath(path)) {
        return `![${kind}](${path})`;
    }
    return `- [${filenameFromUrl(url)}](${path})`;
};

const isImagePath = (path: string): boolean => {
    return /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(path);
};

const htmlToMarkdown = (html: string, articleOnly: boolean): string => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const root = articleOnly ? doc.querySelector("article") ?? doc.querySelector("main") ?? doc.body : doc.body;
    return markdownChildren(root).replace(/\n{3,}/g, "\n\n").trim();
};

const markdownChildren = (node: Node): string => {
    return Array.from(node.childNodes).map(markdownNode).join("").trim();
};

const markdownNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent?.replace(/\s+/g, " ") ?? "";
    }
    if (!(node instanceof Element)) {
        return "";
    }
    const tag = node.tagName.toLowerCase();
    const children = markdownChildren(node);
    switch (tag) {
        case "h1":
            return `\n# ${children}\n\n`;
        case "h2":
            return `\n## ${children}\n\n`;
        case "h3":
            return `\n### ${children}\n\n`;
        case "h4":
            return `\n#### ${children}\n\n`;
        case "h5":
            return `\n##### ${children}\n\n`;
        case "h6":
            return `\n###### ${children}\n\n`;
        case "p":
            return `\n${children}\n\n`;
        case "blockquote":
            return `\n${children.split("\n").map((line) => `> ${line}`).join("\n")}\n\n`;
        case "br":
            return "\n";
        case "hr":
            return "\n---\n\n";
        case "pre":
            return `\n\`\`\`\n${node.textContent ?? ""}\n\`\`\`\n\n`;
        case "code":
            return `\`${node.textContent ?? ""}\``;
        case "a":
            return linkMarkdown(node, children);
        case "img":
            return imageMarkdown(node);
        case "li":
            return `\n- ${children}`;
        case "ul":
        case "ol":
            return `\n${children}\n\n`;
        case "script":
        case "style":
        case "noscript":
            return "";
        default:
            return children;
    }
};

const linkMarkdown = (node: Element, label: string): string => {
    const href = node.getAttribute("href") ?? "";
    if (href === "") {
        return label;
    }
    return `[${label.trim() || href}](${href})`;
};

const imageMarkdown = (node: Element): string => {
    const src = node.getAttribute("src") ?? "";
    if (src === "") {
        return "";
    }
    const alt = node.getAttribute("alt") ?? "image";
    return `![${alt}](${src})`;
};

const assetName = (bookmarkId: number, url: string, contentType: string): string => {
    return `raindrop-${bookmarkId}-${hashString(url)}${extensionFrom(url, contentType)}`;
};

const extensionFrom = (url: string, contentType: string): string => {
    const fromUrl = filenameFromUrl(url).match(/\.[a-z0-9]{1,8}$/i)?.[0] ?? "";
    if (fromUrl !== "") {
        return fromUrl;
    }
    const normalized = contentType.split(";")[0].trim().toLowerCase();
    switch (normalized) {
        case "image/avif":
            return ".avif";
        case "image/gif":
            return ".gif";
        case "image/jpeg":
            return ".jpg";
        case "image/png":
            return ".png";
        case "image/svg+xml":
            return ".svg";
        case "image/webp":
            return ".webp";
        case "application/epub+zip":
            return ".epub";
        case "application/pdf":
            return ".pdf";
        case "audio/mpeg":
            return ".mp3";
        case "video/mp4":
            return ".mp4";
        default:
            return ".bin";
    }
};

const filenameFromUrl = (url: string): string => {
    try {
        const parsed = new URL(url);
        const parts = parsed.pathname.split("/").filter(Boolean);
        return parts[parts.length - 1] ?? "asset";
    } catch {
        return "asset";
    }
};

const hashString = (value: string): string => {
    let hash = 2_166_136_261;
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 16_777_619);
    }
    return (hash >>> 0).toString(16);
};

const unique = (values: readonly string[]): readonly string[] => {
    return [...new Set(values)];
};

const parseStringRecord = (value: string | undefined): Readonly<Record<string, string>> => {
    if (value === undefined || value === "") {
        return {};
    }
    try {
        const parsed = JSON.parse(value) as unknown;
        if (!isObject(parsed)) {
            return {};
        }
        const result: Record<string, string> = {};
        for (const key in parsed) {
            const entry = parsed[key];
            if (typeof entry === "string") {
                result[key] = entry;
            }
        }
        return result;
    } catch {
        return {};
    }
};

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const removeManagedBlock = (body: string): string => {
    const start = body.indexOf(OPTIONAL_START);
    const end = body.indexOf(OPTIONAL_END);
    if (start === -1 || end === -1 || end < start) {
        return body;
    }
    return `${body.slice(0, start)}${body.slice(end + OPTIONAL_END.length)}`;
};
