const secret = process.env.SECRET_KEY
if (!secret) {
    throw new Error(
        "SECRET_KEY environment variable is required. Please set it in your .env file or environment variables.",
    )
}

export const JWT_SECRET: string = secret
