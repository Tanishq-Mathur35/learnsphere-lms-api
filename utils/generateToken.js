import jwt from "jsonwebtoken"

export const generateToken = (res, user, message, statusCode = 200) => {
    const userId = user?._id || user
    const secret = process.env.JWT_SECRET || process.env.SECRET_KEY

    const token = jwt.sign({ userId }, secret, {
        expiresIn: "1d"
    })

    const userResponse =
        user && typeof user.toObject === "function"
            ? user.toObject()
            : user && typeof user === "object"
              ? { ...user }
              : user

    if (userResponse && typeof userResponse === "object") {
        delete userResponse.password
    }

    const options = {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        maxAge: 24 * 60 * 60 * 1000 // 1 day
    }

    return res
        .status(statusCode)
        .cookie("token", token, options)
        .json({
            success: true,
            message,
            user: userResponse
        })
}
