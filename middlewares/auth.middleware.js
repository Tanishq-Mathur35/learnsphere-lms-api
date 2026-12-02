import jwt from "jsonwebtoken"
import { User } from '../models/user.model.js'
import { ApiError, catchAsync } from './error.middleware.js'


export const isAuthenticated = catchAsync(async (req, res, next) => {
    const token = req.cookie.token

    if (!token) {
        throw new ApiError("You are not logged in. Please log in to get access.", 401)
    }

    try {
        const decoded = await jwt.verify(token, process.env.JWT_SECRET)

        req.id = decoded.userId

        const user = await User.findById(req.id)
        if (!user) {
            throw new ApiError("User not found", 404)
        }

        req.user = user

        next()
    }

    catch (error) {
        throw new ApiError("JWT Token Error", 401)
    }
})
