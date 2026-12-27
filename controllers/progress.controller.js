import { ApiError, catchAsync } from "../middlewares/error.middleware.js"
import { Course } from "../models/course.model.js"
import { CourseProgress } from "../models/courseProgress.js"


export const getUserCourseProgress = catchAsync(async (req, res) => {
    const { courseId } = req.params
    const userId = req.id

    const course = await Course.findById(courseId).populate({
        path: "lectures",
        options: { sort: { order: 1 } }
    })

    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    const courseProgress = await CourseProgress.findOne({
        user: userId,
        course: courseId
    })

    if (!courseProgress) {
        return res.status(200).json({
            success: true,
            data: {
                courseDetails: course,
                progress: [],
                completed: false,
                completionPercentage: 0
            }
        })
    }

    res.status(200).json({
        success: true,
        data: {
            courseDetails: course,
            progress: courseProgress.lectureProgress,
            completed: courseProgress.isCompleted,
            completionPercentage: courseProgress.completionPercentage,
            lastAccessed: courseProgress.lastAccessed
        }
    })
})


export const updateLectureProgress = catchAsync(async (req, res) => {
    const { courseId, lectureId } = req.params
    const userId = req.id
    const { isCompleted = true, watchTime } = req.body

    const course = await Course.findById(courseId)
    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    let courseProgress = await CourseProgress.findOne({
        user: userId,
        course: courseId
    })

    if (!courseProgress) {
        courseProgress = new CourseProgress({
            user: userId,
            course: courseId,
            lectureProgress: []
        })
    }

    const lectureIndex = courseProgress.lectureProgress.findIndex(
        (lp) => lp.lecture.toString() === lectureId
    )

    if (lectureIndex !== -1) {
        courseProgress.lectureProgress[lectureIndex].isCompleted =
            Boolean(isCompleted)
        if (watchTime !== undefined) {
            courseProgress.lectureProgress[lectureIndex].watchTime =
                Number(watchTime)
        }
        courseProgress.lectureProgress[lectureIndex].lastWatched = new Date()
    } else {
        courseProgress.lectureProgress.push({
            lecture: lectureId,
            isCompleted: Boolean(isCompleted),
            watchTime: watchTime !== undefined ? Number(watchTime) : 0,
            lastWatched: new Date()
        })
    }

    courseProgress._totalLectures = course.lectures.length
    courseProgress.lastAccessed = new Date()
    await courseProgress.save()

    res.status(200).json({
        success: true,
        message: "Lecture progress updated successfully",
        data: courseProgress
    })
})


export const markCourseAsCompleted = catchAsync(async (req, res) => {
    const { courseId } = req.params
    const userId = req.id

    const course = await Course.findById(courseId)
    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    let courseProgress = await CourseProgress.findOne({
        user: userId,
        course: courseId
    })

    if (!courseProgress) {
        courseProgress = new CourseProgress({
            user: userId,
            course: courseId,
            lectureProgress: []
        })
    }

    const existingMap = new Map(
        courseProgress.lectureProgress.map((lp) => [lp.lecture.toString(), lp])
    )

    courseProgress.lectureProgress = course.lectures.map((lectureId) => {
        const existing = existingMap.get(lectureId.toString())
        return {
            lecture: lectureId,
            isCompleted: true,
            watchTime: existing?.watchTime || 0,
            lastWatched: new Date()
        }
    })

    courseProgress._totalLectures = course.lectures.length
    courseProgress.lastAccessed = new Date()
    await courseProgress.save()

    res.status(200).json({
        success: true,
        message: "Course marked as completed",
        data: courseProgress
    })
})


export const resetCourseProgress = catchAsync(async (req, res) => {
    const { courseId } = req.params
    const userId = req.id

    const course = await Course.findById(courseId)
    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    let courseProgress = await CourseProgress.findOne({
        user: userId,
        course: courseId
    })

    if (!courseProgress) {
        courseProgress = new CourseProgress({
            user: userId,
            course: courseId,
            lectureProgress: []
        })
    } else {
        courseProgress.lectureProgress = courseProgress.lectureProgress.map(
            (lp) => ({
                lecture: lp.lecture,
                isCompleted: false,
                watchTime: 0,
                lastWatched: lp.lastWatched
            })
        )
    }

    courseProgress._totalLectures = course.lectures.length
    courseProgress.lastAccessed = new Date()
    await courseProgress.save()

    res.status(200).json({
        success: true,
        message: "Course progress reset successfully",
        data: courseProgress
    })
})
