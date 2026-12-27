import express from "express"
import { ApiError, catchAsync } from "../middlewares/error.middleware.js"
import { uploadMedia } from "../utils/cloudinary.js"
import upload from "../utils/multer.js"

const router = express.Router()

router.post(
    "/upload-video",
    upload.single("file"),
    catchAsync(async (req, res) => {
        if (!req.file) {
            throw new ApiError("No file provided", 400)
        }

        const result = await uploadMedia(req.file.path)

        res.status(200).json({
            success: true,
            message: "File uploaded successfully",
            data: result
        })
    })
)

export default router
