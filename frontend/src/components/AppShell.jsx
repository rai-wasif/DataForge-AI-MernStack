import { BarChart3, DatabaseZap, LogOut, MessageSquareText, PackageOpen, PanelsTopLeft, UploadCloud } from "lucide-react";
import { NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const projectNav = [
  { to: "upload", label: "Upload", icon: UploadCloud },
  { to: "eda", label: "EDA", icon: BarChart3 },
  { to: "train", label: "Train", icon: DatabaseZap },
  { to: "results", label: "Results", icon: PanelsTopLeft },
  { to: "export", label: "Export", icon: PackageOpen },
  { to: "chat", label: "Analyst", icon: MessageSquareText }
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { projectId } = useParams();

  async function handleLogout() {
    await logout();
    navigate("/auth");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink to="/dashboard" className="brand" title="Dashboard">
          <span className="brand__mark">DF</span>
          <span>
            <strong>DataForge AI</strong>
            <small>No-code AutoML</small>
          </span>
        </NavLink>

        <div className="workspace-badge">
          <span>Operations console</span>
          <strong>ML workbench</strong>
        </div>

        <span className="sidebar-label">Navigation</span>
        <nav className="nav-stack" aria-label="Workspace navigation">
          <NavLink to="/dashboard" className="nav-item">
            <PanelsTopLeft size={18} />
            Dashboard
          </NavLink>
          {projectId
            ? projectNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={`/projects/${projectId}/${item.to}`} className="nav-item">
                    <Icon size={18} />
                    {item.label}
                  </NavLink>
                );
              })
            : null}
        </nav>

        <div className="sidebar__footer">
          <div className="user-chip">
            <span>{user?.name?.slice(0, 1)?.toUpperCase() || "U"}</span>
            <div>
              <strong>{user?.name || "User"}</strong>
              <small>{user?.email}</small>
            </div>
          </div>
          <button className="icon-text subtle" onClick={handleLogout} type="button">
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
