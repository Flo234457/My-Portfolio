export const animationPresets = {
    none: "None", fade: "Fade in", slide: "Slide in", scale: "Scale", float: "Float", pulse: "Pulse",
};

const easing = {
    "ease-in-out": "Ease in-out", "ease-in": "Ease in", "ease-out": "Ease out", linear: "Linear",
};

export const animationFields = {
    preset: { label: "Animation", choices: animationPresets, initial: "none" },
    trigger: { label: "Trigger", choices: { load: "On load", hover: "On hover or keyboard focus", scroll: "On scroll into view" }, initial: "load" },
    duration: { label: "Duration (ms)", min: 100, max: 10000, step: 50, initial: 650 },
    delay: { label: "Delay (ms)", min: 0, max: 5000, step: 50, initial: 0 },
    easing: { label: "Easing", choices: easing, initial: "ease-out" },
    repetitions: { label: "Repetitions", choices: { 1: "Once", 2: "Twice", 3: "Three times", infinite: "Loop" }, initial: "1" },
};

export const backgroundFields = {
    type: { label: "Background", choices: { default: "Original", solid: "Solid colour", gradient: "Gradient", image: "Image", gif: "Animated GIF" }, initial: "default" },
    color: { label: "Colour", type: "color", initial: "#fffaf3" },
    endColor: { label: "End colour", type: "color", initial: "#f5d6e2" },
    angle: { label: "Gradient angle (°)", min: 0, max: 360, initial: 110 },
    source: { label: "Image URL", type: "text", initial: "" },
    position: { label: "Position", choices: Object.fromEntries(["center", "top", "bottom", "left", "right", "top left", "top right", "bottom left", "bottom right"].map(value => [value, value])), initial: "center" },
    size: { label: "Size", choices: { cover: "Cover", contain: "Contain", auto: "Original size" }, initial: "cover" },
    repeat: { label: "Repeat", choices: { "no-repeat": "No repeat", repeat: "Both axes", "repeat-x": "Horizontally", "repeat-y": "Vertically" }, initial: "no-repeat" },
    overlay: { label: "Overlay colour", type: "color", initial: "#173d4a" },
    overlayOpacity: { label: "Overlay opacity (%)", min: 0, max: 100, initial: 0 },
};

export function normalizeEffect(fields, values = {}) {
    return Object.fromEntries(Object.entries(fields).map(([key, field]) => {
        const value = values?.[key];
        if (field.choices) return [key, Object.hasOwn(field.choices, value) ? String(value) : field.initial];
        if (field.type === "color") return [key, typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value : field.initial];
        if (field.type === "text") return [key, typeof value === "string" ? value : field.initial];
        return [key, typeof value === "number" && Number.isFinite(value)
            ? Math.round(Math.max(field.min, Math.min(field.max, value)))
            : field.initial];
    }));
}

export function isBackgroundSource(source) {
    const url = source.trim();
    if (!/^(https?:\/\/|\/(?!\/))/i.test(url) || /["\\]/.test(url)
        || Array.from(url).some(character => character.charCodeAt(0) <= 32)) return false;
    try {
        new URL(url, "https://portfolio.invalid");
        return true;
    } catch {
        return false;
    }
}

export function getBackgroundProps(settings, managedSource) {
    const background = normalizeEffect(backgroundFields, settings);
    if (background.type === "default") return {};

    const { type, color, endColor, angle, position, size, repeat, overlay, overlayOpacity } = background;
    const source = settings?.mediaId ? managedSource ?? "" : background.source.trim();
    const overlayAlpha = Math.round(overlayOpacity * 255 / 100).toString(16).padStart(2, "0");
    const overlayLayer = overlayOpacity ? `linear-gradient(${overlay}${overlayAlpha}, ${overlay}${overlayAlpha})` : "";
    const managedBlob = settings?.mediaId && /^blob:[^"\\]+$/.test(source);
    const image = (type === "image" || type === "gif") && (managedBlob || isBackgroundSource(source));
    const layer = image ? `url("${source}")` : type === "gradient" ? `linear-gradient(${angle}deg, ${color}, ${endColor})` : "";
    const layers = [overlayLayer, layer].filter(Boolean).join(", ");
    const style = {
        backgroundColor: color,
        backgroundPosition: overlayLayer && layer ? `center, ${position}` : layer ? position : "center",
        backgroundSize: overlayLayer && layer ? `100% 100%, ${size}` : layer ? size : "100% 100%",
        backgroundRepeat: overlayLayer && layer ? `no-repeat, ${repeat}` : layer ? repeat : "no-repeat",
    };
    if (image && (type === "gif" || /\.gif(?:[?#]|$)/i.test(source))) {
        return {
            "data-animated-background": "",
            style: { ...style, "--motion-background": layers, "--static-background": overlayLayer || "none" },
        };
    }
    return { style: { ...style, backgroundImage: layers || "none" } };
}

export function getAnimationStyle(animation) {
    return {
        "--block-animation": `builder-${animation.preset} ${animation.duration}ms ${animation.easing} ${animation.delay}ms ${animation.repetitions} backwards`,
    };
}
