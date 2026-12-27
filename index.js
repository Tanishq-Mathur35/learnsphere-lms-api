import cookieParser from "cookie-parser"
import cors from "cors"
import dns from "dns"
import dotenv from "dotenv"
import express from "express"
import mongoSanitize from "express-mongo-sanitize"
import rateLimit from "express-rate-limit"
import helmet from "helmet"
import hpp from "hpp"
import morgan from "morgan"
import { handleStripeWebhook } from "./controllers/purchase.controller.js"
import connectDB from "./database/db.js"
import courseRoutes from "./routes/course.routes.js"
import healthRoute from "./routes/health.routes.js"
import mediaRoutes from "./routes/media.routes.js"
import progressRoutes from "./routes/progress.routes.js"
import purchaseRoutes from "./routes/purchase.routes.js"
import razorpayRoutes from "./routes/razorpay.routes.js"
import userRoutes from "./routes/user.routes.js"

dotenv.config()

dns.setServers(["8.8.8.8", "8.8.4.4"])
await connectDB()

const app = express()

const PORT = process.env.PORT || 8000

// Global Rate Limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: {
        status: "error",
        message: "Too many requests from this IP, please try again later."
    },
    standardHeaders: "draft-7",
    legacyHeaders: false
})

// Security Middleware
app.use(helmet())

// Stripe webhook needs raw body before express.json()
app.post(
    "/api/v1/purchase/webhook",
    express.raw({ type: "application/json" }),
    handleStripeWebhook
)

// Body Parser Middleware
app.use(express.json({ limit: "10kb" }))
app.use(express.urlencoded({ extended: true, limit: "10kb" }))
app.use(cookieParser())

// Express 5 Compatibility for express-mongo-sanitize
app.use((req, res, next) => {
    Object.defineProperty(req, "query", {
        value: req.query,
        writable: true,
        configurable: true,
        enumerable: true
    })

    next()
})

// MongoDB Sanitization
app.use(mongoSanitize())

// HTTP Parameter Pollution Protection
app.use(hpp())

// Rate Limiting
app.use("/api", limiter)

// Logging Middleware
if (process.env.NODE_ENV === "development") {
    app.use(morgan("dev"))
}

// CORS Configuration
app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        credentials: true,
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"],
        allowedHeaders: [
            "Content-Type",
            "Authorization",
            "X-Requested-With",
            "device-remember-token",
            "Origin",
            "Accept"
        ]
    })
)

// API Routes
app.use("/health", healthRoute)
app.use("/api/v1/healthcheck", healthRoute)
app.use("/api/v1/user", userRoutes)
app.use("/api/v1/course", courseRoutes)
app.use("/api/v1/purchase", purchaseRoutes)
app.use("/api/v1/razorpay", razorpayRoutes)
app.use("/api/v1/progress", progressRoutes)
app.use("/api/v1/media", mediaRoutes)

// 404 Handler
app.use((req, res) => {
    res.status(404).json({
        status: "error",
        message: "Route not found"
    })
})

// Global Error Handler
app.use((err, req, res, next) => {
    console.error(err.stack)

    let statusCode = err.statusCode || 500
    let message = err.message || "Internal Server Error"

    if (err.name === "CastError") {
        statusCode = 400
        message = `Invalid ${err.path}: ${err.value}`
    } else if (err.code === 11000) {
        statusCode = 400
        const field = Object.keys(err.keyValue || {})[0] || "field"
        message = `Duplicate value for ${field}`
    } else if (err.name === "ValidationError") {
        statusCode = 400
        message = Object.values(err.errors || {})
            .map((val) => val.message)
            .join(", ")
    }

    res.status(statusCode).json({
        status: err.status || (statusCode >= 500 ? "error" : "fail"),
        message,
        ...(Array.isArray(err.errors) &&
            err.errors.length > 0 && { errors: err.errors }),
        ...(process.env.NODE_ENV === "development" && {
            stack: err.stack
        })
    })
})

// Start Server
app.listen(PORT, () => {
    console.log(
        `Server is running on http://localhost:${PORT} in ${process.env.NODE_ENV} mode`
    )
})
