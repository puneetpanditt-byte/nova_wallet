
import axios from "axios";

let adminToken = null;

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ||
        "http://localhost:5000/api/v1",

    timeout: 15000,

    withCredentials: true,

    headers: {
        "Content-Type": "application/json"
    }
});

export function setAdminToken(token) {
    adminToken = token || null;
}

export function clearAdminToken() {
    adminToken = null;
}

api.interceptors.request.use((config) => {

    if (adminToken) {
        config.headers.Authorization = `Bearer ${adminToken}`;
    }

    return config;

});

export default api;
