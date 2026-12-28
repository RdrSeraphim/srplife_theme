interface PagefindResultData {
    url: string;
    meta?: { title?: string; summary?: string };
    excerpt?: string;
    filters?: Record<string, string[]>;
}

interface PagefindResult {
    data: () => Promise<PagefindResultData>;
}

interface PagefindClient {
    init: () => Promise<void>;
    filters: () => Promise<Record<string, Record<string, number>>>;
    search: (
        query: string | null,
        opts?: { filters?: Record<string, string[]> },
    ) => Promise<{ results: PagefindResult[] }>;
}

(() => {
    const dialog = document.getElementById("wm-search-dialog") as HTMLDialogElement | null;
    if (!dialog) return;

    const trigger = document.getElementById("wm-search-trigger");
    const input = document.getElementById("wm-search-input") as HTMLInputElement | null;
    const resultsEl = document.getElementById("wm-search-results");
    const statusEl = document.getElementById("wm-search-status");
    const chips = Array.from(dialog.querySelectorAll<HTMLButtonElement>(".wm-search-chip"));
    const facetsBar = document.getElementById("wm-search-facets");
    const tagSelect = document.getElementById("wm-search-tag") as HTMLSelectElement | null;
    const categorySelect = document.getElementById("wm-search-category") as HTMLSelectElement | null;
    const clearBtn = document.getElementById("wm-search-clear");

    if (!input || !resultsEl || !statusEl) return;

    let clientPromise: Promise<PagefindClient> | null = null;
    let hasTagFacet = false;
    let hasCategoryFacet = false;
    let activeFilter = "all";
    let activeTag = "";
    let activeCategory = "";
    let activeIndex = -1;
    let searchSeq = 0;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;

    function populateSelect(selectEl: HTMLSelectElement | null, label: string, entries?: Record<string, number>): boolean {
        if (!selectEl) return false;
        const items = Object.entries(entries || {}).sort((a, b) => a[0].localeCompare(b[0]));
        if (!items.length) return false;

        selectEl.replaceChildren();
        const def = document.createElement("option");
        def.value = "";
        def.textContent = `${label}: All`;
        selectEl.appendChild(def);

        for (const [name, count] of items) {
            const opt = document.createElement("option");
            opt.value = name;
            opt.textContent = `${name} (${count})`;
            selectEl.appendChild(opt);
        }
        return true;
    }

    function updateFacetVisibility() {
        if (!facetsBar) return;
        const showTag = hasTagFacet && (activeFilter === "all" || activeFilter === "posts");
        const showCategory = hasCategoryFacet && (activeFilter === "all" || activeFilter === "wiki");

        if (tagSelect) {
            tagSelect.hidden = !showTag;
            if (!showTag && activeTag) {
                activeTag = "";
                tagSelect.value = "";
            }
            tagSelect.classList.toggle("active", Boolean(activeTag));
        }

        if (categorySelect) {
            categorySelect.hidden = !showCategory;
            if (!showCategory && activeCategory) {
                activeCategory = "";
                categorySelect.value = "";
            }
            categorySelect.classList.toggle("active", Boolean(activeCategory));
        }

        if (clearBtn) {
            clearBtn.hidden = !activeTag && !activeCategory;
        }

        facetsBar.hidden = !showTag && !showCategory;
    }

    function getClient(): Promise<PagefindClient> {
        if (!clientPromise) {
            const pagefindPath = dialog!.dataset.searchClient || "/pagefind/pagefind.js";
            clientPromise = import(/* @vite-ignore */ pagefindPath).then(async (pf: PagefindClient) => {
                await pf.init();
                try {
                    const available = await pf.filters();
                    if (available) {
                        hasTagFacet = populateSelect(tagSelect, "Tag", available.t);
                        hasCategoryFacet = populateSelect(categorySelect, "Category", available.category);
                        updateFacetVisibility();
                    }
                } catch {
                    // ignore facet load failure
                }
                return pf;
            });
        }
        return clientPromise;
    }

    function openSearch() {
        if (!dialog!.open) {
            dialog!.showModal();
        }
        getClient().catch(() => {});
        input!.focus();
        input!.select();
    }

    if (trigger && !("commandForElement" in HTMLButtonElement.prototype)) {
        trigger.addEventListener("click", openSearch);
    } else if (trigger) {
        trigger.addEventListener("click", () => {
            getClient().catch(() => {});
        });
    }

    if (!("closedBy" in HTMLDialogElement.prototype)) {
        const isOutside = (e: PointerEvent) => {
            const r = dialog!.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        dialog.addEventListener("pointerdown", (e) => {
            pressedOutside = isOutside(e);
        });
        dialog.addEventListener("pointerup", (e) => {
            if (pressedOutside && isOutside(e)) {
                dialog!.close();
            }
            pressedOutside = false;
        });
    }

    dialog.addEventListener("close", () => {
        dialog!.returnValue = "";
    });

    document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            openSearch();
            return;
        }
        if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !dialog!.open) {
            const target = e.target as HTMLElement | null;
            const tag = target?.tagName?.toLowerCase() ?? "";
            if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
                return;
            }
            e.preventDefault();
            openSearch();
        }
    });

    chips.forEach((chip) => {
        chip.addEventListener("click", () => {
            activeFilter = chip.dataset.filter || "all";
            chips.forEach((c) => {
                const selected = c === chip;
                c.classList.toggle("active", selected);
                c.setAttribute("aria-pressed", selected ? "true" : "false");
            });
            updateFacetVisibility();
            runSearch();
            input!.focus();
        });
    });

    if (tagSelect) {
        tagSelect.addEventListener("change", () => {
            activeTag = tagSelect.value;
            if (activeTag && activeCategory && categorySelect) {
                activeCategory = "";
                categorySelect.value = "";
            }
            updateFacetVisibility();
            runSearch();
        });
    }

    if (categorySelect) {
        categorySelect.addEventListener("change", () => {
            activeCategory = categorySelect.value;
            if (activeCategory && activeTag && tagSelect) {
                activeTag = "";
                tagSelect.value = "";
            }
            updateFacetVisibility();
            runSearch();
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            activeTag = "";
            activeCategory = "";
            if (tagSelect) tagSelect.value = "";
            if (categorySelect) categorySelect.value = "";
            updateFacetVisibility();
            runSearch();
            input!.focus();
        });
    }

    input.addEventListener("input", () => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(runSearch, 75);
    });

    dialog.addEventListener("keydown", (e) => {
        if (document.activeElement?.tagName === "SELECT") return;
        const links = getResultLinks();
        if (!links.length) return;

        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveLink(links, (activeIndex + 1) % links.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveLink(links, activeIndex <= 0 ? links.length - 1 : activeIndex - 1);
        } else if (e.key === "Enter" && activeIndex >= 0 && document.activeElement === input) {
            e.preventDefault();
            links[activeIndex].click();
        }
    });

    function getResultLinks(): HTMLAnchorElement[] {
        return Array.from(resultsEl!.querySelectorAll<HTMLAnchorElement>("a.wm-search-item, a.wm-search-subitem"));
    }

    function setActiveLink(links: HTMLAnchorElement[], idx: number) {
        links.forEach((el, i) => {
            el.classList.toggle("active", i === idx);
        });
        activeIndex = idx;
        if (idx >= 0 && links[idx]) {
            links[idx].scrollIntoView({ block: "nearest" });
        }
    }

    function renderMessage(msg: string) {
        resultsEl!.replaceChildren();
        const p = document.createElement("p");
        p.className = "wm-search-empty";
        p.textContent = msg;
        resultsEl!.appendChild(p);
        activeIndex = -1;
    }

    function handleResultClick(e: Event) {
        const href = (e.currentTarget as HTMLAnchorElement).getAttribute("href") || "";
        const targetUrl = new URL(href, window.location.origin);
        if (targetUrl.pathname === window.location.pathname && targetUrl.hash) {
            dialog!.close();
        }
    }

    function extractTerms(query: string): string[] {
        return query
            .replace(/"/g, " ")
            .trim()
            .split(/\s+/)
            .filter((t) => t.length >= 2);
    }

    function appendHighlighted(parent: HTMLElement, text: string, terms: string[]) {
        if (!text) return;
        if (!terms.length) {
            parent.appendChild(document.createTextNode(text));
            return;
        }
        const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        const regex = new RegExp(`(${escaped.join("|")})`, "gi");
        const parts = text.split(regex);
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            if (!part) continue;
            if (i % 2 === 1) {
                const mark = document.createElement("mark");
                mark.textContent = part;
                parent.appendChild(mark);
            } else {
                parent.appendChild(document.createTextNode(part));
            }
        }
    }

    function renderResults(items: PagefindResultData[], query: string) {
        resultsEl!.replaceChildren();
        activeIndex = -1;

        if (!items.length) {
            statusEl!.textContent = "0 results";
            renderMessage(query ? `No matches for "${query}".` : "No matching pages.");
            return;
        }

        statusEl!.textContent = items.length === 1 ? "1 page" : `${items.length} pages`;
        const terms = extractTerms(query);
        const frag = document.createDocumentFragment();

        for (const item of items) {
            const groupEl = document.createElement("div");
            groupEl.className = "wm-search-group";

            const pageTitle = item.meta?.title || item.url;
            const summary = item.meta?.summary?.trim() || "";
            const section = item.filters?.search_section?.[0] || "";

            const link = document.createElement("a");
            link.className = "wm-search-item";
            link.href = item.url;
            link.addEventListener("click", handleResultClick);

            const header = document.createElement("div");
            header.className = "wm-search-item-header";

            const titleEl = document.createElement("span");
            titleEl.className = "wm-search-item-title";
            appendHighlighted(titleEl, pageTitle, terms);
            header.appendChild(titleEl);

            if (section) {
                const badge = document.createElement("span");
                badge.className = "wm-search-item-section";
                badge.textContent = section;
                header.appendChild(badge);
            }
            link.appendChild(header);

            if (summary) {
                const snippet = document.createElement("p");
                snippet.className = "wm-search-item-snippet";
                appendHighlighted(snippet, summary, terms);
                link.appendChild(snippet);
            }

            groupEl.appendChild(link);
            frag.appendChild(groupEl);
        }

        resultsEl!.appendChild(frag);
        const links = getResultLinks();
        if (links.length) setActiveLink(links, 0);
    }

    async function runSearch() {
        const query = input!.value.trim();
        const hasTaxonomyFilter = Boolean(activeTag || activeCategory);
        const hasSectionFilter = activeFilter !== "all";
        const seq = ++searchSeq;

        if (!query && !hasTaxonomyFilter && !hasSectionFilter) {
            statusEl!.textContent = "";
            renderMessage("Type to search across posts, wiki entries, and pages.");
            return;
        }

        try {
            const client = await getClient();
            if (seq !== searchSeq) return;

            const filters: Record<string, string[]> = {};
            if (activeFilter !== "all") filters.search_section = [activeFilter];
            if (activeTag) filters.t = [activeTag];
            if (activeCategory) filters.category = [activeCategory];

            const res = await client.search(
                query || null,
                Object.keys(filters).length > 0 ? { filters } : undefined,
            );
            if (seq !== searchSeq) return;

            const data = await Promise.all(res.results.slice(0, 20).map((r) => r.data()));
            if (seq !== searchSeq) return;

            renderResults(data, query);
        } catch {
            if (seq !== searchSeq) return;
            statusEl!.textContent = "";
            renderMessage("Search index is built during `npm run build` (Pagefind).");
        }
    }
})();
