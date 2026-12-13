export const defaultHighlightedProjects = [
    {
        id: "dagba",
        technicalTitle: "Automated Plant Care",
        name: "Dagba",
        tags: ["Arduino", "C++", "HTML"],
        overview: "An automated plant-care system designed to help new growers look after their plants. An Arduino microcontroller runs the sensing and control logic in C++, and an HTML interface displays information.",
        whatIBuilt: "I built the sensing and control flow around an Arduino microcontroller, then connected it to an HTML interface that makes the plant data easier to understand.",
        gallery: [],
    },
    {
        id: "whistleblower",
        technicalTitle: "GBV Support App",
        name: "Whistleblower",
        tags: ["Thunkable", "Block coding"],
        overview: "An app designed to support women experiencing or at risk of gender-based violence. Built in Thunkable using block-based programming.",
        whatIBuilt: "I designed the app flow and implemented the experience in Thunkable using block-based programming.",
        gallery: [],
    },
    {
        id: "bookmarks",
        technicalTitle: "Online Bookshelf",
        name: "BookMarks",
        tags: ["Astro", "YAML", "Supabase", "AWS"],
        overview: "An online bookshelf built with Astro and YAML configuration. It uses Supabase for authentication and data storage and is deployed on AWS.",
        whatIBuilt: "I built the Astro site, structured its content with YAML, connected authentication and storage through Supabase, and deployed it to AWS.",
        gallery: [],
    },
    {
        id: "portfolio-cms",
        technicalTitle: "Portfolio CMS",
        name: "Personal Portfolio",
        tags: ["React", "Supabase"],
        overview: "A custom React CMS for my portfolio. Its private Dev Mode lets me edit and publish site content, with Supabase storing the portfolio data.",
        whatIBuilt: "I built the React editing experience, the draft and publish workflow, and the Supabase-backed content and media storage.",
        gallery: [],
    },
];

export function validHighlightedProjects(value) {
    if (!Array.isArray(value) || value.length > 12) return false;
    const ids = new Set();
    return value.every(project => {
        if (!project || typeof project !== "object" || ids.has(project.id)) return false;
        ids.add(project.id);
        return typeof project.id === "string" && project.id.trim()
            && typeof project.technicalTitle === "string"
            && typeof project.name === "string" && project.name.trim()
            && Array.isArray(project.tags) && project.tags.length <= 12
            && project.tags.every(tag => typeof tag === "string" && tag.length <= 80)
            && typeof project.overview === "string" && project.overview.length <= 2000
            && typeof project.whatIBuilt === "string" && project.whatIBuilt.length <= 2000
            && Array.isArray(project.gallery) && project.gallery.length <= 20
            && project.gallery.every(photo => photo && typeof photo === "object"
                && typeof photo.mediaId === "string" && photo.mediaId
                && typeof photo.alt === "string" && photo.alt.length <= 500
                && typeof photo.caption === "string" && photo.caption.length <= 500);
    });
}
