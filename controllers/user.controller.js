import { ApiError, catchAsync } from '../middlewares/error.middleware.js'
import { User } from '../models/user.model.js'
import { generateToken } from '../utils/generateToken.js'
import { deleteMediaFromImageKit, uploadMedia } from "../utils/imageKit.js"


/**
 * Create a new User Account
 * @route POST /api/v1/users/signup
 */
export const createUserAccount = catchAsync(async (req, res) => {
    const { name, email, password, role = 'student' } = req.body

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
    generateToken(res, user._id, "Account created successfully")
})


/**
 * Authenticate User and get token
 * @route POST /api/v1/users/signin
 */
export const authenticateUser = catchAsync(async (req, res) => {
    const { email, password } = req.body

    const user = await User.findOne({ email: email.toLowerCase() }).select("+password")

    if (!user || !(await user.comparePassword(password))) {
        throw new ApiError("Invalid email or password", 401)
    }

    await user.updateLastActive()
    generateToken(res, user._id, `Welcome back ${user.name}`)
})


/**
 * Sign out user and clear cookie
 * @route POST /api/v1/users/signout
 */
export const signOutUser = catchAsync(async (_, res) => {
    res.cookie("token", "", { maxAge: 0 })

    res
        .status(200)
        .json({
            success: true,
            message: "Signed out successfully"
        })
})


/**
 * Get current user profile
 * @route GET /api/v1/users/profile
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
 * @route PATCH /api/v1/users/profile
 */
export const updateUserProfile = catchAsync(async (req, res) => {
    const { name, email, bio } = req.body

    const updateData = { name, email: email?.toLowerCase(), bio }

    if (req.file) {
        const avatarResult = await uploadMedia(req.file.path)
        updateData.avatar = avatarResult?.secure_url || req.file.path

        const user = await User.findById(req.id)
        if (user.avatar && user.avatar !== "default-avatar.png") {
            await deleteMediaFromImageKit(user.avatar)
        }
    }

    const updatedUser = await User.findByIdAndUpdate(req.id, updateData, {
        new: true,
        runValidators: true
    })

    if (!updatedUser) {
        throw new ApiError("User not found", 404)
    }

    res
        .status(200)
        .json({
            success: true,
            message: "Profile updated successfully",
            data: updatedUser
        })
})
