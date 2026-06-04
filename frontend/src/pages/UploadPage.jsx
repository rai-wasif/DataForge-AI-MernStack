import { useEffect, useMemo, useState } from "react";
import { ArrowRight, FileSpreadsheet, UploadCloud } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import Loader from "../components/Loader";
import StatCard from "../components/StatCard";
import api from "../services/api";

export default function UploadPage() {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [datasets, setDatasets] = useState([]);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const [projectResponse, datasetResponse] = await Promise.all([
      api.get(`/projects/${projectId}`),
      api.get(`/datasets/project/${projectId}`)
    ]);
    setProject(projectResponse.data.project);
    setDatasets(datasetResponse.data.datasets);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [projectId]);

  const latest = datasets[0];
  const qualityTone = useMemo(() => {
    if (!latest?.qualityScore) return "neutral";
    if (latest.qualityScore >= 80) return "green";
    if (latest.qualityScore >= 60) return "amber";
    return "red";
  }, [latest]);

  async function upload(event) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    const data = new FormData();
    data.append("dataset", file);
    try {
      await api.post(`/datasets/upload/${projectId}`, data, { headers: { "Content-Type": "multipart/form-data" } });
      setFile(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="eyebrow">{project?.name || "Project"}</span>
          <h1>Upload dataset</h1>
          <p>CSV files are validated by the ML service, then stored as metadata in MongoDB and raw files on disk.</p>
        </div>
        {latest ? (
          <Link className="primary-action compact" to={`/projects/${projectId}/eda`}>
            Continue to EDA
            <ArrowRight size={18} />
          </Link>
        ) : null}
      </header>

      <section className="split-layout">
        <form className="upload-zone" onSubmit={upload}>
          <UploadCloud size={34} />
          <h2>Select a CSV dataset</h2>
          <p>Use a clean tabular file with headers. The target column can be chosen later.</p>
          <input type="file" accept=".csv" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          {file ? <strong>{file.name}</strong> : null}
          <button className="primary-action" disabled={!file || busy} type="submit">
            <FileSpreadsheet size={18} />
            {busy ? "Uploading" : "Upload and validate"}
          </button>
          {error ? <p className="form-error">{error}</p> : null}
        </form>

        <section className="page-stack">
          {!latest && !error ? <Loader label="Waiting for a dataset" /> : null}
          {latest ? (
            <>
              <div className="metric-grid">
                <StatCard label="Rows" value={latest.rows ?? 0} helper="Detected records" tone="blue" />
                <StatCard label="Columns" value={latest.columns ?? 0} helper="Available features" tone="green" />
                <StatCard label="Quality" value={latest.qualityScore ?? "N/A"} helper="Dataset score" tone={qualityTone} />
              </div>
              <section className="tool-panel wide">
                <div>
                  <span className="eyebrow">Latest dataset</span>
                  <h2>{latest.originalName}</h2>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Column</th>
                        <th>Role</th>
                        <th>Missing</th>
                        <th>Unique</th>
                      </tr>
                    </thead>
                    <tbody>
                      {latest.schema?.map((column) => (
                        <tr key={column.name}>
                          <td>{column.name}</td>
                          <td>{column.role}</td>
                          <td>{column.missing}</td>
                          <td>{column.unique}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : null}
        </section>
      </section>
    </div>
  );
}
