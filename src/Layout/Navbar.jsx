import { Link, NavLink } from "react-router-dom";
import { GiCherry } from "react-icons/gi";
import { profileName } from "../data/profile";

const navLinks = [
    { id: 1, label: "Home", href: "/" },
    { id: 2, label: "Projects", href: "/projects" },
    { id: 3, label: "Experience", href: "/experience" }
];

export const Navbar = () => {
    return (
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5 sm:py-7">
            <Link to="/" className="flex min-h-11 items-center gap-2 font-bold">
                <span className="grid size-9 place-items-center rounded-full bg-primary">
                    <GiCherry aria-hidden="true" />
                </span>
                {profileName}
            </Link>

            <nav aria-label="Main navigation" className="flex flex-wrap gap-1">
                {navLinks.map(link => (
                    <NavLink
                        key={link.id}
                        to={link.href}
                        end={link.href === "/"}
                        className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold hover:bg-primary/60 aria-[current=page]:bg-primary sm:px-5"
                    >
                        {link.label}
                    </NavLink>
                ))}
            </nav>

        </header>
    );
};
