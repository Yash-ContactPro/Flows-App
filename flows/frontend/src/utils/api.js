import axios from "axios";

// Create an Axios instance
const API = axios.create({
  baseURL: "/api/", // Replace with your backend URL
  headers: {
    "Content-Type": "application/json",
  },
});

// Optional: Add interceptors for requests (e.g., add auth token)
API.interceptors.request.use(
  (config) => {
    // const token = localStorage.getItem("token");
    // console.log(token) // or wherever you store the token
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default API;
