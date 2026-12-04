import portrait from "../assets/flourish.png";

export const profileName = "Flourish Olushola";

export const homePage = {
    id: "home",
    slug: "",
    title: "Home",
    description: "Flourish Olushola’s software engineering portfolio and projects.",
    blocks: [
        { id: "profile-role", type: "paragraph", content: "Software engineering student", properties: { profileStyle: "role" } },
        { id: "profile-name", type: "heading", content: profileName, properties: { profileStyle: "name" } },
        {
            id: "profile-portrait",
            type: "image",
            content: `Portrait of ${profileName}`,
            properties: { src: portrait, width: 193, height: 210, profileStyle: "portrait" },
        },
        {
            id: "profile-bio",
            type: "paragraph",
            content: "I study Immersive Software Engineering at the University of Limerick. I’ve worked with Java and Python through coursework and personal projects, and I’m interested in using technology to drive social change.",
            properties: { profileStyle: "bio" },
        },
        {
            id: "profile-projects",
            type: "button",
            content: "View projects",
            properties: { href: "/projects", profileStyle: "primaryAction" },
        },
        {
            id: "profile-github",
            type: "button",
            content: "GitHub",
            properties: { href: "https://github.com/Flo234457", icon: "github", profileStyle: "secondaryAction" },
        },
    ],
};

const introBlockIds = new Set(homePage.blocks.map(block => block.id));

export function isHomeIntroBlock(id) {
    return introBlockIds.has(id);
}
