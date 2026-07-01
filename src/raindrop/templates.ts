import {RaindropHighlights} from "./highlights";
import {
    Result,
    type Result as ResultType,
} from "./result";
import {
    DEFAULT_BODY_TEMPLATE,
    DEFAULT_TITLE_TEMPLATE,
} from "./settings";
import type {
    RaindropBookmark,
    RaindropError,
} from "./types";

export type TemplateSet = {
    readonly titleTemplate: string;
    readonly bodyTemplate: string;
};

export const Templates = {
    defaults(): TemplateSet {
        return {titleTemplate: DEFAULT_TITLE_TEMPLATE, bodyTemplate: DEFAULT_BODY_TEMPLATE};
    },

    validate(template: string): ResultType<string, RaindropError> {
        const opened = template.match(/\{\{/g)?.length ?? 0;
        const closed = template.match(/\}\}/g)?.length ?? 0;
        if (opened !== closed) {
            return Result.err({
                type: "template",
                message: "Template has unmatched braces. Fix template; settings unchanged.",
            });
        }
        return Result.ok(template);
    },

    renderBookmark(
        bookmark: RaindropBookmark,
        templates: TemplateSet,
    ): ResultType<{readonly title: string; readonly body: string;}, RaindropError> {
        const titleCheck = this.validate(templates.titleTemplate);
        if (!titleCheck.ok) {
            return Result.err(titleCheck.error);
        }
        const bodyCheck = this.validate(templates.bodyTemplate);
        if (!bodyCheck.ok) {
            return Result.err(bodyCheck.error);
        }
        const variables = bookmarkVariables(bookmark);
        return Result.ok({
            title: sanitizeTitle(render(templates.titleTemplate, variables)),
            body: render(templates.bodyTemplate, variables).trim(),
        });
    },
} as const;

const bookmarkVariables = (bookmark: RaindropBookmark): Readonly<Record<string, string>> => {
    const domain = safeDomain(bookmark.url);
    return {
        title: bookmark.title,
        url: bookmark.url,
        excerpt: bookmark.excerpt,
        note: bookmark.note,
        type: bookmark.type,
        tags: bookmark.tags.map((tag) => `#${tag}`).join(" "),
        created: bookmark.created,
        updated: bookmark.updated,
        domain,
        collection: bookmark.collectionTitle,
        collectionPath: bookmark.collectionTitle,
        highlights: RaindropHighlights.render(bookmark.highlights),
        annotations: bookmark.highlights.map((highlight) => highlight.note).filter(Boolean).join("\n"),
        cover: bookmark.coverUrl,
    };
};

const render = (template: string, variables: Readonly<Record<string, string>>): string => {
    let output = template;
    for (const key in variables) {
        output = output.split(`{{${key}}}`).join(variables[key]);
    }
    return output;
};

const sanitizeTitle = (title: string): string => {
    const cleaned = title.replace(/[\\/:*?"<>|#%\n\r]/g, " ").replace(/\s+/g, " ").trim();
    return cleaned === "" ? "Untitled Raindrop" : cleaned;
};

const safeDomain = (url: string): string => {
    try {
        return new URL(url).hostname;
    } catch {
        return "";
    }
};
