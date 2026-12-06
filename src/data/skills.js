export const skillLayouts = {
    cards: "Categorised Cards",
    grid: "Technology Grid",
    inventory: "Retro RPG Inventory",
};

export const skillsNumbers = {
    borderWidth: ["Border thickness", 1, 0, 12],
    radius: ["Border radius", 16, 0, 64],
    fontSize: ["Font size", 16, 12, 32],
    iconSize: ["Icon size", 28, 12, 80],
    columns: ["Maximum columns", 4, 1, 8],
    padding: ["Padding", 20, 0, 64],
    gap: ["Spacing", 12, 0, 48],
};

export const skillsColors = {
    background: ["Background colour", "#fbf5eb", "background"],
    card: ["Card background colour", "#fffaf3", "cream"],
    text: ["Text colour", "#173d4a", "text"],
    accent: ["Accent colour", "#f5d6e2", "primary"],
    border: ["Border colour", "#366071", "secondary"],
};

export const skillsToggles = {
    grouped: "Group technologies by category",
    hover: "Hover effects",
    showNames: "Show skill names",
    showIcons: "Show technology icons",
};

export const defaultSkills = {
    subtitle: "",
    layout: "cards",
    appearance: {},
    categories: [{
        ...createCategory("technologies"),
        name: "Technologies",
        skills: [
            { ...createSkill("javascript"), name: "JavaScript", icon: "javascript" },
            { ...createSkill("react"), name: "React", icon: "react" },
        ],
    }],
};

export function createCategory(id = crypto.randomUUID()) {
    return { id, name: "New category", icon: "", description: "", hidden: false, skills: [] };
}

export function createSkill(id = crypto.randomUUID()) {
    return { id, name: "New skill", icon: "", description: "", href: "", projectIds: [], hidden: false };
}

export function updateSkillCategory(categories, id, update) {
    return categories.map(category => category.id === id ? update(category) : category);
}

export function moveSkillEntry(categories, source, destination) {
    if (source.kind !== destination.kind || source.id === destination.beforeId) return categories;
    const reorder = (items, item) => {
        const remaining = items.filter(candidate => candidate.id !== item.id);
        const index = destination.beforeId === null
            ? remaining.length : remaining.findIndex(candidate => candidate.id === destination.beforeId);
        if (index < 0 || items[index] === item) return items;
        remaining.splice(index, 0, item);
        return remaining;
    };
    if (source.kind === "category") {
        const category = categories.find(item => item.id === source.id);
        return category ? reorder(categories, category) : categories;
    }
    const from = categories.find(category => category.id === source.categoryId);
    const to = categories.find(category => category.id === destination.categoryId);
    const skill = from?.skills.find(item => item.id === source.id);
    if (!skill || !to) return categories;
    const skills = reorder(to.skills, skill);
    if (skills === to.skills) return categories;
    return categories.map(category => {
        if (category === to) return { ...category, skills };
        if (category === from) return { ...category, skills: category.skills.filter(item => item !== skill) };
        return category;
    });
}

export function duplicateSkill(skills, id, newId = crypto.randomUUID()) {
    const index = skills.findIndex(skill => skill.id === id);
    if (index < 0) return skills;
    const updated = [...skills];
    updated.splice(index + 1, 0, { ...structuredClone(skills[index]), id: newId });
    return updated;
}

export function visibleSkillGroups({ layout, categories, appearance }) {
    const visible = categories.filter(category => !category.hidden).map(category => ({
        ...category, skills: category.skills.filter(skill => !skill.hidden),
    }));
    return layout === "grid" && appearance.grouped === false
        ? [{ id: "all", skills: visible.flatMap(category => category.skills) }]
        : visible;
}

export function validSkillsSettings(settings) {
    const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
    const hasFields = (value, fields) => record(value) && Object.keys(value).every(key => fields.includes(key));
    const strings = (value, keys) => keys.every(key => typeof value[key] === "string");
    const id = value => typeof value === "string" && Boolean(value.trim());
    const unique = values => new Set(values).size === values.length;
    if (!hasFields(settings, ["layout", "subtitle", "appearance", "categories"])
        || typeof settings.layout !== "string" || !Object.hasOwn(skillLayouts, settings.layout) || typeof settings.subtitle !== "string"
        || !Array.isArray(settings.categories)
        || !hasFields(settings.appearance, [...Object.keys(skillsNumbers), ...Object.keys(skillsColors), ...Object.keys(skillsToggles)])) return false;

    for (const [key, value] of Object.entries(settings.appearance)) {
        if (Object.hasOwn(skillsNumbers, key)) {
            const [, , min, max] = skillsNumbers[key];
            if (!Number.isInteger(value) || value < min || value > max) return false;
        } else if (Object.hasOwn(skillsColors, key)) {
            if (typeof value !== "string" || !/^#[\da-f]{6}$/i.test(value)) return false;
        } else if (typeof value !== "boolean") return false;
    }

    const ids = [];
    for (const category of settings.categories) {
        if (!hasFields(category, ["id", "name", "icon", "description", "hidden", "skills"])
            || !id(category.id) || !strings(category, ["name", "icon", "description"])
            || typeof category.hidden !== "boolean" || !Array.isArray(category.skills)) return false;
        ids.push(category.id);
        for (const skill of category.skills) {
            if (!hasFields(skill, ["id", "name", "icon", "description", "href", "hidden", "projectIds"])
                || !id(skill.id) || !strings(skill, ["name", "icon", "description", "href"])
                || typeof skill.hidden !== "boolean" || !Array.isArray(skill.projectIds)
                || !skill.projectIds.every(value => id(value) || Number.isSafeInteger(value))
                || !unique(skill.projectIds)) return false;
            ids.push(skill.id);
        }
    }
    return unique(ids);
}
