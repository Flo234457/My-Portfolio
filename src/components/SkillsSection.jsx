import { useContext, useId } from "react";
import { Link } from "react-router-dom";
import { skillsColors, skillsNumbers, visibleSkillGroups } from "../data/skills.js";
import { externalHref, opensInNewTab, pageHref } from "../data/siteNavigation.js";
import { SitePagesContext } from "./sitePagesContext.js";
import { skillIcons } from "./skillIcons.js";

export function SkillIcon({ name }) {
    const Icon = Object.hasOwn(skillIcons, name) ? skillIcons[name][1] : null;
    return Icon && <Icon aria-hidden="true" className="shrink-0" size="var(--skills-iconSize, 1em)" />;
}

function SkillItem({ skill, appearance, pages, editing }) {
    const href = externalHref(skill.href);
    const external = href && !editing && opensInNewTab(href);
    const projects = skill.projectIds.map(id => pages.get(id)).filter(Boolean);
    const name = skill.name.trim() || "Unnamed skill";
    const heading = (
        <>
            {appearance.showIcons !== false && <SkillIcon name={skill.icon} />}
            <span className={appearance.showNames === false ? "sr-only" : "min-w-0 wrap-anywhere"}>{name}</span>
        </>
    );
    return (
        <li className="skills-item" title={appearance.showNames === false ? name : undefined}>
            {href && !editing ? (
                <a className="skills-item-label rounded-sm underline underline-offset-2" href={href}
                    target={external ? "_blank" : undefined} rel={external ? "noopener" : undefined}>{heading}</a>
            ) : <div className="skills-item-label">{heading}</div>}
            {skill.description && <p className="whitespace-pre-line wrap-anywhere text-[0.875em]">{skill.description}</p>}
            {projects.length > 0 && (
                <ul aria-label={`Projects using ${name}`} className="flex flex-wrap gap-2 text-[0.8125em]">
                    {projects.map(page => (
                        <li key={page.id} className="wrap-anywhere">
                            {editing ? page.title : <Link className="underline underline-offset-2" to={pageHref(page)}>{page.title}</Link>}
                        </li>
                    ))}
                </ul>
            )}
        </li>
    );
}

export function SkillsSection({ title, settings, editing, className = "", style, ...props }) {
    const headingId = useId();
    const sitePages = useContext(SitePagesContext);
    const pages = new Map(sitePages.map(page => [page.id, page]));
    const { layout, subtitle, appearance } = settings;
    const groups = visibleSkillGroups(settings);
    const heading = title.trim();
    const variables = {};
    for (const [key, [, initial]] of Object.entries(skillsNumbers)) {
        const value = appearance[key] ?? (key === "radius" && layout === "inventory" ? 0 : initial);
        variables[`--skills-${key}`] = key === "columns" ? value : `${value}px`;
    }
    for (const [key, [, , token]] of Object.entries(skillsColors)) {
        variables[`--skills-${key}`] = appearance[key] ?? `var(--color-${token})`;
    }

    return (
        <section
            className={`skills-section ${className}`}
            data-skills-layout={layout}
            data-skills-hover={appearance.hover !== false}
            aria-labelledby={heading ? headingId : undefined}
            aria-label={heading ? undefined : "Skills"}
            style={{ ...variables, ...style }}
            {...props}
        >
            {(heading || subtitle) && <header className="space-y-1">
                {heading && <h2 id={headingId} className="wrap-anywhere text-[1.5em] font-bold">{heading}</h2>}
                {subtitle && <p className="whitespace-pre-line wrap-anywhere">{subtitle}</p>}
            </header>}
            <div className="skills-groups">
                {groups.map(group => (
                    <div className="skills-category" key={group.id}>
                        {group.name && <h3 className="flex items-center gap-2 font-semibold">
                            <SkillIcon name={group.icon} /><span className="wrap-anywhere">{group.name}</span>
                        </h3>}
                        {group.description && <p className="whitespace-pre-line wrap-anywhere text-[0.875em]">{group.description}</p>}
                        {group.skills.length > 0 && (
                            <ul className="skills-items" aria-label={group.name ? `${group.name} skills` : "Technologies"}>
                                {group.skills.map(skill => <SkillItem key={skill.id} {...{ skill, appearance, pages, editing }} />)}
                            </ul>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}
