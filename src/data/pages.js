export const pages = [
    {
        id: 1,
        slug: "projects",
        title: "My Projects",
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
