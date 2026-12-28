const postSelector = ".gh-content";
const notesWrapperSelector = ".notes-wrapper";
const footnoteRefSelector = ".footnote-ref";

function debounce<T extends (...args: unknown[]) => void>(func: T, wait: number) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    return function (this: unknown, ...args: unknown[]) {
        if (timeout) clearTimeout(timeout);
        timeout = setTimeout(() => {
            timeout = undefined;
            func.apply(this, args);
        }, wait);
    };
}

function showSidenotes() {
    document.querySelector(postSelector)?.classList.remove("hide-sidenotes");
}

function hideSidenotes() {
    document.querySelector(postSelector)?.classList.add("hide-sidenotes");
}

function showEndnotes() {
    document.querySelector(postSelector)?.classList.remove("hide-endnotes");
}

function hideEndnotes() {
    document.querySelector(postSelector)?.classList.add("hide-endnotes");
}

function insertSidenotes() {
    const postContent = document.querySelector(postSelector);
    if (!postContent) return;

    for (const child of Array.from(postContent.children)) {
        if (child.classList.contains(notesWrapperSelector.slice(1))) continue;
        if (child.nextElementSibling?.classList.contains(notesWrapperSelector.slice(1))) {
            continue;
        }

        const footnoteLinks = child.querySelectorAll<HTMLAnchorElement>(footnoteRefSelector);
        if (!footnoteLinks.length) continue;

        const sidenoteContainer = document.createElement("div");
        sidenoteContainer.className = notesWrapperSelector.slice(1);

        for (const footnoteLink of Array.from(footnoteLinks)) {
            const parentWithId = footnoteLink.parentElement;
            if (!parentWithId) continue;

            const anchorId = parentWithId.id || footnoteLink.id;
            if (!anchorId) continue;

            const href = footnoteLink.getAttribute("href");
            if (!href) continue;
            const contentId = href.replace(/^#/, "");
            const content = document.getElementById(contentId);
            if (!content) continue;

            const sidenoteWrapper = document.createElement("aside");
            sidenoteWrapper.id = `sidenote-${contentId}`;
            sidenoteWrapper.className = "note";
            sidenoteWrapper.setAttribute("role", "note");
            sidenoteWrapper.setAttribute("data-anchor-id", anchorId);
            sidenoteWrapper.innerHTML = content.innerHTML;

            sidenoteWrapper.querySelectorAll("a.footnote-backref").forEach((l) => l.remove());
            sidenoteWrapper.insertAdjacentHTML(
                "afterbegin",
                `<div class='note-identifier'>${footnoteLink.textContent ?? ""}</div>`,
            );
            sidenoteContainer.appendChild(sidenoteWrapper);
        }

        if (sidenoteContainer.children.length > 0) {
            child.insertAdjacentElement("afterend", sidenoteContainer);
        }
    }
}

function positionSidenotes() {
    const sidenotes = document.querySelectorAll<HTMLElement>("aside.note");
    const postContent = document.querySelector(postSelector);
    if (!postContent) return;

    for (let i = 0; i < sidenotes.length; i++) {
        const sidenote = sidenotes[i];
        const anchorId = sidenote.getAttribute("data-anchor-id");
        if (!anchorId) continue;
        const anchor = document.getElementById(anchorId);
        const container = sidenote.parentElement;
        if (!anchor || !container) continue;

        const containerRect = container.getBoundingClientRect();
        const anchorRect = anchor.getBoundingClientRect();
        let topOffset = anchorRect.top - containerRect.top;

        if (i > 0) {
            const prevRect = sidenotes[i - 1].getBoundingClientRect();
            const desiredTop = containerRect.top + topOffset;
            const minTop = prevRect.bottom + 10;
            if (desiredTop < minTop) {
                topOffset += minTop - desiredTop;
            }
        }

        sidenote.style.top = `${topOffset}px`;
    }
}

function insertAndPositionSidenotes() {
    if (window.matchMedia("(min-width: 102rem)").matches) {
        insertSidenotes();
        positionSidenotes();
        hideEndnotes();
        setTimeout(() => positionSidenotes(), 200);
    }
}

function onResize() {
    const sidenotesInDom = Boolean(document.querySelector(notesWrapperSelector));
    if (window.matchMedia("(min-width: 102rem)").matches) {
        if (!sidenotesInDom) insertSidenotes();
        showSidenotes();
        hideEndnotes();
        positionSidenotes();
    } else if (sidenotesInDom) {
        hideSidenotes();
        showEndnotes();
    }
}

function dehilightNotes() {
    document.querySelectorAll(".active-sidenote").forEach((el) => {
        el.classList.remove("active-sidenote");
    });
}

function onAnchorClick(evt: Event) {
    if (!window.matchMedia("(min-width: 102rem)").matches) return;
    const anchor = evt.currentTarget as HTMLAnchorElement;
    dehilightNotes();

    const href = anchor.getAttribute("href");
    if (!href) return;
    const contentId = href.replace(/^#/, "");
    const sidenote = document.getElementById(`sidenote-${contentId}`);
    if (sidenote) {
        evt.preventDefault();
        evt.stopPropagation();
        sidenote.classList.add("active-sidenote");
        sidenote.scrollIntoView({ behavior: "smooth", block: "center" });
    }
}

if (document.querySelector(postSelector)) {
    window.addEventListener("resize", debounce(onResize, 100));
    document.querySelectorAll(`a${footnoteRefSelector}`).forEach((anchor) => {
        anchor.addEventListener("click", onAnchorClick);
    });
    document.addEventListener("click", (evt) => {
        const target = evt.target as HTMLElement | null;
        if (!target?.closest(".note") && !target?.closest(".footnote-ref")) {
            dehilightNotes();
        }
    });
    insertAndPositionSidenotes();
    window.addEventListener("load", insertAndPositionSidenotes);
}
