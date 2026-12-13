import { useContext } from "react";
import { FaGithub } from "react-icons/fa";
import { Link } from "react-router-dom";
import { getElementStyle } from "../data/elementStyles";
import { getLayoutStyle, isLayout } from "../data/layouts";
import { isHiddenAt } from "../data/responsive";
import { getImageWidthMode } from "../data/imageWidth";
import { opensInNewTab } from "../data/siteNavigation";
import { useMediaBackground, useMediaSource } from "./useMediaSource";
import { BreakpointContext } from "./responsiveContext";
import { useBlockAnimation } from "./useBlockAnimation";
import { SkillsSection } from "./SkillsSection";
import { HighlightedProjects } from "./HighlightedProjects";

const defaultClasses = {
    heading: "text-4xl font-bold",
    paragraph: "text-lg",
    image: "block max-h-80 max-w-full rounded-xl object-contain",
    button: "inline-flex items-center gap-2 bg-primary px-6 py-3 rounded-lg",
};

function safeUrl(value, image = false) {
    if (!value?.trim()) return undefined;
    if (image && /^data:image\/(?:png|jpeg);base64,[a-z0-9+/=]+$/i.test(value)) return value;
    try {
        const { protocol } = new URL(value, "https://portfolio.invalid");
        if (protocol === "http:" || protocol === "https:" || (!image && ["mailto:", "tel:"].includes(protocol))) return value;
    } catch {
        return undefined;
    }
}

function formatParagraph(content) {
    const groups = [];
    for (const [index, line] of (content ?? "").split(/\r\n?|\n/).entries()) {
        const bullet = line.match(/^[ \t]*[-*•][ \t]+(\S.*)$/u);
        const isList = Boolean(bullet);
        const last = groups.at(-1);
        if (last?.isList === isList) {
            last.lines.push(bullet ? bullet[1] : line);
        } else {
            groups.push({ index, isList, lines: [bullet ? bullet[1] : line] });
        }
    }
    return groups;
}

export function BlockRenderer({ block, selection, parentId = null, className = defaultClasses[block.type] }) {
    const breakpoint = useContext(BreakpointContext);
    if (isHiddenAt(block, breakpoint)) return null;
    const element = <BlockElement block={block} parentId={parentId} selection={selection} className={className} breakpoint={breakpoint} />;
    return selection?.decorate ? selection.decorate(block, parentId, element) : element;
}

function BlockElement({ block, parentId, selection, className, breakpoint }) {
    const { id, type, content, properties = {} } = block;
    const responsiveStyle = getElementStyle(block, breakpoint);
    const { style: backgroundStyle, ...backgroundProps } = useMediaBackground(isLayout(block) ? properties.background : undefined);
    const replay = selection?.animationReplay;
    const { style: animationStyle, ...animationProps } = useBlockAnimation(
        properties.animation, replay?.id === id ? replay.token : undefined,
    );
    const style = { ...backgroundStyle, ...responsiveStyle, ...animationStyle };
    const effectProps = { ...backgroundProps, ...animationProps };
    const selected = selection?.id === id;
    const media = useMediaSource(type === "image" ? properties.mediaId : undefined);
    const imageSource = properties.mediaId ? media.url : type === "image" ? safeUrl(properties.src, true) : undefined;
    const imagePlaceholder = type === "image" && !imageSource;
    const placeholderLabel = properties.mediaId ? media.error || "Loading image…" : "Set an image source";
    const selectionButton = type === "button" || imagePlaceholder;
    const selectBlock = event => {
        event.stopPropagation();
        selection.onSelect(id);
    };
    const selectionProps = selection ? {
        "data-editor-element": selected ? "selected" : "",
        onClick: selectBlock,
        ...(selectionButton ? {
            "aria-pressed": selected,
            "aria-label": imagePlaceholder ? placeholderLabel : content || "Unlabelled button",
        } : {
            tabIndex: 0,
            "aria-current": selected || undefined,
            onKeyDown: event => {
                if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    selectBlock(event);
                }
            },
        }),
    } : undefined;

    if (isLayout(block)) {
        const Layout = type === "section" ? "section" : "div";
        const layoutStyle = getLayoutStyle(block);
        const children = (block.children ?? []).map(child => (
            <BlockRenderer key={child.id} block={child} selection={selection} parentId={id} />
        ));
        return (
            <Layout
                className={`min-w-0 ${type === "container" ? "mx-auto w-full max-w-5xl" : ""} ${type === "column" && !selection ? "layout-column" : ""} ${selection ? "min-h-12 rounded-md border border-dashed border-text/25 p-2" : ""}`}
                data-layout-direction={layoutStyle.flexDirection}
                style={{ ...layoutStyle, ...style }}
                {...effectProps}
                {...selectionProps}
            >
                {children}
            </Layout>
        );
    }

    switch (type) {
        case "highlighted-projects":
            return <HighlightedProjects projects={properties.projects ?? []} editing={Boolean(selection)} />;
        case "skills":
            return <SkillsSection title={content} settings={properties.skills} editing={Boolean(selection)}
                className={className} style={style} {...effectProps} {...selectionProps} />;
        case "heading":
            return <h1 className={className} style={style} {...effectProps} {...selectionProps}>{content}</h1>;
        case "paragraph": {
            const groups = formatParagraph(content);
            const hasList = groups.some(group => group.isList);
            const Element = hasList ? "div" : "p";
            return (
                <Element className={`${className} whitespace-pre-wrap`} style={style} {...effectProps} {...selectionProps}>
                    {hasList ? groups.map(({ index, isList, lines }) => isList ? (
                        <ul key={index} className="list-disc ps-6">
                            {lines.map((line, offset) => <li key={index + offset}>{line}</li>)}
                        </ul>
                    ) : (
                        <p key={index}>{lines.join("\n")}{lines.at(-1) === "" && <br />}</p>
                    )) : groups[0].lines.join("\n")}
                </Element>
            );
        }
        case "image": {
            const widthMode = getImageWidthMode(block, parentId);
            const imageStyle = widthMode === "default" ? style : {
                ...style,
                width: widthMode === "screen" ? "100cqi" : "100%",
                minWidth: 0,
                maxWidth: "none",
                maxHeight: "none",
                objectFit: "cover",
                ...(widthMode === "screen" && { marginInline: "calc((100% - 100cqi) / 2)" }),
            };
            if (imagePlaceholder && selection) {
                return (
                    <button
                        type="button"
                        className="block min-h-24 w-full rounded-lg border border-dashed border-text/30 px-4 text-sm text-secondary"
                        style={imageStyle}
                        {...effectProps}
                        {...selectionProps}
                    >
                        {placeholderLabel}
                    </button>
                );
            }
            return (
                <img
                    className={className}
                    style={imageStyle}
                    src={imageSource}
                    alt={content}
                    width={properties.width}
                    height={properties.height}
                    {...effectProps}
                    {...selectionProps}
                />
            );
        }
        case "divider":
            return (
                <div className="py-2" aria-label="Divider" style={style} {...effectProps} {...selectionProps}>
                    <hr className="border-text/30" style={{ borderTopWidth: Math.max(1, properties.thickness || 1) }} />
                </div>
            );
        case "spacer":
            return (
                <div
                    aria-label={selection ? "Spacer" : undefined}
                    className={selection ? "min-h-2 rounded-sm border border-dashed border-text/25" : undefined}
                    style={{ height: Math.max(1, properties.height || 32), ...style }}
                    {...effectProps}
                    {...selectionProps}
                />
            );
        case "button": {
            const label = <>{properties.icon === "github" && <FaGithub aria-hidden="true" />}{content}</>;
            if (selection) {
                return (
                    <button type="button" className={className} style={style} title={properties.href || undefined} {...effectProps} {...selectionProps}>
                        {label}
                    </button>
                );
            }
            const href = safeUrl(properties.href);
            if (href?.startsWith("/") && !href.startsWith("//")) {
                return <Link to={href} className={className} style={style} {...effectProps}>{label}</Link>;
            }
            const newTab = opensInNewTab(href);
            return <a href={href} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener" : undefined} className={className} style={style} {...effectProps}>{label}</a>;
        }
        default:
            return null;
    }
}
