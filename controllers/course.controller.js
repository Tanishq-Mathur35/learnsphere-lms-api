import { ApiError, catchAsync } from "../middlewares/error.middleware.js"
import { Course } from "../models/course.model.js"
import { Lecture } from "../models/lecture.model.js"
import { User } from "../models/user.model.js"
import {
    deleteMediaFromCloudinary,
    extractPublicIdFromUrl,
    uploadMedia
} from "../utils/cloudinary.js"


export const createNewCourse = catchAsync(async (req, res) => {
    const { title, subtitle, description, category, level, price, isPublished } =
        req.body

    if (!title || !category || price === undefined) {
        throw new ApiError("Title, category, and price are required", 400)
    }

    if (!req.file && !req.body.thumbnail) {
        throw new ApiError("Course thumbnail is required", 400)
    }

    let thumbnailUrl = req.body.thumbnail
    if (req.file) {
        const uploadedThumbnail = await uploadMedia(req.file.path)
        thumbnailUrl = uploadedThumbnail?.secure_url
    }

    const course = await Course.create({
        title,
        subtitle,
        description,
        category,
        level: level || "beginner",
        price: Number(price),
        thumbnail: thumbnailUrl,
        instructor: req.id,
        isPublished: isPublished === true || isPublished === "true"
    })

    await User.findByIdAndUpdate(req.id, {
        $addToSet: { createdCourses: course._id }
    })

    res.status(201).json({
        success: true,
        message: "Course created successfully",
        data: course
    })
})


export const getPublishedCourses = catchAsync(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10))
    const skip = (page - 1) * limit

    const [courses, total] = await Promise.all([
        Course.find({ isPublished: true })
            .populate({
                path: "instructor",
                select: "name avatar"
            })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        Course.countDocuments({ isPublished: true })
    ])

    res.status(200).json({
        success: true,
        data: courses,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    })
})


export const searchCourses = catchAsync(async (req, res) => {
    const {
        query = "",
        categories = "",
        category = "",
        level = "",
        sortByPrice = ""
    } = req.query

    const page = Math.max(1, parseInt(req.query.page, 10) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10))
    const skip = (page - 1) * limit

    const searchCriteria = {
        isPublished: true
    }

    if (query) {
        searchCriteria.$or = [
            { title: { $regex: query, $options: "i" } },
            { subtitle: { $regex: query, $options: "i" } },
            { description: { $regex: query, $options: "i" } },
            { category: { $regex: query, $options: "i" } }
        ]
    }

    const categoryList = categories
        ? categories.split(",").map((c) => c.trim()).filter(Boolean)
        : category
            ? [category.trim()]
            : []

    if (categoryList.length > 0) {
        searchCriteria.category = {
            $in: categoryList.map((c) => new RegExp(`^${c}$`, "i"))
        }
    }

    if (level) {
        searchCriteria.level = level.toLowerCase()
    }

    const sortOptions = {}
    if (sortByPrice === "low") {
        sortOptions.price = 1
    } else if (sortByPrice === "high") {
        sortOptions.price = -1
    } else {
        sortOptions.createdAt = -1
    }

    const [courses, total] = await Promise.all([
        Course.find(searchCriteria)
            .populate({
                path: "instructor",
                select: "name avatar"
            })
            .sort(sortOptions)
            .skip(skip)
            .limit(limit),
        Course.countDocuments(searchCriteria)
    ])

    res.status(200).json({
        success: true,
        data: courses,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    })
})


export const getMyCreatedCourses = catchAsync(async (req, res) => {
    const courses = await Course.find({ instructor: req.id })
        .populate("lectures")
        .sort({ createdAt: -1 })

    res.status(200).json({
        success: true,
        data: courses
    })
})


export const updateCourseDetails = catchAsync(async (req, res) => {
    const { courseId } = req.params
    const { title, subtitle, description, category, level, price, isPublished } =
        req.body

    const course = await Course.findById(courseId)
    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    if (
        course.instructor.toString() !== req.id.toString() &&
        req.user.role !== "admin"
    ) {
        throw new ApiError("Not authorized to update this course", 403)
    }

    if (title !== undefined) course.title = title
    if (subtitle !== undefined) course.subtitle = subtitle
    if (description !== undefined) course.description = description
    if (category !== undefined) course.category = category
    if (level !== undefined) course.level = level
    if (price !== undefined) course.price = Number(price)
    if (isPublished !== undefined) {
        course.isPublished = isPublished === true || isPublished === "true"
    }

    if (req.file) {
        const oldPublicId = extractPublicIdFromUrl(course.thumbnail)
        if (oldPublicId) {
            await deleteMediaFromCloudinary(oldPublicId).catch(() => { })
        }
        const uploadedThumbnail = await uploadMedia(req.file.path)
        course.thumbnail = uploadedThumbnail?.secure_url
    }

    await course.save()

    res.status(200).json({
        success: true,
        message: "Course updated successfully",
        data: course
    })
})


export const getCourseDetails = catchAsync(async (req, res) => {
    const { courseId } = req.params

    const course = await Course.findById(courseId)
        .populate({
            path: "instructor",
            select: "name avatar bio"
        })
        .populate({
            path: "lectures",
            options: { sort: { order: 1 } }
        })

    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    res.status(200).json({
        success: true,
        data: course
    })
})


export const addLectureToCourse = catchAsync(async (req, res) => {
    const { courseId } = req.params
    const { title, description, isPreview, order } = req.body

    if (!title) {
        throw new ApiError("Lecture title is required", 400)
    }

    const course = await Course.findById(courseId)
    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    if (
        course.instructor.toString() !== req.id.toString() &&
        req.user.role !== "admin"
    ) {
        throw new ApiError("Not authorized to add lectures to this course", 403)
    }

    if (!req.file) {
        throw new ApiError("Lecture video file is required", 400)
    }

    const uploadedVideo = await uploadMedia(req.file.path)

    const lecture = await Lecture.create({
        title,
        description,
        videoUrl: uploadedVideo.secure_url,
        publicId: uploadedVideo.public_id,
        duration: uploadedVideo.duration || 0,
        isPreview: isPreview === true || isPreview === "true",
        order: order ? Number(order) : course.lectures.length + 1
    })

    course.lectures.push(lecture._id)
    course.totalDuration = (course.totalDuration || 0) + (lecture.duration || 0)
    await course.save()

    res.status(201).json({
        success: true,
        message: "Lecture added successfully",
        data: lecture
    })
})


export const getCourseLectures = catchAsync(async (req, res) => {
    const { courseId } = req.params

    const course = await Course.findById(courseId).populate({
        path: "lectures",
        options: { sort: { order: 1 } }
    })

    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    res.status(200).json({
        success: true,
        data: course.lectures
    })
})
