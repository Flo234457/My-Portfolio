import { layoutTypes } from "../data/layouts.js";
import { defaultSkills } from "../data/skills.js";
import { defaultHighlightedProjects } from "../data/highlightedProjects.js";
export const elementLibrary = [
    { type: "heading", label: "Heading", content: "New heading" },
    { type: "paragraph", label: "Paragraph", content: "New paragraph" },
    { type: "image", label: "Image", content: "", properties: { src: "" } },
    { type: "button", label: "Button", content: "New button", properties: { href: "" } },
    { type: "divider", label: "Divider", content: "", properties: { thickness: 1 } },
    { type: "spacer", label: "Spacer", content: "", properties: { height: 32 } },
    { type: "skills", label: "Skills Section", content: "Skills", properties: { skills: defaultSkills } },
    { type: "highlighted-projects", label: "Highlighted Projects", content: "Highlighted Projects", properties: { projects: defaultHighlightedProjects } },
    ...layoutTypes.map(type => ({ type, label: type[0].toUpperCase() + type.slice(1), content: "", children: [] })),
];

export function copyElement({ type, content, properties, children }) {
    return {
        id: crypto.randomUUID(),
        type,
        content,
        ...(properties && { properties: structuredClone(properties) }),
        ...(children && { children: children.map(copyElement) }),
    };
}
