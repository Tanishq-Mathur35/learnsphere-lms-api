import express from "express"
import {
    authenticateUser,
    changeUserPassword,
    createUserAccount,
    deleteUserAccount,
    getCurrentUserProfile,
    signOutUser,
    updateUserProfile
} from "../controllers/user.controller.js"
import { isAuthenticated } from "../middlewares/auth.middleware.js"
import {
    validateChangePassword,
    validateSignin,
    validateSignUp
} from "../middlewares/validation.middleware.js"
import upload from "../utils/multer.js"

const router = express.Router()

// Auth Routes
router.post("/signup", validateSignUp, createUserAccount)
router.post("/signin", validateSignin, authenticateUser)
router.post("/signout", signOutUser)

// Profile & Account Routes
router.get("/profile", isAuthenticated, getCurrentUserProfile)
router.patch(
    "/profile",
    isAuthenticated,
    upload.single("avatar"),
    updateUserProfile
)
router.patch(
    "/change-password",
    isAuthenticated,
    validateChangePassword,
    changeUserPassword
)
router.delete("/account", isAuthenticated, deleteUserAccount)

export default router
