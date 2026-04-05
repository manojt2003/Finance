import type { NextFunction, Request, Response } from "express"
import jwt from "jsonwebtoken"
import { JWT_SECRET } from "@repo/common-backend"

function paramUserId(decoded: unknown): string | undefined {
    if (typeof decoded !== "object" || decoded === null) return undefined
    if (!("userId" in decoded)) return undefined
    const v = (decoded as { userId: unknown }).userId
    return typeof v === "string" ? v : undefined
}

export const userMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization

    if (!header) {
        res.status(401).json({ error: "You are not logged in" })
        return
    }

    const token = header.startsWith("Bearer ") ? header.slice(7) : header

    try {
        const decoded = jwt.verify(token, JWT_SECRET)
        const userId = paramUserId(decoded)

        if (userId) {
            req.userId = userId
            next()
        } else {
            res.status(401).json({ error: "Invalid token" })
        }
    } catch (e) {
        console.error(e)
        res.status(401).json({ error: "Invalid token" })
    }
}