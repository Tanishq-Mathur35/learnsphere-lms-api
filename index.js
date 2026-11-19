import dotenv from "dotenv"
import express from "express"
import morgan from 'morgan'

dotenv.config()


const app = express()

const PORT = process.env.PORT


// Logging Middleware
if (process.env.NODE_ENV === "development") {
    app.use(morgan("dev"))
}


// Body Parser Middlewares
app.use(express.json({ limit: '10kb' }))
app.use(express.urlencoded({ extended: true, limit: '10kb' }))


// Global Error Handler
app.use((err, req, res, next) => {
    console.error(err.stack)
    res.status(err.status || 500).json({
        status: 'error',
        message: err.message || "Internal Server Error",
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    })
})


// API Routes


app.use((req, res) => {
    res
        .status(404)
        .json({
            status: "error",
            message: "Route not found",
        })
})

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT} in ${process.env.NODE_ENV} mode`)
})
