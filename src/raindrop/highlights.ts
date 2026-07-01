import type {
    RaindropBookmark,
    RaindropHighlight,
} from "./types";

export const RaindropHighlights = {
    signature(highlight: RaindropHighlight): string {
        return [highlight.id, highlight.text, highlight.note].join("|");
    },

    attrValue(bookmark: RaindropBookmark): string {
        const signatures: Record<string, string> = {};
        bookmark.highlights.forEach((highlight) => {
            signatures[highlight.id] = this.signature(highlight);
        });
        return JSON.stringify(signatures);
    },

    render(highlights: readonly RaindropHighlight[]): string {
        if (highlights.length === 0) {
            return "";
        }
        const lines: string[] = [];
        highlights.forEach((highlight) => {
            const note = highlight.note.trim() === "" ? [] : [`  - Note: ${escapeMarkdown(highlight.note)}`];
            lines.push(`- ${escapeMarkdown(highlight.text).replace(/\n/g, " ")}`, ...note);
        });
        return ["## Highlights", "", ...lines].join("\n");
    },
} as const;

const escapeMarkdown = (value: string): string => {
    return value.replace(/\r/g, "").trim();
};
