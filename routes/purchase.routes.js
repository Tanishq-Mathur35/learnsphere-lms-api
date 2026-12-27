import express from "express"
import {
    getCoursePurchaseStatus,
    getPurchasedCourses,
    initiateStripeCheckout
} from "../controllers/purchase.controller.js"
import { isAuthenticated } from "../middlewares/auth.middleware.js"
import {
    commonValidations,
    validate
} from "../middlewares/validation.middleware.js"

const router = express.Router()

router.post(
    "/checkout/create-checkout-session",
    isAuthenticated,
    initiateStripeCheckout
)

router.get(
    "/course/:courseId/detail-with-status",
    isAuthenticated,
    validate([commonValidations.objectId("courseId")]),
    getCoursePurchaseStatus
)

router.get("/", isAuthenticated, getPurchasedCourses)

export default router
