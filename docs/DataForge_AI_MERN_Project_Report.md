# DataForge AI MERN Project Report

## 1. Problem

Many useful machine-learning ideas fail before they become usable products. Non-technical users cannot train models without Python knowledge, data scientists repeat the same upload, EDA, preprocessing, and comparison work again and again, and trained models often remain in notebooks instead of becoming deployable APIs. Model behavior is also hard to trust when decisions are not explained and experiments are not tracked.

## 2. Solution

DataForge AI solves this by providing a professional no-code AutoML platform for tabular datasets. A user creates a project, uploads a CSV file, reviews validation and EDA, selects a target column, trains multiple models, compares metrics, receives bias/variance diagnostics, asks a grounded AI analyst questions, and exports the best model as a FastAPI prediction package.

The implementation follows a full-stack architecture:

- React frontend for the workflow, dashboards, training logs, results, export center, and AI chat.
- Express.js backend gateway for JWT authentication, project CRUD, dataset upload, MongoDB metadata, ML orchestration, export downloads, and Groq-powered analyst chat.
- MongoDB for metadata such as users, projects, datasets, runs, exports, and chat sessions.
- FastAPI ML service for CSV validation, EDA, preprocessing, model training, metrics, diagnostics, predictions, and ZIP export generation.
- Shared local storage for uploaded files, trained models, job reports, and export packages.

## 3. Main User Workflow

1. Register or sign in.
2. Create a project workspace.
3. Upload a CSV dataset.
4. Review schema, preview rows, missing values, data quality score, distributions, target balance, and summary statistics.
5. Select target column, task type, feature columns, and candidate models.
6. Train models using scikit-learn preprocessing pipelines and cross-validation.
7. Compare metrics, best model, confusion matrix or regression residuals, and bias/variance diagnosis.
8. Ask the AI analyst questions using stored EDA and model context.
9. Export the winning model as a FastAPI API with model artifact, schema, sample input, requirements, Dockerfile, and README.

## 4. Important Folder Structure

```text
DataForge-AI/
  frontend/
    src/
      App.jsx
      main.jsx
      index.css
      hooks/useAuth.jsx
      services/api.js
      components/AppShell.jsx
      pages/AuthPage.jsx
      pages/Dashboard.jsx
      pages/UploadPage.jsx
      pages/EdaPage.jsx
      pages/TrainPage.jsx
      pages/ResultsPage.jsx
      pages/ExportPage.jsx
      pages/ChatPage.jsx
    package.json
    Dockerfile

  backend-node/
    server.js
    config/db.js
    middleware/auth.js
    middleware/upload.js
    models/User.js
    models/Project.js
    models/Dataset.js
    models/Run.js
    models/Export.js
    models/ChatSession.js
    controllers/auth.controller.js
    controllers/project.controller.js
    controllers/dataset.controller.js
    controllers/ml.controller.js
    controllers/export.controller.js
    controllers/chat.controller.js
    services/ml.service.js
    services/groq.service.js
    routes/*.routes.js
    package.json
    Dockerfile

  ml-service/
    app/main.py
    app/eda.py
    app/train.py
    app/export_api.py
    app/storage.py
    requirements.txt
    Dockerfile

  storage/
    uploads/
    models/
    reports/
    exports/
    jobs/

  docs/
    DataForge_AI_MERN_Project_Report.md
    DataForge_AI_MERN_Project_Report.pdf

  docker-compose.yml
  README.md
```

## 5. Main Files and Responsibilities

### Frontend

- `frontend/src/App.jsx` defines protected routes for dashboard, upload, EDA, train, results, export, and chat.
- `frontend/src/hooks/useAuth.jsx` manages login, registration, token storage, logout, and current user loading.
- `frontend/src/services/api.js` centralizes Axios configuration and attaches JWT tokens.
- `frontend/src/components/AppShell.jsx` provides the professional sidebar, project navigation, and user controls.
- `frontend/src/pages/Dashboard.jsx` creates and lists ML projects.
- `frontend/src/pages/UploadPage.jsx` uploads CSV files and displays schema/quality metadata.
- `frontend/src/pages/EdaPage.jsx` generates and visualizes EDA reports.
- `frontend/src/pages/TrainPage.jsx` configures model training and polls background job status.
- `frontend/src/pages/ResultsPage.jsx` shows model comparison, diagnostics, feature importance, and confusion matrix.
- `frontend/src/pages/ExportPage.jsx` generates deployment ZIPs and tests single-row predictions.
- `frontend/src/pages/ChatPage.jsx` provides a grounded AI analyst chat experience.
- `frontend/src/index.css` contains the complete professional responsive UI system.

### Backend

- `backend-node/server.js` starts Express, Socket.io, security middleware, CORS, routes, storage folders, and MongoDB.
- `backend-node/models/*.js` define MongoDB collections for app metadata.
- `backend-node/controllers/auth.controller.js` handles registration, login, JWT cookies, and current user.
- `backend-node/controllers/project.controller.js` handles project CRUD and scoped project summaries.
- `backend-node/controllers/dataset.controller.js` handles CSV upload and calls FastAPI validation.
- `backend-node/controllers/ml.controller.js` starts training, polls ML job status, syncs results to MongoDB, handles predictions, and explainability summaries.
- `backend-node/controllers/export.controller.js` asks the ML service to build deployment ZIP files and streams downloads.
- `backend-node/controllers/chat.controller.js` builds grounded context from MongoDB and asks the Groq-compatible LLM endpoint.
- `backend-node/services/ml.service.js` is the FastAPI client.
- `backend-node/services/groq.service.js` is the AI analyst provider wrapper with a safe fallback answer.

### ML Service

- `ml-service/app/main.py` exposes FastAPI endpoints: validation, EDA, train, status, results, explain, export, and predict.
- `ml-service/app/eda.py` reads CSV files, infers schema, computes quality score, missing values, distributions, correlations, summary statistics, outliers, target balance, and problem type.
- `ml-service/app/train.py` builds scikit-learn preprocessing pipelines, trains classification/regression models, computes metrics, diagnoses underfitting/overfitting, saves the best model, and writes result JSON.
- `ml-service/app/export_api.py` creates a ZIP package containing the trained pipeline, FastAPI app, schema, sample input, requirements, Dockerfile, and README.
- `ml-service/app/storage.py` centralizes shared storage paths and JSON persistence.

## 6. API Summary

Backend API:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET/POST /api/projects`
- `GET/PUT/DELETE /api/projects/:id`
- `POST /api/datasets/upload/:projectId`
- `GET /api/datasets/project/:projectId`
- `POST /api/ml/eda/:datasetId`
- `POST /api/ml/train`
- `GET /api/ml/status/:jobId`
- `GET /api/ml/runs/project/:projectId`
- `GET /api/ml/runs/:runId`
- `GET /api/ml/explain/:runId`
- `POST /api/ml/predict`
- `POST /api/export/:runId`
- `GET /api/export/download/:exportId`
- `GET/POST /api/chat/:projectId`

ML service API:

- `POST /ml/validate`
- `POST /ml/eda`
- `POST /ml/train`
- `GET /ml/status/{job_id}`
- `GET /ml/results/{run_id}`
- `GET /ml/explain/{run_id}`
- `POST /ml/export/{run_id}`
- `POST /ml/predict`

## 7. Environment Variables

Backend:

- `MONGO_URI`
- `JWT_SECRET`
- `FASTAPI_URL`
- `GROQ_API_KEY`
- `GROQ_MODEL`
- `CLIENT_URL`
- `STORAGE_PATH`

Frontend:

- `VITE_API_URL`

ML service:

- `STORAGE_PATH`
- `MLFLOW_TRACKING_URI`

## 8. Enhancements Added

- Professional responsive UI with workflow navigation.
- Background ML job polling with persistent status JSON.
- Dataset quality score and validation findings.
- Bias/variance diagnosis rules per model.
- Export package with deployable FastAPI API and Dockerfile.
- AI analyst fallback when an LLM key is not configured.
- Docker Compose deployment for MongoDB, backend, ML service, and frontend.

## 9. How to Run the Project Manually

Use three terminals in PowerShell.

Terminal 1: React frontend

```powershell
cd D:\DataForge-AI\frontend
npm run dev
```

Frontend URL:

```text
http://localhost:3000
```

Terminal 2: Node.js backend gateway

```powershell
cd D:\DataForge-AI\backend-node
npm run dev
```

Backend health check:

```text
http://localhost:5000/api/health
```

Terminal 3: FastAPI ML service

```powershell
cd D:\DataForge-AI\ml-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

ML service health check:

```text
http://localhost:8000/health
```

FastAPI Swagger documentation:

```text
http://localhost:8000/docs
```

MongoDB is configured from `backend-node/.env`. For a cloud MongoDB Atlas database, only the backend needs the MongoDB connection string. The frontend does not connect to MongoDB directly.

## 10. Environment Files

The app uses local `.env` files. These files are ignored by Git and should never be pushed publicly.

Backend `.env`:

```text
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000
MONGO_URI=<your-mongodb-uri>
JWT_SECRET=<your-secret>
FASTAPI_URL=http://localhost:8000
STORAGE_PATH=../storage
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=llama-3.1-8b-instant
```

Frontend `.env`:

```text
VITE_API_URL=http://localhost:5000/api
```

ML service `.env`:

```text
STORAGE_PATH=../storage
MLFLOW_TRACKING_URI=../mlruns
```

## 11. How Each Service Works

### React Frontend

The frontend is the user-facing web app. It handles login/signup pages, project dashboard, dataset upload UI, EDA charts, training configuration, model results, export testing, and the AI analyst chat page.

The frontend does not train models and does not access MongoDB. It sends HTTP requests to the Node.js backend only.

### Node.js Backend Gateway

The backend is the application gateway. It handles authentication, user sessions, project CRUD, dataset upload, MongoDB writes, ML job orchestration, chat context assembly, Groq API calls, and export downloads.

Important backend responsibilities:

- Validate user identity with JWT.
- Store metadata in MongoDB.
- Save uploaded CSV files to local storage.
- Call FastAPI for EDA, training, prediction, explainability, and export.
- Store completed run results back into MongoDB.
- Build safe AI analyst context from summaries instead of sending the whole raw CSV to the LLM.

### MongoDB

MongoDB stores metadata only. It does not store large CSV files or trained model files.

Stored metadata includes:

- Users
- Projects
- Dataset records
- Schema summaries
- EDA summaries
- ML runs
- Metrics and diagnosis
- Export records
- Chat messages

This design keeps the database clean and scalable. Large files live in `storage/`.

### FastAPI ML Service

The ML service is the AI/ML engine. It reads uploaded CSV files from disk and performs:

- CSV validation
- Schema inference
- Data quality score
- EDA report generation
- Problem type detection
- Preprocessing pipeline creation
- Classification/regression training
- Cross-validation
- Metric calculation
- Bias/variance diagnosis
- Feature importance summary
- Prediction API testing
- Export ZIP generation

The Node.js backend never trains models. The FastAPI service owns all machine-learning logic.

### Shared Storage

The `storage/` folder is used for file artifacts:

```text
storage/uploads/   uploaded CSV files
storage/models/    trained model pipelines
storage/jobs/      training status and result JSON
storage/exports/   exported deployment ZIP files
storage/reports/   future report artifacts
```

## 12. Where AI Is Integrated

DataForge AI has two kinds of AI integration.

### Machine Learning AI

The FastAPI ML service trains real machine-learning models using scikit-learn:

- Logistic Regression
- Random Forest
- Gradient Boosting style XGBoost fallback model
- SVM
- KNN
- Ridge Regression
- Random Forest Regressor
- Gradient Boosting Regressor
- SVR

The ML pipeline uses:

- `SimpleImputer` for missing values
- `StandardScaler` for numeric features
- `OneHotEncoder` for categorical features
- `ColumnTransformer` for correct mixed-column preprocessing
- `Pipeline` to combine preprocessing and model training
- Train/test split and cross-validation

This proves real ML engineering, not only a chatbot wrapper.

### Generative AI Analyst

The AI analyst uses the Groq API through the backend. It answers user questions about the project using controlled context:

- EDA summary
- Dataset quality report
- Target column
- Model metrics
- Best model
- Bias/variance diagnosis
- Feature importance
- SHAP-style summary
- Recent run metadata

The raw CSV is not blindly sent to the LLM. This reduces hallucination, controls cost, and makes answers grounded in actual project results.

Example user questions:

- Why did the best model win?
- Which features affect churn most?
- Is my dataset imbalanced?
- Why is the model overfitting?
- Can I deploy this model?

## 13. Important Technical Concepts for Presentation

### MERN Stack

MERN means MongoDB, Express.js, React, and Node.js. In this project, MERN handles the application layer: users, projects, uploads, dashboards, and API communication.

### Microservice Architecture

The project separates responsibilities:

- React handles UI.
- Node.js handles app logic and authentication.
- FastAPI handles ML.
- MongoDB handles metadata.

This separation is more professional than putting everything in one server.

### JWT Authentication

When a user logs in, the backend returns a JWT token. The frontend sends that token with protected API requests. The backend verifies the token before allowing access to projects, datasets, runs, exports, and chat.

### Metadata vs File Storage

MongoDB stores metadata. Files are saved on disk:

- CSV files
- model `.joblib` files
- exported ZIP files
- job result JSON

This avoids storing large binary files in MongoDB.

### Data Quality Score

The score starts at 100 and subtracts penalties for:

- Missing values
- Duplicate rows
- High-cardinality categorical columns
- Target imbalance

This helps users understand dataset readiness before training.

### Problem Type Detection

If the target has few unique values or is categorical, the system treats it as classification. If the target is numeric with many unique values, it treats it as regression. The user can override this.

### Preprocessing Pipeline

The project uses a correct scikit-learn pipeline:

- Numeric columns: median imputation plus scaling.
- Categorical columns: most-frequent imputation plus one-hot encoding.
- Model receives transformed features.

The pipeline is saved with the trained model, so prediction uses the exact same preprocessing steps.

### Cross-Validation

Cross-validation trains and validates the model on multiple folds. This gives a more reliable estimate than one random split.

### Metrics

Classification metrics:

- Accuracy
- Precision
- Recall
- F1-score
- ROC-AUC
- Confusion matrix

Regression metrics:

- RMSE
- MAE
- R-squared
- Residuals

### Bias and Variance Diagnosis

The system compares training score and validation score:

- Low train and low validation score means underfitting.
- High train score and lower validation score means overfitting.
- Similar strong train and validation scores mean good fit.

The app gives suggestions for each diagnosis.

### Exported Model API

The export feature creates a ZIP package with:

- Trained model pipeline
- FastAPI prediction server
- Request schema
- Sample input
- Requirements file
- Dockerfile
- README

This shows that the trained model can move beyond notebooks into deployment.

## 14. Docker Explanation

Docker packages an application and its dependencies into an image. A container is a running instance of that image.

In this project:

- `frontend/Dockerfile` builds the React app and serves it using Nginx.
- `backend-node/Dockerfile` installs Node dependencies and runs the Express gateway.
- `ml-service/Dockerfile` installs Python dependencies and runs FastAPI with Uvicorn.
- `docker-compose.yml` starts all services together.

### Dockerfile vs docker-compose.yml

A Dockerfile is a recipe for building one service image.

`docker-compose.yml` is the orchestration file. It says which services to run, which ports to expose, which services depend on each other, and which volumes to mount.

### Docker Services in This Project

`docker-compose.yml` defines:

- `mongo`: local MongoDB container.
- `ml-service`: FastAPI ML engine on port 8000.
- `backend`: Express gateway on port 5000.
- `frontend`: React/Nginx frontend on port 3000.

### How to Run with Docker Desktop on Windows

1. Install Docker Desktop from the official Docker website.
2. Open Docker Desktop from the Start Menu.
3. Wait until Docker Desktop shows that the engine is running.
4. Open PowerShell in the project root:

```powershell
cd D:\DataForge-AI
```

5. Build and run all services:

```powershell
docker compose up --build
```

6. Open the app:

```text
http://localhost:3000
```

7. Stop all Docker services:

```powershell
docker compose down
```

8. View logs:

```powershell
docker compose logs -f backend
docker compose logs -f ml-service
docker compose logs -f frontend
```

9. Check running containers:

```powershell
docker compose ps
```

### Docker Notes

The Docker setup uses the `mongo` container by default. If you want Docker backend to use MongoDB Atlas, update the backend environment variables inside `docker-compose.yml` or create a Docker Compose override file.

For local manual running, the backend uses `backend-node/.env`. For Docker running, environment values in `docker-compose.yml` are used unless overridden.

## 15. Demo Script

Use this order during presentation:

1. Open `http://localhost:3000`.
2. Create an account or login.
3. Create a project named Customer Churn Analysis.
4. Upload `sample-data/customer_churn_demo.csv`.
5. Show schema, rows, columns, and quality score.
6. Open EDA and explain missing values, distributions, and target balance.
7. Go to Train and select `churn` as target.
8. Train Logistic Regression and Random Forest.
9. Open Results and show best model, metrics, diagnostics, and feature importance.
10. Ask the AI analyst: Which features affect churn most?
11. Open Export and generate the FastAPI deployment ZIP.
12. Explain that the ZIP can run as an independent prediction API.

## 16. Common Technical Questions and Answers

Question: Why did you use Node.js and FastAPI both?

Answer: Node.js is best for application gateway work like auth, uploads, project APIs, MongoDB metadata, and chat orchestration. FastAPI is better for Python ML because it works naturally with pandas, scikit-learn, and model artifacts.

Question: Why not store CSV files in MongoDB?

Answer: MongoDB should store metadata. Large files and binary artifacts are better stored on disk or cloud object storage like S3.

Question: How do you prevent data leakage?

Answer: The model uses a scikit-learn pipeline and splits data before final evaluation. Preprocessing is fitted on training data and then applied consistently to validation/test/prediction data.

Question: Where is AI used?

Answer: AI is used in two places: machine-learning model training in the FastAPI service and generative AI analysis through Groq in the backend chat endpoint.

Question: Is this real AutoML?

Answer: It is a practical no-code AutoML workflow. It automates EDA, preprocessing, candidate model training, comparison, diagnosis, and export. It does not claim to replace every advanced AutoML framework.

Question: How does deployment work?

Answer: The whole platform can run manually with three services or through Docker Compose. Individual trained models can also be exported as standalone FastAPI prediction APIs.

Question: What makes this project stronger than a normal CRUD app?

Answer: It combines MERN, ML pipelines, explainability-style feature importance, experiment-like run history, AI analyst chat, and deployable model export.
