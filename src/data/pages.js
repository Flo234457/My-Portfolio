import { homePage } from "./profile";

export const pages = [
    homePage,
    {
        id: 1,
        slug: "projects",
        title: "My Projects",
        description: "Explore the software engineering projects built by Flourish Olushola.",
        blocks: [
            {
                id: 101,
                type: "heading",
                content: "My Projects"
            },
            {
                id: 102,
                type: "paragraph",
                content: "Explore the projects I've built."
            },
            {
                id: 103,
                type: "button",
                content: "View GitHub",
                properties: {
                    href: "https://github.com/Flo234457",
                    icon: "github"
                }
            }
        ]
    },
    {
        id: 2,
        slug: "experience",
        title: "My Experience",
        description: "Learn about Flourish Olushola’s software engineering journey.",
        blocks: [
            {
                id: 201,
                type: "heading",
                content: "My Experience"
            },
            {
                id: 202,
                type: "paragraph",
                content: "My software engineering journey."
            }
        ]
    }
];

export const initialSite = {
    pages,
    navigation: [
        { id: "nav-home", pageId: homePage.id },
        { id: "nav-projects", pageId: 1, label: "Projects" },
        { id: "nav-experience", pageId: 2, label: "Experience" },
    ],
};

export function findPublicPage(slug = "") {
    return pages.find(page => page.slug === slug.toLowerCase());
}
