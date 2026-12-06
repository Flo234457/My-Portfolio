import { useState } from "react";
import {
    createCategory, createSkill, duplicateSkill, moveSkillEntry, skillLayouts,
    skillsColors, skillsNumbers, skillsToggles, updateSkillCategory,
} from "../data/skills.js";
import { externalHref } from "../data/siteNavigation.js";
import { skillIcons } from "../components/skillIcons.js";
import { DragHandle, DropZone, EditorDragDrop } from "./EditorDragDrop";
import { PropertySection } from "./PropertySection";
import { StyleField } from "./ElementStyleControls";

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const actionClass = "rounded border border-text/25 px-2 py-1 text-xs hover:bg-primary/60";

function TextField({ label, value, onChange, multiline = false, ...props }) {
    const Input = multiline ? "textarea" : "input";
    return (
        <label className="block space-y-1">
            <span className="text-xs font-medium">{label}</span>
            <Input className={fieldClass} value={value} onChange={event => onChange(event.target.value)} {...props} />
        </label>
    );
}

function Toggle({ label, checked, onChange }) {
    return (
        <label className="flex items-start gap-2 text-xs">
            <input className="mt-0.5" type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
            {label}
        </label>
    );
}

function IconPicker({ value, onChange }) {
    const [query, setQuery] = useState("");
    const icons = Object.entries(skillIcons).filter(([id, [label]]) =>
        id === value || label.toLowerCase().includes(query.trim().toLowerCase()));
    const Icon = Object.hasOwn(skillIcons, value) ? skillIcons[value][1] : null;

    return (
        <fieldset className="space-y-1">
            <legend className="text-xs font-medium">Icon</legend>
            <TextField type="search" label="Search icons" value={query} onChange={setQuery} />
            <label className="flex items-center gap-2">
                {Icon && <Icon aria-hidden="true" className="shrink-0" />}
                <span className="sr-only">Choose icon</span>
                <select className={fieldClass} value={Icon ? value : ""} onChange={event => onChange(event.target.value)}>
                    <option value="">No icon</option>
                    {icons.map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
                </select>
            </label>
            {icons.length === 0 && <p className="text-xs text-secondary">No matching icons.</p>}
        </fieldset>
    );
}

function EntryFields({ entry, onEdit, kind }) {
    return (
        <>
            <TextField label={kind === "category" ? "Category name" : "Skill name"} value={entry.name}
                onChange={name => onEdit("name", name)} />
            <IconPicker value={entry.icon} onChange={icon => onEdit("icon", icon)} />
            <TextField label="Description" multiline rows={2} value={entry.description}
                onChange={description => onEdit("description", description)} />
            <Toggle label={`Hide ${kind}`} checked={entry.hidden} onChange={hidden => onEdit("hidden", hidden)} />
        </>
    );
}

function SkillFields({ skill, category, categories, pages, onEdit, onRemove, onDuplicate, onMove }) {
    const invalidLink = Boolean(skill.href.trim()) && !externalHref(skill.href);
    return (
        <div className="space-y-2 pt-2">
            <EntryFields entry={skill} onEdit={onEdit} kind="skill" />
            <TextField label="External link" type="url" value={skill.href} aria-invalid={invalidLink}
                onChange={href => onEdit("href", href)} />
            {invalidLink && <p className="text-xs text-secondary">Use a full HTTP or HTTPS URL.</p>}
            <details className="space-y-2">
                <summary className="cursor-pointer text-xs font-medium">Associated projects</summary>
                {pages.map(page => (
                    <Toggle key={page.id} label={page.title} checked={skill.projectIds.includes(page.id)}
                        onChange={checked => onEdit("projectIds", checked
                            ? [...skill.projectIds, page.id] : skill.projectIds.filter(id => id !== page.id))}
                    />
                ))}
            </details>
            {categories.length > 1 && <label className="block space-y-1 text-xs">
                Move to category
                <select className={fieldClass} value={category.id} onChange={event => onMove(event.target.value)}>
                    {categories.map(item => <option key={item.id} value={item.id}>{item.name || "Unnamed category"}</option>)}
                </select>
            </label>}
            <div className="flex flex-wrap gap-1">
                <button type="button" className={actionClass} onClick={onDuplicate}>Duplicate skill</button>
                <button type="button" className={actionClass} onClick={onRemove}>Delete skill</button>
            </div>
        </div>
    );
}

function SkillsAppearance({ settings, onEdit }) {
    const { appearance, layout } = settings;
    return (
        <PropertySection title="Skills appearance">
            {Object.entries(skillsColors).map(([key, [label, initial]]) => (
                <StyleField key={key} field={{ label, type: "color", initial }} value={appearance[key]}
                    onChange={value => onEdit(key, value)} />
            ))}
            {Object.entries(skillsNumbers).map(([key, [label, initial, min, max]]) => (
                <StyleField key={key} field={{ label, initial: key === "radius" && layout === "inventory" ? 0 : initial, min, max }}
                    value={appearance[key]} onChange={value => onEdit(key, value === "" || value === undefined
                        ? undefined : Math.max(min, Math.min(max, Math.round(Number(value)) || min)))} />
            ))}
            {Object.entries(skillsToggles).filter(([key]) => key !== "grouped" || layout === "grid").map(([key, label]) => (
                <Toggle key={key} label={label} checked={appearance[key] !== false} onChange={value => onEdit(key, value)} />
            ))}
        </PropertySection>
    );
}

function canDropEntry(source, destination) {
    return source.kind === destination.kind && source.id !== destination.beforeId;
}

export function SkillsControls({ block, pages, onChange }) {
    const settings = block.properties.skills;
    const { categories } = settings;
    const save = (patch, field = null) => onChange({ properties: { skills: { ...settings, ...patch } } }, field);
    const saveCategories = (categories, field) => save({ categories }, field);
    const updateCategory = (id, update, field) => saveCategories(updateSkillCategory(categories, id, update), field);
    const updateSkills = (id, update, field) => updateCategory(id, category => ({
        ...category, skills: update(category.skills),
    }), field);

    function moveEntry(source, destination) {
        const updated = moveSkillEntry(categories, source, destination);
        if (updated !== categories) saveCategories(updated);
    }

    function updateAppearance(key, value) {
        const appearance = { ...settings.appearance };
        if (value === undefined) delete appearance[key];
        else appearance[key] = value;
        save({ appearance }, ["skills", "appearance", key]);
    }

    return (
        <>
            <PropertySection title="Skills section" initiallyOpen>
                <TextField label="Section subtitle" value={settings.subtitle} multiline rows={2}
                    onChange={subtitle => save({ subtitle }, ["skills", "subtitle"])} />
                <label className="block space-y-1 text-xs font-medium">
                    Layout style
                    <select className={fieldClass} value={settings.layout} onChange={event => save({ layout: event.target.value })}>
                        {Object.entries(skillLayouts).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                </label>
            </PropertySection>
            <SkillsAppearance settings={settings} onEdit={updateAppearance} />
            <PropertySection title="Skill categories" initiallyOpen>
                <EditorDragDrop onDrop={moveEntry}>
                    {categories.map(category => {
                        const categoryName = category.name || "Unnamed category";
                        return (
                            <div key={category.id}>
                                <DropZone destination={{ kind: "category", beforeId: category.id }}
                                    label={`Before ${categoryName}`} canDrop={canDropEntry} />
                                <div className="flex min-w-0 items-start gap-1 rounded border border-text/20 p-1">
                                    <DragHandle source={{ kind: "category", id: category.id, label: categoryName }} />
                                    <details className="min-w-0 flex-1 text-sm">
                                        <summary className="min-h-8 cursor-pointer wrap-anywhere py-1 font-medium">{categoryName}</summary>
                                        <div className="space-y-2">
                                            <EntryFields entry={category} kind="category" onEdit={(key, value) =>
                                                updateCategory(category.id, item => ({ ...item, [key]: value }), ["skills", category.id, key])} />
                                            {category.skills.map(skill => {
                                                const source = { kind: "skill", id: skill.id, categoryId: category.id, label: skill.name || "Unnamed skill" };
                                                return (
                                                    <div key={skill.id}>
                                                        <DropZone destination={{ kind: "skill", categoryId: category.id, beforeId: skill.id }}
                                                            label={`Before ${source.label}`} canDrop={canDropEntry} />
                                                        <div className="flex min-w-0 items-start gap-1 border-t border-text/15 pt-1">
                                                            <DragHandle source={source} />
                                                            <details className="min-w-0 flex-1">
                                                                <summary className="min-h-8 cursor-pointer wrap-anywhere py-1">{source.label}</summary>
                                                                <SkillFields {...{ skill, category, categories, pages }}
                                                                    onEdit={(key, value) => updateSkills(category.id,
                                                                        skills => skills.map(item => item.id === skill.id ? { ...item, [key]: value } : item),
                                                                        ["skills", skill.id, key])}
                                                                    onDuplicate={() => updateSkills(category.id, skills => duplicateSkill(skills, skill.id))}
                                                                    onRemove={() => updateSkills(category.id, skills => skills.filter(item => item.id !== skill.id))}
                                                                    onMove={categoryId => moveEntry(source, { kind: "skill", categoryId, beforeId: null })}
                                                                />
                                                            </details>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            <div className="flex flex-wrap gap-1">
                                                <button type="button" className={actionClass}
                                                    onClick={() => updateSkills(category.id, skills => [...skills, createSkill()])}>Add skill</button>
                                                <button type="button" className={actionClass}
                                                    onClick={() => saveCategories(categories.filter(item => item.id !== category.id))}>Delete category</button>
                                            </div>
                                        </div>
                                    </details>
                                </div>
                                <DropZone destination={{ kind: "skill", categoryId: category.id, beforeId: null }}
                                    label={`At end of ${categoryName}`} canDrop={canDropEntry} />
                            </div>
                        );
                    })}
                    <DropZone destination={{ kind: "category", beforeId: null }} label="After last category" canDrop={canDropEntry} />
                </EditorDragDrop>
                <button type="button" className={actionClass}
                    onClick={() => saveCategories([...categories, createCategory()])}>Add category</button>
            </PropertySection>
        </>
    );
}
