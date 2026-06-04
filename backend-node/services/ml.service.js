const axios = require("axios");

const mlClient = axios.create({
  baseURL: process.env.FASTAPI_URL || "http://localhost:8000",
  timeout: 1000 * 60 * 20
});

async function mlPost(path, payload, config = {}) {
  try {
    const response = await mlClient.post(path, payload, config);
    return response.data;
  } catch (error) {
    throw normalizeMlError(error);
  }
}

async function mlGet(path, config = {}) {
  try {
    const response = await mlClient.get(path, config);
    return response.data;
  } catch (error) {
    throw normalizeMlError(error);
  }
}

function normalizeMlError(error) {
  const detail = error.response?.data?.detail || error.response?.data?.message || error.message;
  const message = Array.isArray(detail) ? JSON.stringify(detail) : String(detail);
  const normalized = new Error(message);
  normalized.status = error.response?.status && error.response.status < 500 ? error.response.status : 502;
  normalized.details = error.response?.data;
  return normalized;
}

module.exports = {
  mlGet,
  mlPost
};
