import Stripe from "stripe"
import { ApiError, catchAsync } from "../middlewares/error.middleware.js"
import { Course } from "../models/course.model.js"
import { CoursePurchase } from "../models/coursePurchase.model.js"
import { User } from "../models/user.model.js"

const getStripeInstance = () => {
    if (!process.env.STRIPE_SECRET_KEY) {
        throw new ApiError("Stripe secret key is not configured", 500)
    }
    return new Stripe(process.env.STRIPE_SECRET_KEY)
}

const enrollUserInCourse = async (userId, courseId) => {
    await Promise.all([
        Course.findByIdAndUpdate(courseId, {
            $addToSet: { enrolledStudents: userId }
        }),
        User.updateOne(
            { _id: userId, "enrolledCourses.course": { $ne: courseId } },
            { $push: { enrolledCourses: { course: courseId } } }
        )
    ])
}


export const initiateStripeCheckout = catchAsync(async (req, res) => {
    const userId = req.id
    const { courseId } = req.body

    if (!courseId) {
        throw new ApiError("Course ID is required", 400)
    }

    const course = await Course.findById(courseId)
    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    const existingPurchase = await CoursePurchase.findOne({
        course: courseId,
        user: userId,
        status: "completed"
    })
    if (existingPurchase) {
        throw new ApiError("You have already purchased this course", 400)
    }

    const stripe = getStripeInstance()
    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173"

    const newPurchase = new CoursePurchase({
        course: courseId,
        user: userId,
        amount: course.price,
        currency: "USD",
        status: "pending",
        paymentMethod: "stripe"
    })

    const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
            {
                price_data: {
                    currency: "usd",
                    product_data: {
                        name: course.title,
                        images: course.thumbnail ? [course.thumbnail] : []
                    },
                    unit_amount: Math.round(course.price * 100)
                },
                quantity: 1
            }
        ],
        mode: "payment",
        success_url: `${clientUrl}/course-progress/${courseId}`,
        cancel_url: `${clientUrl}/course-detail/${courseId}`,
        metadata: {
            courseId: courseId.toString(),
            userId: userId.toString()
        }
    })

    if (!session.url) {
        throw new ApiError("Failed to create Stripe checkout session", 400)
    }

    newPurchase.paymentId = session.id
    await newPurchase.save()

    res.status(200).json({
        success: true,
        url: session.url,
        sessionId: session.id
    })
})


export const handleStripeWebhook = async (req, res) => {
    const sig = req.headers["stripe-signature"]
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

    if (!sig || !webhookSecret) {
        return res
            .status(400)
            .json({ message: "Missing Stripe signature or webhook secret" })
    }

    let event
    try {
        const stripe = getStripeInstance()
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret)
    } catch (error) {
        console.error("Stripe webhook signature error:", error.message)
        return res.status(400).send(`Webhook Error: ${error.message}`)
    }

    if (event.type === "checkout.session.completed") {
        try {
            const session = event.data.object

            const purchase = await CoursePurchase.findOne({
                paymentId: session.id
            })

            if (!purchase) {
                return res
                    .status(404)
                    .json({ message: "Purchase record not found" })
            }

            if (session.amount_total) {
                purchase.amount = session.amount_total / 100
            }
            purchase.status = "completed"
            await purchase.save()

            await enrollUserInCourse(purchase.user, purchase.course)
        } catch (error) {
            console.error("Error handling Stripe webhook:", error)
            return res.status(500).json({ message: "Internal Server Error" })
        }
    }

    res.status(200).json({ received: true })
}


export const getCoursePurchaseStatus = catchAsync(async (req, res) => {
    const { courseId } = req.params
    const userId = req.id

    const course = await Course.findById(courseId)
        .populate({ path: "instructor", select: "name avatar bio" })
        .populate({ path: "lectures", options: { sort: { order: 1 } } })

    if (!course) {
        throw new ApiError("Course not found", 404)
    }

    const purchased = await CoursePurchase.findOne({
        user: userId,
        course: courseId,
        status: "completed"
    })

    res.status(200).json({
        success: true,
        course,
        purchased: Boolean(purchased)
    })
})


export const getPurchasedCourses = catchAsync(async (req, res) => {
    const purchasedCourses = await CoursePurchase.find({
        user: req.id,
        status: "completed"
    })
        .populate({
            path: "course",
            populate: {
                path: "instructor",
                select: "name avatar"
            }
        })
        .sort({ createdAt: -1 })

    res.status(200).json({
        success: true,
        purchasedCourses: purchasedCourses || []
    })
})
