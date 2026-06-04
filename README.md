# DataForge AI

DataForge AI is a full-stack no-code AutoML workbench for tabular datasets. It helps users create machine learning projects, upload CSV files, inspect automated EDA, train multiple models, compare results, ask a grounded AI analyst questions, and export the best model as a deployable FastAPI prediction service.

The application is built as a MERN-style platform with a Python ML engine:

- React and Vite frontend for the workflow, dashboards, and analyst interface.
- Node.js and Express API gateway for authentication, projects, uploads, chat, exports, and service orchestration.
- MongoDB for users, project metadata, dataset metadata, model runs, chat sessions, and export records.
- FastAPI ML service for validation, EDA, training, prediction, explainability summaries, and export package generation.
- Shared local storage for uploaded datasets, trained models, reports, jobs, and generated ZIP packages.

## Screenshots

### Automated EDA

![DataForge AI EDA dashboard](docs/screenshots/eda-dashboard.png)

### Training Configuration

![DataForge AI training configuration](docs/screenshots/training-configuration.png)

### Model Results and Explainability

![DataForge AI results dashboard](docs/screenshots/results-dashboard.png)

### Exportable Prediction API

![DataForge AI export API screen](docs/screenshots/export-api.png)

### Grounded AI Analyst

![DataForge AI analyst chat](docs/screenshots/ai-analyst.png)

## Core Features

- User authentication with JWT and protected project workspaces.
- CSV upload and validation through the ML service.
- Automated schema detection, preview, quality scoring, missing value analysis, distributions, correlations, and target balance summaries.
- Training workflow for classification and regression tasks.
- Model comparison across Logistic Regression, Random Forest, XGBoost, SVM, and other supported estimators.
- Bias and variance diagnostics for fit quality review.
- Feature importance and explainability-oriented result summaries.
- Grounded AI analyst chat using project, EDA, and model context.
- Export of the best run as a ready-to-run FastAPI package with model artifact, schema, sample input, Dockerfile, and README.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, React Router, Axios, Recharts, Socket.IO Client, Lucide React |
| Backend Gateway | Node.js, Express, Mongoose, JWT, Multer, Socket.IO, Helmet, Morgan, Rate Limiting |
| ML Service | Python, FastAPI, Pandas, NumPy, Scikit-learn, Joblib, optional XGBoost, SHAP, MLflow |
| Database | MongoDB |
| Deployment | Docker, Docker Compose, Nginx for frontend container |

## Project Structure

```text
DataForge-AI/
  backend-node/        Express API gateway, MongoDB models, auth, uploads, chat, exports
  frontend/            React UI for project workflow, dashboards, model results, and chat
  ml-service/          FastAPI engine for EDA, training, prediction, and export packaging
  storage/             Local shared runtime storage, committed only with .gitkeep placeholders
  sample-data/         Demo CSV dataset and source screenshots
  docs/                Project documentation and README screenshots
  docker-compose.yml   Multi-service local deployment
```

## Prerequisites

- Node.js 20 or newer
- Python 3.12 or newer
- MongoDB 7 or a compatible local/remote MongoDB instance
- Docker Desktop, optional but recommended for one-command local deployment

## Environment Setup

Create environment files from the examples:

```bash
cp backend-node/.env.example backend-node/.env
cp frontend/.env.example frontend/.env
cp ml-service/.env.example ml-service/.env
```

Update `backend-node/.env` with your local values:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000
MONGO_URI=mongodb://localhost:27017/dataforge
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
FASTAPI_URL=http://localhost:8000
STORAGE_PATH=../storage
GROQ_API_KEY=replace-with-your-groq-key
GROQ_MODEL=llama-3.1-8b-instant
```

The Groq key is only needed for the AI analyst chat. The core upload, EDA, training, results, prediction, and export workflow can run without chat completions.

## Local Development

Start MongoDB locally, then run each service in a separate terminal.

### 1. Backend Gateway

```bash
cd backend-node
npm install
npm run dev
```

Default URL: `http://localhost:5000`

Health check:

```bash
curl http://localhost:5000/api/health
```

### 2. ML Service

```bash
cd ml-service
python -m venv .venv
```

Windows:

```bash
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

macOS/Linux:

```bash
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Default URL: `http://localhost:8000`

API docs:

```text
http://localhost:8000/docs
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Default URL: `http://localhost:3000`

## Docker Compose

Docker Compose starts MongoDB, the Node gateway, the ML service, and the frontend:

```bash
docker compose up --build
```

Service URLs:

- Frontend: `http://localhost:3000`
- Node gateway: `http://localhost:5000`
- ML service docs: `http://localhost:8000/docs`
- MongoDB: `mongodb://localhost:27017/dataforge`

## Typical Workflow

1. Register or sign in.
2. Create a project workspace.
3. Upload a CSV dataset.
4. Review validation, schema, preview, missing values, distributions, and quality score.
5. Select a target column and configure the training task.
6. Train and compare candidate models.
7. Review best model metrics, diagnostics, and feature impact.
8. Ask the AI analyst grounded questions about the dataset or model run.
9. Export the winning model as a FastAPI prediction API package.

## Sample Dataset

A small customer churn dataset is included at:

```text
sample-data/customer_churn_demo.csv
```

It is suitable for a quick end-to-end demo of upload, EDA, classification training, result comparison, prediction testing, and export packaging.

## Runtime Storage

The `storage/` directory is used by local services for generated files:

- `storage/uploads`
- `storage/models`
- `storage/reports`
- `storage/exports`
- `storage/jobs`

Only `.gitkeep` placeholders are committed. Generated datasets, models, reports, ZIP exports, job status files, logs, local virtual environments, and `.env` files are intentionally ignored.

## Production Notes

- Replace all development secrets before deployment.
- Use a managed MongoDB instance or a secured database container.
- Configure persistent volumes for shared storage.
- Serve the frontend from a production build or container.
- Restrict CORS origins to trusted domains.
- Store API keys in a secret manager or platform environment variables.
- Add object storage for larger datasets and model artifacts if the platform will be used beyond local demos.

## License

This project is licensed under the terms included in the repository license file.

## Author

Muhammad Wasif Yaseen
