import { Link, NavLink } from "react-router-dom";
import { GiCherry } from "react-icons/gi";
import { profileName } from "../data/profile";
import { initialSite } from "../data/pages";
import { getNavigationLinks } from "../data/siteNavigation";

const publicLinks = getNavigationLinks(initialSite.pages, initialSite.navigation);
const brandClass = "flex min-h-11 items-center gap-2 font-bold";
const linkClass = "inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold hover:bg-primary/60 aria-[current=page]:bg-primary @min-[40rem]/site-viewport:px-5";

export const Navbar = ({ links = publicLinks, selectedPageId, onSelectPage, homePageId }) => {
    const brand = <>
        <span className="grid size-9 place-items-center rounded-full bg-primary">
            <GiCherry aria-hidden="true" />
        </span>
        {profileName}
    </>;
    return (
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5 @min-[40rem]/site-viewport:py-7">
            {onSelectPage
                ? <button type="button" className={brandClass} onClick={() => onSelectPage(homePageId)}>{brand}</button>
                : <Link to="/" className={brandClass}>{brand}</Link>}

            <nav aria-label={onSelectPage ? "Draft navigation preview" : "Main navigation"} className="flex flex-wrap gap-1">
                {links.map(link => {
                    if (onSelectPage) {
                        return link.pageId == null
                            ? <span key={link.id} className={linkClass} title={link.href}>{link.label}</span>
                            : <button
                                key={link.id}
                                type="button"
                                className={linkClass}
                                aria-current={link.pageId === selectedPageId ? "page" : undefined}
                                onClick={() => onSelectPage(link.pageId)}
                            >
                                {link.label}
                            </button>;
                    }
                    return link.pageId == null
                        ? <a key={link.id} className={linkClass} href={link.href}>{link.label}</a>
                        : <NavLink key={link.id} className={linkClass} to={link.href} end={link.href === "/"}>{link.label}</NavLink>;
                })}
            </nav>

        </header>
    );
};
