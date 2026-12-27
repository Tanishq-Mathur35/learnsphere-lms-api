import jwt from "jsonwebtoken"
import { User } from "../models/user.model.js"
import { ApiError, catchAsync } from "./error.middleware.js"

export const isAuthenticated = catchAsync(async (req, res, next) => {
    const token =
        req.cookies?.token ||
        (req.headers.authorization?.startsWith("Bearer ")
            ? req.headers.authorization.split(" ")[1]
            : null)

    if (!token) {
        throw new ApiError(
            "You are not logged in. Please log in to get access.",
            401
        )
    }

    let decoded
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET)
    } catch (error) {
        throw new ApiError("Invalid or expired token. Please log in again.", 401)
    }

    req.id = decoded.userId

    const user = await User.findById(req.id)
    if (!user) {
        throw new ApiError("User not found", 404)
    }

    req.user = user
    next()
})

export const restrictTo = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            throw new ApiError(
                "You do not have permission to perform this action",
                403
            )
        }
        next()
    }
}
