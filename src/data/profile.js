import { initialSite } from "./pages";

export const homePage = initialSite.pages.find(page => page.slug === "");
export const profileName = homePage.blocks.find(block => block.id === "profile-name").content;

const introBlockIds = new Set(["profile-role", "profile-name", "profile-portrait", "profile-bio", "profile-projects", "profile-github"]);

export function isHomeIntroBlock(id) {
    return introBlockIds.has(id);
}
