
import mongoose from 'mongoose'

const MAX_RETRIES = 3
const RETRY_INTERVAL = 5000

class DatabaseConnection {
    constructor() {
        this.retryCount = 0
        this.isConnected = false
        this.isConnecting = false

        mongoose.set('strictQuery', true)

        mongoose.connection.on('connected', () => {
            console.log('✅ MongoDB connected successfully')
            this.isConnected = true
        })

        mongoose.connection.on('error', (err) => {
            console.error('❌ MongoDB connection error:', err.message)
            this.isConnected = false
        })

        mongoose.connection.on('disconnected', () => {
            console.log('⚠️ MongoDB disconnected')
            this.isConnected = false
        })

        process.on('SIGTERM', this.handleAppTermination.bind(this))
        process.on('SIGINT', this.handleAppTermination.bind(this))
    }

    async connect() {
        if (this.isConnecting) {
            return
        }

        if (mongoose.connection.readyState === 1) {
            return
        }

        this.isConnecting = true

        try {
            if (!process.env.MONGO_URI) {
                throw new Error('MongoDB URI is not defined in environment variables')
            }

            if (process.env.NODE_ENV === 'development') {
                mongoose.set('debug', true)
            }

            while (this.retryCount < MAX_RETRIES) {
                try {
                    await mongoose.connect(process.env.MONGO_URI, {
                        maxPoolSize: 10,
                        serverSelectionTimeoutMS: 5000,
                        socketTimeoutMS: 45000,
                        family: 4
                    })

                    this.isConnected = true
                    this.retryCount = 0

                    return
                } catch (error) {
                    this.retryCount++

                    console.error('Failed to connect to MongoDB:', error.message)

                    if (this.retryCount < MAX_RETRIES) {
                        console.log(
                            `Retrying connection... Attempt ${this.retryCount} of ${MAX_RETRIES}`
                        )

                        await new Promise(resolve =>
                            setTimeout(resolve, RETRY_INTERVAL)
                        )
                    }
                }
            }

            console.error(
                `Failed to connect to MongoDB after ${MAX_RETRIES} attempts`
            )

            process.exit(1)
        } finally {
            this.isConnecting = false
        }
    }

    async handleAppTermination() {
        try {
            await mongoose.connection.close()

            console.log('MongoDB connection closed through app termination')

            process.exit(0)
        } catch (err) {
            console.error('Error during database disconnection:', err.message)
            process.exit(1)
        }
    }

    getConnectionStatus() {
        return {
            isConnected: this.isConnected,
            readyState: mongoose.connection.readyState,
            host: mongoose.connection.host,
            name: mongoose.connection.name
        }
    }
}

const dbConnection = new DatabaseConnection()

export default dbConnection.connect.bind(dbConnection)

export const getDBStatus = dbConnection.getConnectionStatus.bind(dbConnection)
