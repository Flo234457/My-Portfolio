import { Link } from "react-router-dom";
const navLinks = [
    { id: 1, label: "Home", href: "/" },
    { id: 2, label: "Projects", href: "/projects" },
    { id: 3, label: "Experience", href: "/experience" }
];

export const Navbar = () => {
    return (
        <header className="flex items-center justify-between py-6">

            <a href="/" className="text-xl font-bold">
                FLOURISH.
            </a>

            <nav className="flex gap-2">
                {navLinks.map(link => (
                    <a
                        key={link.id}
                        href={link.href}
                        className="bg-primary px-5 py-3 rounded-t-xl"
                    >
                        {link.label}
                    </a>
                ))}
            </nav>

        </header>
    );
};