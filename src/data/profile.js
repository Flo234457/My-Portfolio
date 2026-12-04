import { initialSite } from "./pages";

export const homePage = initialSite.pages.find(page => page.slug === "");
export const profileName = homePage.blocks.find(block => block.id === "profile-name").content;

const introBlockIds = new Set(homePage.blocks.map(block => block.id));

export function isHomeIntroBlock(id) {
    return introBlockIds.has(id);
}
