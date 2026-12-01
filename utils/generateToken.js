import jwt from "jsonwebtoken"


const options = {
    httpOnly: true,
    sameSite: "strict",
    maxAge: 24 * 60 * 60 * 1000 // 1 day
}


export const generateToken = (res, user, message) => {
    const token = jwt.sign({ userId: user._id }, process.env.SECRET_KEY, {
        expiresIn: "1d"
    })

    return res
        .status(200)
        .cookie("token", token, options)
        .json({
            success: true,
            message,
            user
        })
}
