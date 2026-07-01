import type {RaindropBookmark} from "../raindrop/types";

export type ExplorerHandlers = {
    readonly onSearch: (query: string) => void;
    readonly onImport: (id: number) => void;
    readonly onRefresh: () => void;
};

export const renderExplorer = (
    root: HTMLElement,
    bookmarks: readonly RaindropBookmark[],
    handlers: ExplorerHandlers,
): void => {
    root.replaceChildren();
    const toolbar = document.createElement("div");
    toolbar.className = "raindrop-explorer__toolbar";
    const input = document.createElement("input");
    input.className = "b3-text-field";
    input.placeholder = "Search Raindrop";
    input.addEventListener("change", (event) => {
        if (event.currentTarget instanceof HTMLInputElement) {
            handlers.onSearch(event.currentTarget.value);
        }
    });
    const refresh = document.createElement("button");
    refresh.className = "block__icon ariaLabel";
    refresh.ariaLabel = "Refresh";
    refresh.innerHTML = '<svg><use xlink:href="#iconRefresh"></use></svg>';
    refresh.addEventListener("click", handlers.onRefresh);
    toolbar.append(input, refresh);

    const list = document.createElement("div");
    list.className = "raindrop-explorer__list";
    bookmarks.forEach((bookmark) => list.append(bookmarkCard(bookmark, handlers)));
    if (bookmarks.length === 0) {
        const empty = document.createElement("div");
        empty.className = "b3-list-item__text";
        empty.textContent = "No Raindrop items loaded.";
        list.append(empty);
    }
    root.append(toolbar, list);
};

const bookmarkCard = (bookmark: RaindropBookmark, handlers: ExplorerHandlers): HTMLElement => {
    const card = document.createElement("div");
    card.className = "raindrop-card";

    const title = document.createElement("div");
    title.className = "raindrop-card__title";
    title.textContent = bookmark.title;

    const excerpt = document.createElement("div");
    excerpt.className = "raindrop-card__excerpt";
    excerpt.textContent = bookmark.excerpt || bookmark.url;

    const tags = document.createElement("div");
    tags.className = "raindrop-card__tags";
    tags.textContent = bookmark.tags.map((tag) => `#${tag}`).join(" ");

    const actions = document.createElement("div");
    actions.className = "raindrop-card__actions";
    const source = document.createElement("a");
    source.href = bookmark.url;
    source.textContent = "Source";
    source.target = "_blank";
    const button = document.createElement("button");
    button.className = "b3-button b3-button--outline";
    button.textContent = "Import";
    button.addEventListener("click", () => handlers.onImport(bookmark.id));
    actions.append(source, button);

    card.append(title, excerpt, tags, actions);
    return card;
};
