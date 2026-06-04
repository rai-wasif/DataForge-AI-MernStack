import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Play, RefreshCcw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import Loader from "../components/Loader";
import StatCard from "../components/StatCard";
import api from "../services/api";

const classificationModels = ["Logistic Regression", "Random Forest", "XGBoost", "SVM", "KNN"];
const regressionModels = ["Ridge Regression", "Random Forest Regressor", "XGBoost Regressor", "SVR"];

export default function TrainPage() {
  const { projectId } = useParams();
  const [datasets, setDatasets] = useState([]);
  const [datasetId, setDatasetId] = useState("");
  const [target, setTarget] = useState("");
  const [problemType, setProblemType] = useState("classification");
  const [selectedColumns, setSelectedColumns] = useState([]);
  const [selectedModels, setSelectedModels] = useState(["Logistic Regression", "Random Forest", "XGBoost"]);
  const [job, setJob] = useState(null);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const dataset = useMemo(() => datasets.find((item) => item._id === datasetId) || datasets[0], [datasetId, datasets]);
  const modelOptions = problemType === "classification" ? classificationModels : regressionModels;

  useEffect(() => {
    api
      .get(`/datasets/project/${projectId}`)
      .then((response) => {
        const items = response.data.datasets;
        setDatasets(items);
        const latest = items[0];
        if (latest) {
          setDatasetId(latest._id);
          const guessedTarget = latest.targetColumn || latest.schema?.[latest.schema.length - 1]?.name;
          setTarget(guessedTarget || "");
          setSelectedColumns(latest.schema?.map((column) => column.name).filter((name) => name !== guessedTarget) || []);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [projectId]);

  useEffect(() => {
    if (!job?.job_id || status?.status === "completed" || status?.status === "failed") return undefined;
    const timer = setInterval(async () => {
      try {
        const response = await api.get(`/ml/status/${job.job_id}`);
        setStatus(response.data);
      } catch (err) {
        setError(err.message);
      }
    }, 1300);
    return () => clearInterval(timer);
  }, [job?.job_id, status?.status]);

  function toggleColumn(column) {
    setSelectedColumns((current) => (current.includes(column) ? current.filter((item) => item !== column) : [...current, column]));
  }

  function toggleModel(model) {
    setSelectedModels((current) => (current.includes(model) ? current.filter((item) => item !== model) : [...current, model]));
  }

  function changeTarget(nextTarget) {
    setTarget(nextTarget);
    setSelectedColumns((current) => current.filter((column) => column !== nextTarget));
  }

  async function startTraining() {
    setError("");
    setStatus(null);
    try {
      const response = await api.post("/ml/train", {
        project_id: projectId,
        dataset_id: dataset._id,
        target_column: target,
        problem_type: problemType,
        models: selectedModels,
        selected_columns: selectedColumns
      });
      setJob(response.data);
      setStatus(response.data);
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <Loader label="Loading training setup" />;

  if (!dataset) {
    return (
      <section className="empty-state">
        <h2>No dataset available</h2>
        <p>Upload a CSV before configuring a training run.</p>
        <Link className="primary-action compact" to={`/projects/${projectId}/upload`}>Upload dataset</Link>
      </section>
    );
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="eyebrow">{dataset.originalName}</span>
          <h1>Training configuration</h1>
          <p>Select a target, choose features, and train multiple models with preprocessing and cross-validation.</p>
        </div>
        <Link className="icon-text subtle" to={`/projects/${projectId}/results`}>
          <RefreshCcw size={17} />
          View runs
        </Link>
      </header>

      <section className="split-layout">
        <section className="tool-panel">
          <div>
            <span className="eyebrow">Target and task</span>
            <h2>Model setup</h2>
          </div>
          <label>
            Dataset
            <select value={datasetId} onChange={(event) => setDatasetId(event.target.value)}>
              {datasets.map((item) => (
                <option key={item._id} value={item._id}>{item.originalName}</option>
              ))}
            </select>
          </label>
          <label>
            Target column
            <select value={target} onChange={(event) => changeTarget(event.target.value)}>
              {dataset.schema?.map((column) => (
                <option key={column.name} value={column.name}>{column.name}</option>
              ))}
            </select>
          </label>
          <label>
            Problem type
            <select
              value={problemType}
              onChange={(event) => {
                const next = event.target.value;
                setProblemType(next);
                setSelectedModels(next === "classification" ? ["Logistic Regression", "Random Forest", "XGBoost"] : ["Ridge Regression", "Random Forest Regressor", "XGBoost Regressor"]);
              }}
            >
              <option value="classification">Classification</option>
              <option value="regression">Regression</option>
            </select>
          </label>

          <div className="checkbox-grid">
            <span className="field-label">Models</span>
            {modelOptions.map((model) => (
              <label className="check-row" key={model}>
                <input type="checkbox" checked={selectedModels.includes(model)} onChange={() => toggleModel(model)} />
                <span>{model}</span>
              </label>
            ))}
          </div>

          <button className="primary-action" type="button" onClick={startTraining} disabled={!target || !selectedModels.length || status?.status === "running"}>
            <Play size={18} />
            Start training
          </button>
          {error ? <p className="form-error">{error}</p> : null}
        </section>

        <section className="tool-panel wide">
          <div>
            <span className="eyebrow">Feature selection</span>
            <h2>Included columns</h2>
          </div>
          <div className="column-grid">
            {dataset.schema?.filter((column) => column.name !== target).map((column) => (
              <label className="column-chip" key={column.name}>
                <input type="checkbox" checked={selectedColumns.includes(column.name)} onChange={() => toggleColumn(column.name)} />
                <span>{column.name}</span>
                <small>{column.role}</small>
              </label>
            ))}
          </div>
        </section>
      </section>

      {status ? (
        <section className="tool-panel wide">
          <div className="run-header">
            <div>
              <span className="eyebrow">Training job</span>
              <h2>{status.run_id || job?.run_id}</h2>
            </div>
            <span className={`status-pill status-${status.status}`}>{status.status}</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${status.progress || 0}%` }} />
          </div>
          <div className="metric-grid">
            <StatCard label="Progress" value={`${status.progress || 0}%`} helper="Background ML job" tone="blue" />
            <StatCard label="Models" value={selectedModels.length} helper="Requested candidates" tone="green" />
            <StatCard label="Features" value={selectedColumns.length} helper="Included columns" tone="amber" />
          </div>
          <div className="log-panel">
            {(status.logs || []).map((line, index) => (
              <p key={`${line}-${index}`}>{line}</p>
            ))}
          </div>
          {status.status === "completed" ? (
            <Link className="primary-action compact" to={`/projects/${projectId}/results`}>
              <CheckCircle2 size={18} />
              Open results
              <ArrowRight size={18} />
            </Link>
          ) : null}
          {status.status === "failed" ? <p className="form-error">{status.error || status.result?.error || "Training failed"}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
