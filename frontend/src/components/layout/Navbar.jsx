import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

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
            <button type="button" className="text-button" onClick={exit}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/dashboard" onClick={closeMenu}>Dashboard</NavLink>
            <NavLink to="/trips" onClick={closeMenu}>Find a trip</NavLink>
            <NavLink to="/tickets" onClick={closeMenu}>My tickets</NavLink>
            <NavLink to="/profile" onClick={closeMenu}>Profile</NavLink>
            <button type="button" className="text-button" onClick={exit}>
              Sign out
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
