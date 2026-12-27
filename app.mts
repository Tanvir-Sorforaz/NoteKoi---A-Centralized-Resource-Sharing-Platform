/// <reference path="./apps/api/src/types/express.d.ts" />
import express from "express";
import apiApp from "./apps/api/src/app.js";

// Vercel's Express preset looks for a root-level entry file that imports
// `express` and default-exports the application. Re-export the workspace API
// app so a Vercel project rooted at this repository deploys only the backend.
void express;

export default apiApp;
