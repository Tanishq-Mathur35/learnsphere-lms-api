import express from 'express'
import { authenticateUser, createUserAccount, getCurrentUserProfile, signOutUser, updateUserProfile } from '../controllers/user.controller.js'
import { isAuthenticated } from '../middlewares/auth.middleware.js'
import upload from '../utils/multer.js'

const router = express.Router()


// Auth Routes
router.post("/signup", createUserAccount)
router.post("/signin", authenticateUser)
router.post("/signout", signOutUser)


// Profile Routes
router.get("/profile", isAuthenticated, getCurrentUserProfile)
router.patch("/profile", isAuthenticated, upload.single("avatar"), updateUserProfile)

export default router
