import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const themeOptions = ["system", "light", "dark"];

function readTheme() {
  try {
    const storedTheme = window.localStorage.getItem("routely-theme");
    return themeOptions.includes(storedTheme) ? storedTheme : "system";
  } catch {
    return "system";
  }
}

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(readTheme);
  const menuButtonRef = useRef(null);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const resolvedTheme = theme === "system" ? (mediaQuery?.matches ? "dark" : "light") : theme;
      document.documentElement.dataset.theme = resolvedTheme;
      document.documentElement.style.colorScheme = resolvedTheme;
    };
    applyTheme();
    try {
      window.localStorage.setItem("routely-theme", theme);
    } catch {
      // Theme selection still works for the current page when storage is unavailable.
    }
    if (theme !== "system" || !mediaQuery) return undefined;
    mediaQuery.addEventListener?.("change", applyTheme);
    return () => mediaQuery.removeEventListener?.("change", applyTheme);
  }, [theme]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const exit = () => {
    closeMenu();
    logout();
    navigate("/");
  };

  return (
    <header className="topbar">
      <Link className="brand" to={isAuthenticated ? "/dashboard" : "/"} onClick={closeMenu}>
        <span className="brand-mark" aria-hidden="true">R</span>
        <span>Routely</span>
      </Link>
      <button
        ref={menuButtonRef}
        type="button"
        className="nav-toggle"
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
        aria-controls="primary-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span className="nav-toggle-icon" aria-hidden="true"><span /><span /><span /></span>
      </button>
      <nav
        id="primary-navigation"
        className={`nav-links${menuOpen ? " nav-links-open" : ""}`}
        aria-label="Primary navigation"
      >
        {!isAuthenticated ? (
          <>
            <NavLink to="/" onClick={closeMenu}>Home</NavLink>
            <NavLink to="/faq" onClick={closeMenu}>FAQ</NavLink>
            <NavLink to="/login" onClick={closeMenu}>Log in</NavLink>
            <Link className="nav-cta" to="/register" onClick={closeMenu}>
              Create account
            </Link>
          </>
        ) : user.role === "admin" ? (
          <>
            <NavLink to="/admin" onClick={closeMenu}>Control room</NavLink>
            <NavLink to="/admin/routes" onClick={closeMenu}>Routes</NavLink>
            <NavLink to="/admin/trips" onClick={closeMenu}>Trips</NavLink>
            <NavLink to="/admin/tickets" onClick={closeMenu}>Tickets</NavLink>
            <NavLink to="/admin/users" onClick={closeMenu}>Users</NavLink>
            <NavLink to="/profile" onClick={closeMenu}>Profile</NavLink>
            <NavLink to="/admin/validate-tickets" onClick={closeMenu}>Validate tickets</NavLink>
            <button type="button" className="text-button" onClick={exit}>
              Sign out
            </button>
          </>
        ) : user.role === "conductor" ? (
          <>
            <NavLink to="/admin/validate-tickets" onClick={closeMenu}>Validate tickets</NavLink>
            <NavLink to="/faq" onClick={closeMenu}>FAQ</NavLink>
            <button type="button" className="text-button" onClick={exit}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/dashboard" onClick={closeMenu}>Dashboard</NavLink>
            <NavLink to="/trips" onClick={closeMenu}>Find a trip</NavLink>
            <NavLink to="/tickets" onClick={closeMenu}>My tickets</NavLink>
            <NavLink to="/faq" onClick={closeMenu}>FAQ</NavLink>
            <NavLink to="/profile" onClick={closeMenu}>Profile</NavLink>
            <button type="button" className="text-button" onClick={exit}>
              Sign out
            </button>
          </>
        )}
        <label className="theme-control">
          <span>Theme</span>
          <select aria-label="Color theme" value={theme} onChange={(event) => setTheme(event.target.value)}>
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </nav>
    </header>
  );
}
