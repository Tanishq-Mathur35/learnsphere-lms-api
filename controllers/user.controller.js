import { ApiError, catchAsync } from "../middlewares/error.middleware.js"
import { Course } from "../models/course.model.js"
import { CourseProgress } from "../models/courseProgress.js"
import { User } from "../models/user.model.js"
import {
    deleteMediaFromCloudinary,
    extractPublicIdFromUrl,
    uploadMedia
} from "../utils/cloudinary.js"
import { generateToken } from "../utils/generateToken.js"

/**
 * Create a new User Account
 * @route POST /api/v1/user/signup
 */
export const createUserAccount = catchAsync(async (req, res) => {
    const { name, email, password, role = "student" } = req.body

    const existingUser = await User.findOne({ email: email.toLowerCase() })
    if (existingUser) {
        throw new ApiError("User already exists with this email", 400)
    }

    const user = await User.create({
        name,
        email: email.toLowerCase(),
        password,
        role
    })

    // Update last active and generate token
    await user.updateLastActive()
    generateToken(res, user, "Account created successfully", 201)
})

/**
 * Authenticate User and get token
 * @route POST /api/v1/user/signin
 */
export const authenticateUser = catchAsync(async (req, res) => {
    const { email, password } = req.body

    const user = await User.findOne({ email: email.toLowerCase() }).select(
        "+password"
    )

    if (!user || !(await user.comparePassword(password))) {
        throw new ApiError("Invalid email or password", 401)
    }

    await user.updateLastActive()
    generateToken(res, user, `Welcome back ${user.name}`)
})

/**
 * Sign out user and clear cookie
 * @route POST /api/v1/user/signout
 */
export const signOutUser = catchAsync(async (_, res) => {
    res.cookie("token", "", { maxAge: 0 })

    res.status(200).json({
        success: true,
        message: "Signed out successfully"
    })
})

/**
 * Get current user profile
 * @route GET /api/v1/user/profile
 */
export const getCurrentUserProfile = catchAsync(async (req, res) => {
    const user = await User.findById(req.id)
        .populate({
            path: "enrolledCourses.course",
            select: "title description thumbnail"
        })
        .populate({
            path: "createdCourses",
            select: "title thumbnail enrolledStudents"
        })

    if (!user) {
        throw new ApiError("User not found", 404)
    }

    res.status(200).json({
        success: true,
        data: {
            ...user.toJSON(),
            totalEnrolledCourses: user.totalEnrolledCourses
        }
    })
})

/**
 * Update user profile
 * @route PATCH /api/v1/user/profile
 */
export const updateUserProfile = catchAsync(async (req, res) => {
    const { name, email, bio } = req.body

    const updateData = {}
    if (name !== undefined) updateData.name = name
    if (email !== undefined) updateData.email = email.toLowerCase()
    if (bio !== undefined) updateData.bio = bio

    if (req.file) {
        const avatarResult = await uploadMedia(req.file.path)
        updateData.avatar = avatarResult?.secure_url || req.file.path

        const user = await User.findById(req.id)
        if (user?.avatar && user.avatar !== "default-avatar.png") {
            const publicId = extractPublicIdFromUrl(user.avatar)
            if (publicId) {
                await deleteMediaFromCloudinary(publicId).catch(() => {})
            }
        }
    }

    const updatedUser = await User.findByIdAndUpdate(req.id, updateData, {
        new: true,
        runValidators: true
    })

    if (!updatedUser) {
        throw new ApiError("User not found", 404)
    }

    res.status(200).json({
        success: true,
        message: "Profile updated successfully",
        data: updatedUser
    })
})

/**
 * Change user password
 * @route PATCH /api/v1/user/change-password
 */
export const changeUserPassword = catchAsync(async (req, res) => {
    const { currentPassword, newPassword } = req.body

    const user = await User.findById(req.id).select("+password")
    if (!user) {
        throw new ApiError("User not found", 404)
    }

    const isMatch = await user.comparePassword(currentPassword)
    if (!isMatch) {
        throw new ApiError("Current password is incorrect", 401)
    }

    user.password = newPassword
    await user.save()

    res.status(200).json({
        success: true,
        message: "Password changed successfully"
    })
})

/**
 * Delete user account
 * @route DELETE /api/v1/user/account
 */
export const deleteUserAccount = catchAsync(async (req, res) => {
    const user = await User.findById(req.id)
    if (!user) {
        throw new ApiError("User not found", 404)
    }

    if (user.avatar && user.avatar !== "default-avatar.png") {
        const publicId = extractPublicIdFromUrl(user.avatar)
        if (publicId) {
            await deleteMediaFromCloudinary(publicId).catch(() => {})
        }
    }

    await CourseProgress.deleteMany({ user: req.id })
    await Course.updateMany(
        { enrolledStudents: req.id },
        { $pull: { enrolledStudents: req.id } }
    )

    await User.findByIdAndDelete(req.id)

    res.cookie("token", "", { maxAge: 0 })

    res.status(200).json({
        success: true,
        message: "Account deleted successfully"
    })
})
