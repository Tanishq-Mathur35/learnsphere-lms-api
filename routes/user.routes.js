import express from 'express'
import { authenticateUser, createUserAccount, getCurrentUserProfile, signOutUser, updateUserProfile } from '../controllers/user.controller.js'
import { isAuthenticated } from '../middlewares/auth.middleware.js'
import { validateSignin, validateSignUp } from '../middlewares/validation.middleware.js'
import upload from '../utils/multer.js'

const router = express.Router()


// Auth Routes
router.post("/signup", validateSignUp, createUserAccount)
router.post("/signin", validateSignin, authenticateUser)
router.post("/signout", signOutUser)


// Profile Routes
router.get("/profile", isAuthenticated, getCurrentUserProfile)
router.patch("/profile", isAuthenticated, upload.single("avatar"), updateUserProfile)

export default router
