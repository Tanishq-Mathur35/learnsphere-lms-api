import ImageKit from "@imagekit/nodejs"
import dotenv from "dotenv"

dotenv.config({})


const imageKit = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT
})


export const uploadMedia = async (file) => {
    try {
        const uploadResponse = await imageKit.files.upload({
            file,
            fileName: `upload-${Date.now()}`,
        })

        return uploadResponse
    }
    catch (error) {
        console.error("ImageKit upload error:", error)
        throw error
    }
}


export const deleteMediaFromImageKit = async (fileId) => {
    try {
        await imageKit.files.delete(fileId)
    }
    catch (error) {
        console.error("ImageKit delete error:", error)
        throw error
    }
}
