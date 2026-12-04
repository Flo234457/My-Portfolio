import { FaGithub } from "react-icons/fa";
import { Link } from "react-router-dom";
import { getElementStyle } from "../data/elementStyles";

const defaultClasses = {
    heading: "text-4xl font-bold",
    paragraph: "text-lg",
    image: "block max-h-80 max-w-full rounded-xl object-contain",
    button: "inline-flex items-center gap-2 bg-primary px-6 py-3 rounded-lg",
};

export function BlockRenderer({ block, selection, className = defaultClasses[block.type] }) {
    const { id, type, content, properties = {} } = block;
    const style = getElementStyle(block);
    const selected = selection?.id === id;
    const imagePlaceholder = type === "image" && !properties.src;
    const selectionButton = type === "button" || imagePlaceholder;
    const selectBlock = () => selection.onSelect(id);
    const selectionProps = selection ? {
        "data-editor-element": selected ? "selected" : "",
        onClick: selectBlock,
        ...(selectionButton ? {
            "aria-pressed": selected,
            "aria-label": imagePlaceholder ? "Set an image source" : content || "Unlabelled button",
        } : {
            tabIndex: 0,
            "aria-current": selected || undefined,
            onKeyDown: event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    selectBlock();
                }
            },
        }),
    } : undefined;

    switch (type) {
        case "heading":
            return <h1 className={className} style={style} {...selectionProps}>{content}</h1>;
        case "paragraph":
            return <p className={className} style={style} {...selectionProps}>{content}</p>;
        case "image":
            if (imagePlaceholder && selection) {
                return (
                    <button
                        type="button"
                        className="block min-h-24 w-full rounded-lg border border-dashed border-text/30 px-4 text-sm text-secondary"
                        style={style}
                        {...selectionProps}
                    >
                        Set an image source
                    </button>
                );
            }
            return (
                <img
                    className={className}
                    style={style}
                    src={properties.src || undefined}
                    alt={content}
                    width={properties.width}
                    height={properties.height}
                    {...selectionProps}
                />
            );
        case "divider":
            return (
                <div className="py-2" aria-label="Divider" style={style} {...selectionProps}>
                    <hr className="border-text/30" style={{ borderTopWidth: Math.max(1, properties.thickness || 1) }} />
                </div>
            );
        case "spacer":
            return (
                <div
                    aria-label={selection ? "Spacer" : undefined}
                    className={selection ? "min-h-2 rounded-sm border border-dashed border-text/25" : undefined}
                    style={{ height: Math.max(1, properties.height || 32), ...style }}
                    {...selectionProps}
                />
            );
        case "button": {
            const label = <>{properties.icon === "github" && <FaGithub aria-hidden="true" />}{content}</>;
            if (selection) {
                return (
                    <button type="button" className={className} style={style} title={properties.href || undefined} {...selectionProps}>
                        {label}
                    </button>
                );
            }
            const href = properties.href ?? "";
            return href.startsWith("/") && !href.startsWith("//")
                ? <Link to={href} className={className} style={style}>{label}</Link>
                : <a href={href} className={className} style={style}>{label}</a>;
        }
        default:
            return null;
    }
}
