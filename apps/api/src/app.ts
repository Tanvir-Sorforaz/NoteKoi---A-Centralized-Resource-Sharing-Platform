import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Application } from "express";
import { config } from "./config/index.js";
import { globalErrorHandler } from "./middleware/globalErrorHandler.js";
import { notFound } from "./middleware/notFound.js";
import { apiRouter } from "./routes/index.js";

const app: Application = express();

app.disable("x-powered-by");

// Behind Vercel (and the Next.js proxy in development) the socket peer is the
// local proxy, not the browser. Trusting one hop makes `req.ip` the client IP
// so the Redis rate limiter keys each user correctly; trusting more than the
// proxy chain would let callers spoof `X-Forwarded-For`.
app.set("trust proxy", 1);

// CORS: the Next.js app runs on WEB_ORIGIN and sends the httpOnly auth cookie.
app.use(cors({ origin: config.webOrigin, credentials: true }));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

app.use(apiRouter);

app.use(notFound);
app.use(globalErrorHandler);

export default app;
