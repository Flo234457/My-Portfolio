import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import {
    createCategory, createSkill, duplicateSkill, moveSkillEntry, updateSkillCategory,
} from "../src/data/skills.js";
import { copyElement, elementLibrary } from "../src/editor/elements.js";
import { insertElement } from "../src/editor/elementTree.js";
import { createOwnerSiteStorage } from "../src/storage/ownerSiteStorage.js";
import { createDocument, parseDocument } from "../src/storage/siteDocument.js";

function siteWithSkills() {
    const block = copyElement(elementLibrary.find(template => template.type === "skills"));
    const blocks = insertElement([], block, { parentId: null, beforeId: null });
    const site = {
        pages: [
            { id: "home", slug: "", title: "Home", blocks },
            { id: 2, slug: "my-project", title: "My project", blocks: [] },
        ],
        navigation: [],
    };
    return { block, site, settings: block.properties.skills };
}

test("adds independent Skills Sections through the library and edits or moves their entries", () => {
    const { block, settings } = siteWithSkills();
    const copy = copyElement(block);
    const first = settings.categories[0];
    const second = createCategory("backend");
    const skill = { ...createSkill("postgres"), projectIds: [2] };
    let categories = [...settings.categories, second];
    categories = updateSkillCategory(categories, second.id, item => ({ ...item, skills: [skill] }));
    categories = moveSkillEntry(categories, { kind: "category", id: second.id }, { kind: "category", beforeId: first.id });
    assert.deepEqual(categories.map(item => item.id), [second.id, first.id]);
    categories = moveSkillEntry(categories, { kind: "skill", id: skill.id, categoryId: second.id },
        { kind: "skill", categoryId: first.id, beforeId: "react" });
    assert.deepEqual(categories[0].skills, []);
    assert.deepEqual(categories[1].skills.map(item => item.id), ["javascript", "postgres", "react"]);
    categories = moveSkillEntry(categories, { kind: "skill", id: "react", categoryId: first.id },
        { kind: "skill", categoryId: first.id, beforeId: "javascript" });
    assert.deepEqual(categories[1].skills.map(item => item.id), ["react", "javascript", "postgres"]);
    const skills = duplicateSkill(categories[1].skills, skill.id, "copy");
    assert.deepEqual(skills.at(-1), { ...skill, id: "copy" });
    assert.notEqual(skills.at(-1).projectIds, skill.projectIds);
    assert.deepEqual(copy.properties.skills.categories, settings.categories);
    assert.notEqual(copy.properties.skills.categories, settings.categories);
    assert.deepEqual(settings.categories[0].skills.map(item => item.id), ["javascript", "react"]);
});

test("validates the new block without permitting arbitrary arrays on existing blocks", () => {
    const { block, site, settings } = siteWithSkills();
    assert.deepEqual(parseDocument(JSON.stringify(createDocument(site))), site);
    for (const change of [
        settings => { settings.layout = ["grid"]; },
        settings => { settings.appearance.columns = 0; },
        settings => { settings.appearance.card = "url(https://example.test)"; },
        settings => { settings.categories[0].skills[0].id = settings.categories[0].id; },
        settings => { settings.categories[0].skills[0].projectIds = [2, 2]; },
        settings => { settings.categories[0].skills[0].hidden = "false"; },
    ]) {
        const malformed = structuredClone(site);
        change(malformed.pages[0].blocks[0].properties.skills);
        assert.throws(() => createDocument(malformed), /Invalid Skills Section settings/);
    }
    block.type = "paragraph";
    assert.throws(() => createDocument(site), /Invalid settings value/);
    delete block.properties;
    assert.doesNotThrow(() => createDocument(site));
    assert.equal(settings.layout, "cards");
});

test("saves and reloads Skills Sections via the owner draft and publish adapter", async () => {
    const { site, settings } = siteWithSkills();
    settings.layout = "inventory";
    settings.subtitle = "Current toolkit";
    settings.appearance = { iconSize: 32, card: "#abcdef", showNames: false };
    settings.categories[0].skills[0].projectIds = [2];
    settings.categories[0].skills[0].href = "https://example.test/";
    let draft;
    let published;
    const client = {
        from(table) {
            assert.equal(table, "website_drafts");
            return { select: () => ({ eq: () => ({ single: async () => ({ data: structuredClone(draft) }) }) }) };
        },
        async rpc(name, args) {
            if (name === "save_website_draft") {
                assert.equal(args.p_revision, 0);
                draft = { document: structuredClone(args.p_document), revision: 1 };
                return { data: draft.revision };
            }
            assert.equal(name, "publish_website_draft");
            assert.equal(args.p_revision, draft.revision);
            published = structuredClone(draft.document);
            return { data: 2 };
        },
    };
    const revision = await createOwnerSiteStorage(client).saveDraft(site, 0);
    const refreshed = createOwnerSiteStorage(client);
    assert.deepEqual(await refreshed.loadDraft(), { site, revision });
    await refreshed.publish(revision);
    assert.deepEqual(parseDocument(JSON.stringify(published)), site);
});

test("renders all three layouts, visibility, project links and the editor fields", async t => {
    const server = await createServer({
        configFile: false,
        plugins: [react()],
        server: { middlewareMode: true, ws: false, watch: null },
    });
    t.after(() => server.close());
    const [{ BlockRenderer }, { SitePagesContext }, { SkillsControls }] = await Promise.all([
        server.ssrLoadModule("/src/components/BlockRenderer.jsx"),
        server.ssrLoadModule("/src/components/sitePagesContext.js"),
        server.ssrLoadModule("/src/editor/SkillsControls.jsx"),
    ]);
    const { block, site, settings } = siteWithSkills();
    settings.categories[0].skills[0].projectIds = [2];
    settings.categories[0].skills[0].href = "javascript:alert(1)";
    settings.categories[0].skills[1].hidden = true;
    settings.categories.push({ ...createCategory("hidden"), name: "Private category", hidden: true });

    for (const layout of ["cards", "grid", "inventory"]) {
        settings.layout = layout;
        settings.appearance = { columns: 3, grouped: false };
        const html = renderToStaticMarkup(createElement(MemoryRouter, null,
            createElement(SitePagesContext.Provider, { value: site.pages }, createElement(BlockRenderer, { block }))));
        assert.match(html, new RegExp(`data-skills-layout="${layout}"`));
        assert.match(html, /--skills-columns:3/);
        assert.match(html, /JavaScript/);
        assert.match(html, /href="\/my-project"/);
        assert.doesNotMatch(html, /Private category|>React<|javascript:|Add skill/);
        if (layout === "grid") assert.doesNotMatch(html, /<h3/);
        else assert.match(html, /<h3/);
    }

    const inspector = renderToStaticMarkup(createElement(SkillsControls, { block, pages: site.pages }));
    assert.match(inspector, /Search icons/);
    assert.match(inspector, /Drag Technologies/);
    assert.match(inspector, /Add category/);
    assert.match(inspector, /Duplicate skill/);
    assert.match(inspector, /Associated projects/);
    assert.match(inspector, /Retro RPG Inventory/);
});
