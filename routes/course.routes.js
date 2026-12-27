import express from "express"
import {
    addLectureToCourse,
    createNewCourse,
    getCourseDetails,
    getCourseLectures,
    getMyCreatedCourses,
    getPublishedCourses,
    searchCourses,
    updateCourseDetails
} from "../controllers/course.controller.js"
import { isAuthenticated, restrictTo } from "../middlewares/auth.middleware.js"
import {
    commonValidations,
    validate
} from "../middlewares/validation.middleware.js"
import upload from "../utils/multer.js"

const router = express.Router()

// Public routes
router.get("/published", validate(commonValidations.pagination), getPublishedCourses)
router.get("/search", validate(commonValidations.pagination), searchCourses)

// Protected instructor routes
router
    .route("/")
    .get(isAuthenticated, restrictTo("instructor", "admin"), getMyCreatedCourses)
    .post(
        isAuthenticated,
        restrictTo("instructor", "admin"),
        upload.single("thumbnail"),
        createNewCourse
    )

router
    .route("/c/:courseId")
    .get(
        isAuthenticated,
        validate([commonValidations.objectId("courseId")]),
        getCourseDetails
    )
    .patch(
        isAuthenticated,
        restrictTo("instructor", "admin"),
        validate([commonValidations.objectId("courseId")]),
        upload.single("thumbnail"),
        updateCourseDetails
    )

router
    .route("/c/:courseId/lectures")
    .get(
        isAuthenticated,
        validate([commonValidations.objectId("courseId")]),
        getCourseLectures
    )
    .post(
        isAuthenticated,
        restrictTo("instructor", "admin"),
        validate([commonValidations.objectId("courseId")]),
        upload.single("video"),
        addLectureToCourse
    )

export default router
