import express from "express"
import {
    getUserCourseProgress,
    markCourseAsCompleted,
    resetCourseProgress,
    updateLectureProgress
} from "../controllers/progress.controller.js"
import { isAuthenticated } from "../middlewares/auth.middleware.js"
import {
    commonValidations,
    validate
} from "../middlewares/validation.middleware.js"

const router = express.Router()

router.get(
    "/:courseId",
    isAuthenticated,
    validate([commonValidations.objectId("courseId")]),
    getUserCourseProgress
)

router.patch(
    "/:courseId/lectures/:lectureId",
    isAuthenticated,
    validate([
        commonValidations.objectId("courseId"),
        commonValidations.objectId("lectureId")
    ]),
    updateLectureProgress
)

router.patch(
    "/:courseId/complete",
    isAuthenticated,
    validate([commonValidations.objectId("courseId")]),
    markCourseAsCompleted
)

router.patch(
    "/:courseId/reset",
    isAuthenticated,
    validate([commonValidations.objectId("courseId")]),
    resetCourseProgress
)

export default router
