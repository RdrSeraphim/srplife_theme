(() => {
    const dialog = document.getElementById("wm-search-dialog");
    if (!dialog) return;

    const trigger = document.getElementById("wm-search-trigger");
    const input = document.getElementById("wm-search-input");
    const resultsEl = document.getElementById("wm-search-results");
    const statusEl = document.getElementById("wm-search-status");
    const chips = Array.from(dialog.querySelectorAll(".wm-search-chip"));
    const facetsBar = document.getElementById("wm-search-facets");
    const tagSelect = document.getElementById("wm-search-tag");
    const categorySelect = document.getElementById("wm-search-category");
    const clearBtn = document.getElementById("wm-search-clear");

    let clientPromise = null;
    let hasSectionFacet = false;
    let hasTagFacet = false;
    let hasCategoryFacet = false;
    let activeFilter = "all";
    let activeTag = "";
    let activeCategory = "";
    let activeIndex = -1;
    let searchSeq = 0;
    let debounceTimer = null;

    function populateSelect(selectEl, label, entries) {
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

    function getClient() {
        if (!clientPromise) {
            const clientUrl = dialog.dataset.searchClient;
            clientPromise = import(clientUrl).then(async ({ createSearch }) => {
                const client = createSearch();
                await client.init();
                try {
                    const available = await client.filters();
                    if (available) {
                        hasSectionFacet = Object.prototype.hasOwnProperty.call(available, "search_section");
                        hasTagFacet = populateSelect(tagSelect, "Tag", available.t);
                        hasCategoryFacet = populateSelect(categorySelect, "Category", available.category);
                        updateFacetVisibility();
                    }
                } catch {
                    hasSectionFacet = false;
                }
                return client;
            });
        }
        return clientPromise;
    }

    function openSearch() {
        if (!dialog.open) {
            dialog.showModal();
        }
        getClient().catch(() => {});
        input.focus();
        input.select();
    }

    // Fallback for browsers without Invoker Commands (command="show-modal")
    if (trigger && !("commandForElement" in HTMLButtonElement.prototype)) {
        trigger.addEventListener("click", openSearch);
    } else if (trigger) {
        // Pre-warm search client when opened declaratively
        trigger.addEventListener("click", () => {
            getClient().catch(() => {});
        });
    }

    // Fallback for browsers without <dialog closedby="any">
    if (!("closedBy" in HTMLDialogElement.prototype)) {
        const isOutside = (e) => {
            const r = dialog.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        dialog.addEventListener("pointerdown", (e) => {
            pressedOutside = isOutside(e);
        });
        dialog.addEventListener("pointerup", (e) => {
            if (pressedOutside && isOutside(e)) {
                dialog.close();
            }
            pressedOutside = false;
        });
    }

    dialog.addEventListener("close", () => {
        dialog.returnValue = "";
    });

    // Global keyboard shortcuts: / and Ctrl+K / Cmd+K
    document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            openSearch();
            return;
        }
        if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !dialog.open) {
            const target = e.target;
            const tag = target && target.tagName ? target.tagName.toLowerCase() : "";
            if (tag === "input" || tag === "textarea" || tag === "select" || (target && target.isContentEditable)) {
                return;
            }
            e.preventDefault();
            openSearch();
        }
    });

    // Section filter chips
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
            input.focus();
        });
    });

    // Tag & wiki category selects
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
            input.focus();
        });
    }

    // Debounced live search
    input.addEventListener("input", () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(runSearch, 75);
    });

    // Keyboard navigation inside modal
    dialog.addEventListener("keydown", (e) => {
        if (document.activeElement && document.activeElement.tagName === "SELECT") {
            return;
        }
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

    function getResultLinks() {
        return Array.from(resultsEl.querySelectorAll("a.wm-search-item, a.wm-search-subitem"));
    }

    function setActiveLink(links, idx) {
        links.forEach((el, i) => {
            el.classList.toggle("active", i === idx);
        });
        activeIndex = idx;
        if (idx >= 0 && links[idx]) {
            links[idx].scrollIntoView({ block: "nearest" });
        }
    }

    function inferSection(group) {
        if (group.hierarchy && group.hierarchy.length > 0) {
            const top = group.hierarchy[0].toLowerCase();
            if (top === "posts" || top === "wiki" || top === "pages") {
                return top;
            }
        }
        if (group.url && group.url.startsWith("/wiki/")) return "wiki";
        return "";
    }

    function appendHighlighted(parent, text, terms) {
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

    function extractTerms(query) {
        return query
            .replace(/"/g, " ")
            .trim()
            .split(/\s+/)
            .filter((t) => t.length >= 2);
    }

    function renderMessage(msg) {
        resultsEl.replaceChildren();
        const p = document.createElement("p");
        p.className = "wm-search-empty";
        p.textContent = msg;
        resultsEl.appendChild(p);
        activeIndex = -1;
    }

    function handleResultClick(e) {
        const href = e.currentTarget.getAttribute("href") || "";
        const targetUrl = new URL(href, window.location.origin);
        if (targetUrl.pathname === window.location.pathname && targetUrl.hash) {
            dialog.close();
        }
    }

    function renderResults(groups, total, query) {
        resultsEl.replaceChildren();
        activeIndex = -1;

        if (!groups.length) {
            statusEl.textContent = "0 results";
            renderMessage(query ? `No matches for "${query}".` : "No matching pages.");
            return;
        }

        statusEl.textContent = total === 1 ? "1 page" : `${total} pages`;
        const terms = extractTerms(query);

        const frag = document.createDocumentFragment();
        for (const group of groups) {
            const groupEl = document.createElement("div");
            groupEl.className = "wm-search-group";

            const primary = group.hits[0];
            const pageTitle =
                group.hierarchy && group.hierarchy.length > 1
                    ? group.hierarchy[group.hierarchy.length - 1]
                    : primary.title || group.url;
            const section = inferSection(group);

            const link = document.createElement("a");
            link.className = "wm-search-item";
            link.href = primary.url;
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

            if (primary.localCrumbs && primary.localCrumbs.length > 0) {
                const crumb = document.createElement("div");
                crumb.className = "wm-search-item-crumb";
                appendHighlighted(crumb, `# ${primary.localCrumbs.join(" › ")}`, terms);
                link.appendChild(crumb);
            }

            if (primary.snippet) {
                const snippet = document.createElement("p");
                snippet.className = "wm-search-item-snippet";
                appendHighlighted(snippet, primary.snippet, terms);
                link.appendChild(snippet);
            }

            groupEl.appendChild(link);

            const extraHits = group.hits
                .slice(1)
                .filter((h) => h.anchor && h.localCrumbs && h.localCrumbs.length > 0)
                .slice(0, 2);

            if (extraHits.length > 0) {
                const subList = document.createElement("div");
                subList.className = "wm-search-subhits";
                for (const hit of extraHits) {
                    const subLink = document.createElement("a");
                    subLink.className = "wm-search-subitem";
                    subLink.href = hit.url;
                    subLink.addEventListener("click", handleResultClick);
                    appendHighlighted(subLink, `# ${hit.localCrumbs.join(" › ")}`, terms);
                    subList.appendChild(subLink);
                }
                groupEl.appendChild(subList);
            }

            frag.appendChild(groupEl);
        }

        resultsEl.appendChild(frag);
        const links = getResultLinks();
        if (links.length) {
            setActiveLink(links, 0);
        }
    }

    async function runSearch() {
        const query = input.value.trim();
        const hasTaxonomyFilter = Boolean(activeTag || activeCategory);
        const seq = ++searchSeq;

        if (!query && !hasTaxonomyFilter) {
            statusEl.textContent = "";
            renderMessage("Type to search across posts, wiki entries, and pages.");
            return;
        }

        try {
            const client = await getClient();
            if (seq !== searchSeq) return;

            const filters = {};
            if (activeFilter !== "all" && hasSectionFacet) {
                filters.search_section = [activeFilter];
            }
            if (activeTag) {
                filters.t = [activeTag];
            }
            if (activeCategory) {
                filters.category = [activeCategory];
            }

            const opts = { limit: 20, groupByPage: true };
            if (Object.keys(filters).length > 0) {
                opts.filters = filters;
            }
            if (activeFilter !== "all" && !hasSectionFacet) {
                opts.limit = 100;
            }

            const res = await client.search(query, opts);
            if (seq !== searchSeq) return;

            let groups = res.results || [];
            let total = res.total || 0;

            if (activeFilter !== "all" && !hasSectionFacet) {
                groups = groups.filter((g) => inferSection(g) === activeFilter);
                total = groups.length;
                groups = groups.slice(0, 20);
            }

            renderResults(groups, total, query);
        } catch (err) {
            if (seq !== searchSeq) return;
            statusEl.textContent = "";
            renderMessage("Search index failed to load.");
            console.error("Search error:", err);
        }
    }
})();
