/*List of links*/
 const navLinks = [
    {href: "#about", label: "About" },
    {href: "#acheivemnts", label: "Acheivemnts" },
    {href: "#experience", label: "Experience" },
    {href: "#aindex", label: "Index" },
    {href: "#experience", label: "Experience" },
    {href: "#ise", label: "ISE" }


 ];

export const Navbar = () => {
    return <header className = "fixed top-0 left-0 right-0 bg-transparent py-5 text-text ">
            <nav className = "container mx-auto px-6 flex items-center justify-between">
            <a href = "#" className = " top-0 left-0 text-xl font-bold tracking-tight text-text"> 
              Technical Portfolio 
            </a>

              <div className = "flex items-center gap-1">
                 <div>
                    {navLinks.map((link,index) =>(
                        <a href = {link.href} key = {index}
                        className="rounded-t-3xl bg-#96ba74-400 px-8 py-3"
                        >{link.label}</a>
                    ))  
                    }

                 </div>
              </div>
              
            
            
        </nav>
    </header>;

}