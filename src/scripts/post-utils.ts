document.addEventListener("DOMContentLoaded", function () {
    const content = document.querySelector(".gh-content");
    if (!content) return;

    const headers = content.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6");

    headers.forEach((header) => {
        if (!header.id) {
            const id = (header.textContent ?? "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/(^-|-$)/g, "");
            header.id = id;
        }

        if (header.querySelector(".header-anchor")) return;

        const anchor = document.createElement("a");
        anchor.href = `#${header.id}`;
        anchor.className = "header-anchor";
        anchor.textContent = "¶";
        anchor.setAttribute("aria-hidden", "true");

        header.prepend(anchor);
    });
});
