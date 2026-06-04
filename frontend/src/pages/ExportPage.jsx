import { useEffect, useMemo, useState } from "react";
import { Download, PlayCircle, RefreshCcw } from "lucide-react";
import { useParams } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import api from "../services/api";

function sampleValue(column) {
  const name = column.toLowerCase();
  if (name.includes("tenure")) return 12;
  if (name.includes("total")) return 958.8;
  if (name.includes("monthly") || name.includes("charge")) return 79.9;
  if (name.includes("ticket") || name.includes("count")) return 3;
  if (name.includes("contract")) return "Month-to-month";
  if (name.includes("payment")) return "Electronic check";
  if (name.includes("internet") || name.startsWith("has_")) return "Yes";
  if (name.includes("customer") || name.endsWith("_id")) return "C999";
  return "sample";
}

function makeSamplePayload(run) {
  return Object.fromEntries((run?.selectedColumns || []).map((column) => [column, sampleValue(column)]));
}

export default function ExportPage() {
  const { projectId } = useParams();
  const [runs, setRuns] = useState([]);
  const [runId, setRunId] = useState("");
  const [exportInfo, setExportInfo] = useState(null);
  const [sample, setSample] = useState("{}");
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const run = useMemo(() => runs.find((item) => item._id === runId) || runs[0], [runs, runId]);

  async function loadRuns() {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/ml/runs/project/${projectId}`);
      const completed = response.data.runs.filter((item) => item.status === "completed");
      setRuns(completed);
      if (!runId && completed[0]) {
        setRunId(completed[0]._id);
        setSample(JSON.stringify(makeSamplePayload(completed[0]), null, 2));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRuns();
  }, [projectId]);

  useEffect(() => {
    if (run) {
      setSample(JSON.stringify(makeSamplePayload(run), null, 2));
      setPrediction(null);
      setExportInfo(null);
      setError("");
    }
  }, [run?._id]);

  async function createExport() {
    if (!run) return;
    setError("");
    try {
      const response = await api.post(`/export/${run._id}`);
      setExportInfo(response.data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function downloadExport() {
    if (!exportInfo?.export?._id) return;
    setError("");
    try {
      const response = await api.get(`/export/download/${exportInfo.export._id}`, {
        responseType: "blob"
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/zip" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = exportInfo.export.filename || "dataforge-export.zip";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  async function testPrediction() {
    setError("");
    setPrediction(null);
    try {
      const payload = JSON.parse(sample);
      const response = await api.post("/ml/predict", { run_id: run._id, payload });
      setPrediction(response.data);
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <Loader label="Loading export center" />;

  if (!runs.length) {
    return <EmptyState title="No completed run to export" description="Complete model training before generating a deployment package." />;
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="eyebrow">Deployment package</span>
          <h1>Export and test API</h1>
          <p>Package the best model with a FastAPI server, Dockerfile, request schema, and README.</p>
        </div>
        <button className="icon-text subtle" onClick={loadRuns} type="button">
          <RefreshCcw size={17} />
          Refresh
        </button>
      </header>

      <section className="toolbar-panel">
        <label>
          Completed run
          <select value={run?._id || ""} onChange={(event) => setRunId(event.target.value)}>
            {runs.map((item) => (
              <option value={item._id} key={item._id}>
                {item.bestModel?.name} | {new Date(item.createdAt).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
        <button className="primary-action compact" type="button" onClick={createExport}>
          <Download size={18} />
          Generate ZIP
        </button>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="split-layout">
        <div className="tool-panel">
          <div>
            <span className="eyebrow">API test</span>
            <h2>Single-row prediction</h2>
          </div>
          <textarea className="code-area" value={sample} onChange={(event) => setSample(event.target.value)} rows={12} />
          <button className="icon-text" type="button" onClick={testPrediction}>
            <PlayCircle size={17} />
            Predict
          </button>
          {prediction ? <pre className="result-box">{JSON.stringify(prediction, null, 2)}</pre> : null}
        </div>

        <div className="tool-panel wide">
          <div>
            <span className="eyebrow">Export contents</span>
            <h2>Deployable FastAPI package</h2>
          </div>
          <div className="file-list">
            {["model_pipeline.joblib", "main.py", "schema.json", "sample_input.json", "requirements.txt", "Dockerfile", "README.md"].map((file) => (
              <span key={file}>{file}</span>
            ))}
          </div>
          {exportInfo ? (
            <button className="primary-action compact" type="button" onClick={downloadExport}>
              <Download size={18} />
              Download ZIP
            </button>
          ) : (
            <p className="muted">Generate the package to enable the download link.</p>
          )}
        </div>
      </section>
    </div>
  );
}
