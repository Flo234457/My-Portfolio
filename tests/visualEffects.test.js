import assert from "node:assert/strict";
import test from "node:test";
import { getBreakpoint, isHiddenAt } from "../src/data/responsive.js";
import { getElementStyle } from "../src/data/elementStyles.js";
import { animationFields, getAnimationStyle, getBackgroundProps, normalizeEffect } from "../src/data/visualEffects.js";
import { copyElement } from "../src/editor/elements.js";
import { duplicatePage } from "../src/editor/pageManagement.js";

test("resolves exact breakpoint overrides without changing base styles", () => {
    const block = { type: "heading", properties: {
        style: { fontSize: 24, color: "#123456" },
        responsive: {
            mobile: { style: { fontSize: 16, color: "invalid" } },
            tablet: { hidden: true, style: { fontSize: 20 } },
        },
    } };
    assert.deepEqual([390, 639, 640, 1023, 1024, 1200].map(getBreakpoint), ["mobile", "mobile", "tablet", "tablet", "desktop", "desktop"]);
    assert.deepEqual(getElementStyle(block, "mobile"), { fontSize: 16, color: "#123456" });
    assert.deepEqual(getElementStyle(block, "tablet"), { fontSize: 20, color: "#123456" });
    assert.deepEqual(getElementStyle(block, "desktop"), { fontSize: 24, color: "#123456" });
    assert.equal(isHiddenAt(block, "tablet"), true);
    assert.equal(isHiddenAt(block, "mobile"), false);
});

test("normalizes animation presets, timing and repetition", () => {
    const animation = normalizeEffect(animationFields, { preset: "float", delay: -50, duration: 20000, easing: "invalid", repetitions: "infinite", trigger: "scroll" });
    assert.equal(animation.trigger, "scroll");
    assert.equal(animation.delay, 0);
    assert.equal(animation.duration, 10000);
    assert.equal(getAnimationStyle(animation)["--block-animation"], "builder-float 10000ms ease-out 0ms infinite backwards");
    assert.equal(normalizeEffect(animationFields, { preset: "invalid" }).preset, "none");
});

test("creates solid, gradient and URL backgrounds with independent overlays", () => {
    assert.deepEqual(getBackgroundProps(), {});
    assert.equal(getBackgroundProps({ type: "solid", color: "#123456" }).style.backgroundImage, "none");
    assert.match(getBackgroundProps({ type: "gradient", angle: 90 }).style.backgroundImage, /^linear-gradient\(90deg/);
    const props = getBackgroundProps({ type: "image", source: "/assets/tree.png", size: "contain", repeat: "repeat-x", position: "top left", overlayOpacity: 50 });
    assert.match(props.style.backgroundImage, /^linear-gradient\(.+\), url\("\/assets\/tree.png"\)$/);
    assert.equal(props.style.backgroundPosition, "center, top left");
    assert.equal(props.style.backgroundSize, "100% 100%, contain");
    assert.equal(props.style.backgroundRepeat, "no-repeat, repeat-x");
    assert.equal(getBackgroundProps({ type: "image", source: 'https://example.com/image");bad' }).style.backgroundImage, "none");
    assert.equal(getBackgroundProps({ type: "image", source: "javascript:alert(1)" }).style.backgroundImage, "none");
});

test("GIF backgrounds provide a static layer for reduced motion", () => {
    const gif = getBackgroundProps({ type: "gif", source: "https://example.com/animated", overlayOpacity: 25 });
    assert.equal(gif["data-animated-background"], "");
    assert.match(gif.style["--motion-background"], /url\(/);
    assert.doesNotMatch(gif.style["--static-background"], /url\(/);
    assert.equal(getBackgroundProps({ type: "image", source: "/animation.GIF?version=1" })["data-animated-background"], "");
});

test("duplicate elements and pages have independent visual settings", () => {
    const element = { type: "section", content: "", properties: {
        animation: { preset: "fade" },
        background: { type: "solid", color: "#123456" },
        responsive: { mobile: { style: { width: 100 } } },
    } };
    const copy = copyElement(element);
    copy.properties.responsive.mobile.style.width = 200;
    copy.properties.background.type = "gradient";
    copy.properties.animation.preset = "pulse";
    assert.equal(element.properties.responsive.mobile.style.width, 100);
    assert.equal(element.properties.background.type, "solid");
    assert.equal(element.properties.animation.preset, "fade");

    const page = { id: 1, title: "Work", slug: "work", background: { type: "solid" }, blocks: [element] };
    const duplicated = duplicatePage({ pages: [page], navigation: [] }, 1, 2).pages[1];
    assert.deepEqual(duplicated.background, page.background);
    assert.notEqual(duplicated.background, page.background);
});
