import { v2 as cloudinary } from "cloudinary"
import dotenv from "dotenv"
import fs from "fs/promises"

dotenv.config({})

cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.API_KEY,
    api_secret: process.env.API_SECRET
})

export const uploadMedia = async (filePath) => {
    try {
        const uploadResponse = await cloudinary.uploader.upload(filePath, {
            resource_type: "auto"
        })
        return uploadResponse
    } catch (error) {
        console.error("Cloudinary upload error:", error)
        throw error
    } finally {
        if (filePath) {
            await fs.unlink(filePath).catch(() => {})
        }
    }
}

export const deleteMediaFromCloudinary = async (
    publicId,
    resourceType = "image"
) => {
    try {
        if (!publicId) return null
        return await cloudinary.uploader.destroy(publicId, {
            resource_type: resourceType
        })
    } catch (error) {
        console.error("Cloudinary delete error:", error)
        throw error
    }
}

export const deleteVideoFromCloudinary = async (publicId) => {
    return deleteMediaFromCloudinary(publicId, "video")
}

export const extractPublicIdFromUrl = (url) => {
    if (!url || !url.includes("cloudinary.com")) return null
    const parts = url.split("/")
    const lastPart = parts[parts.length - 1]
    return lastPart ? lastPart.split(".")[0] : null
}
