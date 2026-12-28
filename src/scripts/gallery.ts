function setFlex(img: HTMLImageElement) {
    if (img.naturalWidth && img.naturalHeight && img.parentElement) {
        const ratio = img.naturalWidth / img.naturalHeight;
        img.parentElement.style.flex = `${ratio} 1 0%`;
    }
}

function applyGalleryFlex() {
    const images = document.querySelectorAll<HTMLImageElement>(".kg-gallery-image img");

    for (const img of images) {
        // Skip images that already have a computed aspect-ratio flex from build time
        const parentFlex = img.parentElement?.style.flex ?? "";
        if (parentFlex && !parentFlex.startsWith("1 1 ")) {
            continue;
        }
        if (img.complete && img.naturalWidth) {
            setFlex(img);
        } else {
            img.addEventListener("load", function () {
                setFlex(this);
            });
        }
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyGalleryFlex);
} else {
    applyGalleryFlex();
}
