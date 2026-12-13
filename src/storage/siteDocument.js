import { isLayout, layoutTypes } from "../data/layouts.js";
import { normalizeSlug, validateSlug } from "../data/pageSlugs.js";
import { mediaIdPattern } from "../data/mediaAssets.js";
import { validSkillsSettings } from "../data/skills.js";
import { validHighlightedProjects } from "../data/highlightedProjects.js";

export const schemaVersion = 1;
const blockTypes = new Set(["heading", "paragraph", "image", "button", "divider", "spacer", "skills", "highlighted-projects", ...layoutTypes]);

function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isId(value) {
    return (typeof value === "string" && Boolean(value.trim())) || Number.isSafeInteger(value);
}

function requireValue(condition, message) {
    if (!condition) throw new Error(message);
}

function validateSettings(settings, depth = 0, skipSkills = false, skipProjects = false) {
    requireValue(isRecord(settings) && depth < 16, "Invalid style, layout or background settings.");
    for (const [key, value] of Object.entries(settings)) {
        if (skipSkills && key === "skills") continue;
        if (skipProjects && key === "projects") continue;
        requireValue(!["__proto__", "constructor", "prototype"].includes(key), "Invalid settings key.");
        if (key === "mediaId") requireValue(value === null || (typeof value === "string" && mediaIdPattern.test(value)), "Invalid media reference.");
        if (isRecord(value)) validateSettings(value, depth + 1);
        else requireValue(
            value === null || typeof value === "string" || typeof value === "boolean" || Number.isFinite(value),
            "Invalid settings value.",
        );
    }
}

function validateBlocks(blocks, seen, depth = 0) {
    requireValue(Array.isArray(blocks) && depth < 100, "Invalid or excessively nested element list.");
    for (const block of blocks) {
        requireValue(isRecord(block) && isId(block.id) && !seen.has(block.id), "Element IDs must be unique.");
        seen.add(block.id);
        requireValue(blockTypes.has(block.type) && typeof block.content === "string", "Invalid element type or content.");
        if (block.type === "skills") {
            requireValue(isRecord(block.properties) && validSkillsSettings(block.properties.skills), "Invalid Skills Section settings.");
        }
        if (block.type === "highlighted-projects") {
            requireValue(isRecord(block.properties) && validHighlightedProjects(block.properties.projects), "Invalid Highlighted Projects settings.");
        }
        if (block.properties !== undefined) {
            validateSettings(block.properties, 0, block.type === "skills", block.type === "highlighted-projects");
            for (const key of ["style", "layout", "animation", "responsive", "background"]) {
                if (block.properties[key] !== undefined) validateSettings(block.properties[key]);
            }
            for (const key of ["src", "href", "icon", "profileStyle"]) {
                requireValue(block.properties[key] === undefined || typeof block.properties[key] === "string", "Invalid element property.");
            }
        }
        if (block.children !== undefined) {
            requireValue(isLayout(block), "Only layout elements can contain children.");
            validateBlocks(block.children, seen, depth + 1);
        }
    }
}

export function validateSite(site) {
    requireValue(isRecord(site) && Array.isArray(site.pages) && Array.isArray(site.navigation), "Expected pages and navigation arrays.");
    const pageIds = new Set();
    const slugs = new Set();
    const blockIds = new Set();
    for (const page of site.pages) {
        requireValue(isRecord(page) && isId(page.id) && !pageIds.has(page.id), "Page IDs must be unique.");
        requireValue(typeof page.title === "string" && page.title.trim(), "Each page needs a title.");
        requireValue(typeof page.slug === "string" && !slugs.has(page.slug), "Page slugs must be unique.");
        requireValue(page.id === "home"
            ? page.slug === ""
            : page.slug === normalizeSlug(page.slug) && !validateSlug(page.slug, []), "Invalid or reserved page slug.");
        requireValue(page.description === undefined || typeof page.description === "string", "Invalid SEO description.");
        if (page.background !== undefined) validateSettings(page.background);
        pageIds.add(page.id);
        slugs.add(page.slug);
        validateBlocks(page.blocks, blockIds);
    }
    requireValue(pageIds.has("home"), "The site must include its homepage.");

    const entryIds = new Set();
    for (const entry of site.navigation) {
        requireValue(isRecord(entry) && isId(entry.id) && !entryIds.has(entry.id), "Navigation IDs must be unique.");
        requireValue(entry.label === undefined || typeof entry.label === "string", "Invalid navigation label.");
        requireValue(entry.hidden === undefined || typeof entry.hidden === "boolean", "Invalid navigation visibility.");
        requireValue(entry.pageId != null ? pageIds.has(entry.pageId) : typeof entry.href === "string", "Invalid navigation destination.");
        entryIds.add(entry.id);
    }
    return site;
}

export function createDocument(site) {
    return { schemaVersion, site: validateSite(site) };
}

export function parseDocument(text) {
    let document;
    try {
        document = JSON.parse(text);
    } catch {
        throw new Error("This file is not valid JSON.");
    }
    requireValue(isRecord(document) && document.schemaVersion === schemaVersion, "Unsupported website document version.");
    return validateSite(document.site);
}
