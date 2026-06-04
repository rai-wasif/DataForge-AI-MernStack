import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BarChart3, RefreshCcw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import StatCard from "../components/StatCard";
import api from "../services/api";

export default function EdaPage() {
  const { projectId } = useParams();
  const [datasets, setDatasets] = useState([]);
  const [datasetId, setDatasetId] = useState("");
  const [eda, setEda] = useState(null);
  const [target, setTarget] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const dataset = useMemo(() => datasets.find((item) => item._id === datasetId) || datasets[0], [datasetId, datasets]);

  useEffect(() => {
    api
      .get(`/datasets/project/${projectId}`)
      .then((response) => {
        setDatasets(response.data.datasets);
        const latest = response.data.datasets[0];
        if (latest) {
          setDatasetId(latest._id);
          setTarget(latest.targetColumn || latest.schema?.[latest.schema.length - 1]?.name || "");
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [projectId]);

  useEffect(() => {
    if (dataset?._id) {
      generateEda(dataset._id, target || dataset.targetColumn);
    }
  }, [dataset?._id]);

  async function generateEda(id = dataset?._id, selectedTarget = target) {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const response = await api.post(`/ml/eda/${id}`, { target_column: selectedTarget });
      setEda(response.data.eda);
      setTarget(response.data.eda.suggested_target || selectedTarget);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const missingData = eda?.missing_values?.filter((item) => item.missing > 0).slice(0, 12) || [];
  const histogram = eda?.distributions?.numeric?.[0];
  const histogramData = histogram?.bins?.map((bin, index) => ({ bin, count: histogram.counts[index] })) || [];

  if (loading && !eda) return <Loader label="Preparing EDA report" />;

  if (!dataset) {
    return (
      <EmptyState
        title="Upload a dataset first"
        description="EDA reports are generated after the first CSV upload."
        action={<Link className="primary-action compact" to={`/projects/${projectId}/upload`}>Go to upload</Link>}
      />
    );
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="eyebrow">{dataset.originalName}</span>
          <h1>EDA dashboard</h1>
          <p>Automated schema, data quality, missing values, distributions, correlations, and target balance.</p>
        </div>
        <div className="button-row">
          <button className="icon-text subtle" onClick={() => generateEda()} type="button">
            <RefreshCcw size={17} />
            Regenerate
          </button>
          <Link className="primary-action compact" to={`/projects/${projectId}/train`}>
            Configure training
            <ArrowRight size={18} />
          </Link>
        </div>
      </header>

      <section className="toolbar-panel">
        <label>
          Dataset
          <select value={datasetId} onChange={(event) => setDatasetId(event.target.value)}>
            {datasets.map((item) => (
              <option value={item._id} key={item._id}>{item.originalName}</option>
            ))}
          </select>
        </label>
        <label>
          Target column
          <select value={target} onChange={(event) => setTarget(event.target.value)}>
            {dataset.schema?.map((column) => (
              <option value={column.name} key={column.name}>{column.name}</option>
            ))}
          </select>
        </label>
        <button className="icon-text" type="button" onClick={() => generateEda()}>
          <BarChart3 size={17} />
          Analyze
        </button>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      {eda ? (
        <>
          <section className="metric-grid">
            <StatCard label="Quality" value={eda.quality_score} helper="0-100 score" tone={eda.quality_score >= 80 ? "green" : "amber"} />
            <StatCard label="Rows" value={eda.rows} helper="Records loaded" tone="blue" />
            <StatCard label="Columns" value={eda.columns} helper="Features available" tone="green" />
            <StatCard label="Task" value={eda.detected_problem_type || "N/A"} helper={`Target: ${eda.suggested_target || "not set"}`} tone="amber" />
          </section>

          <section className="dashboard-grid">
            <div className="chart-panel">
              <div>
                <span className="eyebrow">Missing values</span>
                <h2>Columns requiring imputation</h2>
              </div>
              {missingData.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={missingData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="column" tick={{ fontSize: 11 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="missing" fill="#d97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="muted">No missing values detected.</p>
              )}
            </div>

            <div className="chart-panel">
              <div>
                <span className="eyebrow">Distribution</span>
                <h2>{histogram?.column || "Numeric histogram"}</h2>
              </div>
              {histogramData.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={histogramData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="bin" tick={{ fontSize: 11 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0f766e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="muted">No numeric columns available for histogram.</p>
              )}
            </div>

            <div className="chart-panel">
              <div>
                <span className="eyebrow">Target balance</span>
                <h2>{eda.suggested_target || "Selected target"}</h2>
              </div>
              {eda.target_balance?.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={eda.target_balance.slice(0, 12)}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="muted">Choose a target column to inspect balance.</p>
              )}
            </div>

            <div className="chart-panel">
              <div>
                <span className="eyebrow">Quality notes</span>
                <h2>Validation findings</h2>
              </div>
              <div className="finding-list">
                {eda.quality_report?.penalties?.length ? (
                  eda.quality_report.penalties.map((item, index) => (
                    <p key={`${item.column || "dataset"}-${index}`}>
                      <strong>{item.column || "Dataset"}</strong>
                      <span>{item.issue}</span>
                    </p>
                  ))
                ) : (
                  <p className="muted">No major quality penalties detected.</p>
                )}
              </div>
            </div>
          </section>

          <section className="tool-panel wide">
            <div>
              <span className="eyebrow">Summary statistics</span>
              <h2>Numeric profile</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {["Column", "Mean", "Std", "Min", "Median", "Max", "Skew"].map((heading) => (
                      <th key={heading}>{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {eda.summary_statistics?.map((row) => (
                    <tr key={row.column}>
                      <td>{row.column}</td>
                      <td>{row.mean}</td>
                      <td>{row.std}</td>
                      <td>{row.min}</td>
                      <td>{row.median}</td>
                      <td>{row.max}</td>
                      <td>{row.skewness}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
