import assert from "node:assert/strict";
import test from "node:test";
import { getNavigationLinks } from "../src/data/siteNavigation.js";
import { createPage, deletePage, duplicatePage, normalizeSlug, updatePageDetails, validateSlug } from "../src/editor/pageManagement.js";

const heading = Object.freeze({ id: 101, type: "heading", content: "Project", properties: Object.freeze({ style: Object.freeze({ fontSize: 24 }) }) });
const grid = Object.freeze({ id: 102, type: "grid", properties: Object.freeze({ layout: Object.freeze({ columns: 2 }) }), children: Object.freeze([heading]) });
const site = Object.freeze({
    pages: Object.freeze([
        Object.freeze({ id: "home", slug: "", title: "Home", blocks: Object.freeze([]) }),
        Object.freeze({ id: "projects", slug: "projects", title: "Projects", description: "My portfolio projects", blocks: Object.freeze([grid]) }),
    ]),
    navigation: Object.freeze([
        Object.freeze({ id: "nav-home", pageId: "home" }),
        Object.freeze({ id: "nav-projects", pageId: "projects" }),
        Object.freeze({ id: "github", label: "GitHub", href: "https://github.com/" }),
    ]),
});

test("creates blank pages with distinct slugs and hidden navigation entries", () => {
    const first = createPage(site, "a");
    const second = createPage(first, "b");
    assert.deepEqual(second.pages.slice(-2).map(page => [page.id, page.slug, page.blocks]), [
        ["a", "untitled-page", []], ["b", "untitled-page-2", []],
    ]);
    assert.equal(second.navigation.at(-1).hidden, true);
    assert.equal(getNavigationLinks(second.pages, second.navigation).length, 3);
    assert.equal(site.pages.length, 2);
});

test("removes a page and its navigation reference while protecting the root homepage", () => {
    const deleted = deletePage(site, "projects");
    assert.deepEqual(deleted.pages.map(page => page.id), ["home"]);
    assert.deepEqual(deleted.navigation.map(entry => entry.id), ["nav-home", "github"]);
    assert.equal(deletePage(site, "home"), site);
    assert.equal(deletePage(site, "unknown"), site);
});

test("duplicates a whole page with independent styles and recursive fresh IDs", () => {
    const first = duplicatePage(site, "projects", "copy");
    const copy = first.pages.at(-1);
    assert.equal(copy.slug, "projects-copy");
    assert.equal(copy.description, "My portfolio projects");
    assert.notEqual(copy.blocks[0].id, grid.id);
    assert.notEqual(copy.blocks[0].children[0].id, heading.id);
    assert.deepEqual(copy.blocks[0].properties, grid.properties);
    assert.notEqual(copy.blocks[0].properties.layout, grid.properties.layout);
    assert.deepEqual(copy.blocks[0].children[0].properties, heading.properties);
    assert.notEqual(copy.blocks[0].children[0].properties.style, heading.properties.style);
    assert.equal(duplicatePage(first, "projects", "again").pages.at(-1).slug, "projects-copy-2");
    assert.equal(duplicatePage(site, "home", "home-copy").pages.at(-1).slug, "home-copy");
});

test("rejects malformed, duplicate and reserved slugs and normalizes valid inputs", () => {
    assert.equal(normalizeSlug(" /New-Page "), "new-page");
    for (const slug of ["", "/", "/DEV", "assets", "projects", "folder/page", "a--b", "a b", "a".repeat(65)]) {
        assert.ok(validateSlug(slug, site.pages), slug);
    }
    assert.equal(validateSlug("/PROJECTS", site.pages, "projects"), "");
    assert.equal(validateSlug("new-page", site.pages), "");
    assert.equal(updatePageDetails(site, "projects", { title: "Projects", slug: "dev", description: "" }), site);
    assert.equal(updatePageDetails(site, "home", { title: "Welcome", slug: "changed", description: "" }).pages[0].slug, "");
});

test("navigation derives updated title and URL from the stable page reference", () => {
    const renamed = updatePageDetails(site, "projects", { title: "Selected work", slug: "/WORK", description: " Updated " });
    assert.equal(renamed.pages[1].description, "Updated");
    const links = getNavigationLinks(renamed.pages, [
        ...renamed.navigation,
        { id: "invalid", label: "Invalid", href: "javascript:alert(1)" },
    ]);
    assert.deepEqual(links[1], { id: "nav-projects", pageId: "projects", label: "Selected work", href: "/work" });
    assert.equal(links.length, 3);
    assert.equal(site.pages[1].slug, "projects");
});
