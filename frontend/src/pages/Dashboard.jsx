import { useEffect, useState } from "react";
import { ArrowRight, Database, Plus, RefreshCcw, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import StatCard from "../components/StatCard";
import api from "../services/api";

export default function Dashboard() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", description: "" });
  const [creating, setCreating] = useState(false);

  async function loadProjects() {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/projects");
      setProjects(response.data.projects);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  async function createProject(event) {
    event.preventDefault();
    setCreating(true);
    setError("");
    try {
      const response = await api.post("/projects", form);
      setForm({ name: "", description: "" });
      navigate(`/projects/${response.data.project._id}/upload`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function deleteProject(id) {
    if (!window.confirm("Delete this project and its metadata?")) return;
    await api.delete(`/projects/${id}`);
    setProjects((current) => current.filter((project) => project._id !== id));
  }

  const trained = projects.filter((project) => project.lastRun).length;

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="eyebrow">Workspace</span>
          <h1>Project dashboard</h1>
          <p>Create a machine-learning workspace, upload data, and move through EDA, training, results, and export.</p>
        </div>
        <button className="icon-text subtle" onClick={loadProjects} type="button">
          <RefreshCcw size={17} />
          Refresh
        </button>
      </header>

      <section className="metric-grid">
        <StatCard label="Projects" value={projects.length} helper="Total workspaces" icon={Database} tone="blue" />
        <StatCard label="Trained" value={trained} helper="Projects with completed runs" tone="green" />
        <StatCard label="Ready" value={projects.filter((project) => project.status === "dataset-ready").length} helper="Awaiting training" tone="amber" />
      </section>

      <section className="split-layout">
        <form className="tool-panel" onSubmit={createProject}>
          <div>
            <span className="eyebrow">New project</span>
            <h2>Create ML workspace</h2>
          </div>
          <label>
            Project name
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Customer churn analysis"
              required
            />
          </label>
          <label>
            Description
            <textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Upload customer data, predict churn, and export the best model."
              rows={4}
            />
          </label>
          <button className="primary-action" disabled={creating} type="submit">
            <Plus size={18} />
            {creating ? "Creating" : "Create project"}
          </button>
          {error ? <p className="form-error">{error}</p> : null}
        </form>

        <section className="project-list">
          {loading ? <Loader label="Loading projects" /> : null}
          {!loading && !projects.length ? (
            <EmptyState
              title="No projects yet"
              description="Create a workspace to begin the upload and AutoML flow."
              action={null}
            />
          ) : null}
          {projects.map((project) => (
            <article className="project-row" key={project._id}>
              <div>
                <span className={`status-pill status-${project.status}`}>{project.status}</span>
                <h3>{project.name}</h3>
                <p>{project.description || "No description provided."}</p>
                <small>
                  Dataset: {project.lastDataset?.originalName || "not uploaded"} | Best model: {project.lastRun?.bestModel?.name || "not trained"}
                </small>
              </div>
              <div className="row-actions">
                <Link className="icon-button" title="Open project" to={`/projects/${project._id}/upload`}>
                  <ArrowRight size={18} />
                </Link>
                <button className="icon-button danger" title="Delete project" type="button" onClick={() => deleteProject(project._id)}>
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))}
        </section>
      </section>
    </div>
  );
}
