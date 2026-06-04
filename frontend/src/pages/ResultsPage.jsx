import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCcw, Sparkles } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import StatCard from "../components/StatCard";
import api from "../services/api";

export default function ResultsPage() {
  const { projectId } = useParams();
  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadRuns() {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/ml/runs/project/${projectId}`);
      setRuns(response.data.runs);
      if (!selectedRunId && response.data.runs[0]) setSelectedRunId(response.data.runs[0]._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRuns();
  }, [projectId]);

  const run = useMemo(() => runs.find((item) => item._id === selectedRunId) || runs[0], [runs, selectedRunId]);
  const importanceData = run?.featureImportance?.slice(0, 10).map((item) => ({ feature: item.feature, importance: item.importance })) || [];

  if (loading) return <Loader label="Loading model results" />;

  if (!runs.length) {
    return (
      <EmptyState
        title="No model runs yet"
        description="Train a dataset to generate model comparison, diagnostics, and explainability summaries."
        action={<Link className="primary-action compact" to={`/projects/${projectId}/train`}>Start training</Link>}
      />
    );
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="eyebrow">Model evaluation</span>
          <h1>Results dashboard</h1>
          <p>Compare trained models, inspect the best run, and review bias/variance diagnostics before export.</p>
        </div>
        <div className="button-row">
          <button className="icon-text subtle" type="button" onClick={loadRuns}>
            <RefreshCcw size={17} />
            Refresh
          </button>
          {run ? (
            <Link className="primary-action compact" to={`/projects/${projectId}/export`}>
              <Download size={18} />
              Export
            </Link>
          ) : null}
        </div>
      </header>

      <section className="toolbar-panel">
        <label>
          Run
          <select value={run?._id || ""} onChange={(event) => setSelectedRunId(event.target.value)}>
            {runs.map((item) => (
              <option key={item._id} value={item._id}>
                {item.bestModel?.name || item.mlRunId} | {new Date(item.createdAt).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      {run ? (
        <>
          <section className="metric-grid">
            <StatCard label="Best model" value={run.bestModel?.name || "N/A"} helper={run.taskType} tone="blue" />
            <StatCard label="Primary score" value={run.bestModel?.primaryScore ?? "N/A"} helper="F1 or RMSE" tone="green" />
            <StatCard label="Verdict" value={run.bestModel?.diagnosis?.verdict || "N/A"} helper="Bias/variance rule" tone="amber" />
          </section>

          <section className="dashboard-grid">
            <div className="tool-panel wide">
              <div>
                <span className="eyebrow">Model comparison</span>
                <h2>Candidate metrics</h2>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th>Primary</th>
                      <th>CV</th>
                      <th>Train</th>
                      <th>Validation</th>
                      <th>Diagnosis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {run.modelResults?.map((item) => (
                      <tr key={item.name}>
                        <td>{item.name}</td>
                        <td>{item.primaryScore}</td>
                        <td>{item.cross_validation_score}</td>
                        <td>{item.train_score}</td>
                        <td>{item.validation_score}</td>
                        <td>{item.diagnosis?.verdict}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="chart-panel">
              <div>
                <span className="eyebrow">Explainability</span>
                <h2>Top feature impact</h2>
              </div>
              {importanceData.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={importanceData} layout="vertical" margin={{ left: 20, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" />
                    <YAxis dataKey="feature" type="category" width={120} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="importance" radius={[0, 4, 4, 0]}>
                      {importanceData.map((entry, index) => (
                        <Cell key={entry.feature} fill={index < 3 ? "#0f766e" : "#2563eb"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="muted">Feature importance was not available for this model.</p>
              )}
            </div>
          </section>

          <section className="tool-panel wide">
            <div>
              <span className="eyebrow">Diagnostics</span>
              <h2>Bias and variance suggestions</h2>
            </div>
            <div className="finding-list">
              {run.diagnosis?.map((item) => (
                <p key={item.model}>
                  <strong>{item.model}: {item.verdict}</strong>
                  <span>{item.suggestion}</span>
                </p>
              ))}
            </div>
          </section>

          {run.confusionMatrix ? (
            <section className="tool-panel wide">
              <div>
                <span className="eyebrow">Classification</span>
                <h2>Confusion matrix</h2>
              </div>
              <div className="matrix">
                {run.confusionMatrix.labels?.map((label, rowIndex) => (
                  <div className="matrix-row" key={label}>
                    {run.confusionMatrix.matrix[rowIndex]?.map((value, colIndex) => (
                      <span key={`${rowIndex}-${colIndex}`} title={`${label} / ${run.confusionMatrix.labels[colIndex]}`}>
                        {value}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="tool-panel wide">
            <div>
              <span className="eyebrow">AI-ready context</span>
              <h2>SHAP summary status</h2>
            </div>
            <p className="muted">{run.shapSummary?.message || "Explainability summary is available from feature importance."}</p>
            <Link className="icon-text" to={`/projects/${projectId}/chat`}>
              <Sparkles size={17} />
              Ask AI analyst
            </Link>
          </section>
        </>
      ) : null}
    </div>
  );
}
