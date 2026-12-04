export const elementLibrary = [
    { type: "heading", label: "Heading", content: "New heading" },
    { type: "paragraph", label: "Paragraph", content: "New paragraph" },
    { type: "image", label: "Image", content: "", properties: { src: "" } },
    { type: "button", label: "Button", content: "New button", properties: { href: "" } },
    { type: "divider", label: "Divider", content: "", properties: { thickness: 1 } },
    { type: "spacer", label: "Spacer", content: "", properties: { height: 32 } },
];

export function copyElement({ type, content, properties }) {
    return {
        id: crypto.randomUUID(),
        type,
        content,
        ...(properties && {
            properties: {
                ...properties,
                ...(properties.style && { style: { ...properties.style } }),
            },
        }),
    };
}
