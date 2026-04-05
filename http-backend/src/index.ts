import express from "express"
import { recordSchema, siginSchema, userSchema } from "@repo/commondb"
import { prisma } from "@repo/db"
import jwt from "jsonwebtoken"
import { JWT_SECRET } from "@repo/common-backend"
import { userMiddleware } from "./middleware"

function routeParamId(param: string | string[] | undefined): string | undefined {
    if (param === undefined) return undefined
    return typeof param === "string" ? param : param[0]
}

let port = 3000
let app = express()
app.use(express.json())

app.post("/api/v1/signup", async (req, res) => {
    let parseData = userSchema.safeParse(req.body)
    if(!parseData.success) {
        res.status(400).json({ error: "Invalid input data" })
        return
    }

    try{
        let user = await prisma.user.create({
            data: {
                name: parseData.data.name,
                password: parseData.data.password,
                email: parseData.data.email,
                role: parseData.data.role === "ADMIN" ? "ADMIN" : "VIEWER",
            },
        })
        res.status(201).json({ userId: user.id })
    } catch(error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
})

app.post("/api/v1/signin", async (req, res) => {
    let parseData = siginSchema.safeParse(req.body)
    if(!parseData.success) {
        res.status(400).json({ error: "Invalid input data" })
        return
    }

    try {
        let exitUser = await prisma.user.findFirst({
            where:{
                email: parseData.data.email,
                password: parseData.data.password
            }
        })
        
        if(!exitUser) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        let token = jwt.sign({
            userId: exitUser.id 
        }, JWT_SECRET)
        res.status(200).json({ token })
    } catch (e) {
        console.error(e)
        res.status(500).json({ error: "Internal server error" })
    }
})


app.get("/api/v1/user", userMiddleware, async (req, res) => {
    const userId = req.userId
    if (!userId) {
        res.status(401).json({ error: "Not authorized" })
        return
    }

    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
        })

        if (!user) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        res.status(200).json({ user })
    } catch (e) {
        console.error(e)
        res.status(500).json({ error: "Internal server error" })
    }
})

// Record endpoints
app.post("/api/v1/records", userMiddleware, async (req, res) => {
    let parseData = recordSchema.safeParse(req.body)
    if(!parseData.success) {
        res.status(400).json({ error: "Invalid input data" })
        return
    }

    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        let record = await prisma.record.create({
            data: {
                amount: parseData.data.amount,
                type: parseData.data.type,
                category: parseData.data.category,
                date: parseData.data.date,
                note: parseData.data.note,
                userId: userId
            }
        })

        res.status(201).json({ record })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
})

app.get("/api/v1/records", userMiddleware, async (req, res) => {
    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        let records = await prisma.record.findMany({
            where: {
                userId: userId
            },
            orderBy: {
                date: "desc"
            }
        })

        res.status(200).json({ records })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
})

app.put("/api/v1/records/:id", userMiddleware, async (req, res) => {
    let parseData = recordSchema.safeParse(req.body)
    if(!parseData.success) {
        res.status(400).json({ error: "Invalid input data" })
        return
    }

    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        const recordId = routeParamId(req.params.id)
        if (!recordId) {
            res.status(400).json({ error: "Invalid record id" })
            return
        }

        const existing = await prisma.record.findFirst({
            where: { id: recordId, userId },
        })
        if (!existing) {
            res.status(404).json({ error: "Record not found" })
            return
        }

        let record = await prisma.record.update({
            where: { id: recordId },
            data: {
                amount: parseData.data.amount,
                type: parseData.data.type,
                category: parseData.data.category,
                date: parseData.data.date,
                note: parseData.data.note
            }
        })

        res.status(200).json({ record })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
})

app.delete("/api/v1/records/:id", userMiddleware, async (req, res) => {
    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        const recordId = routeParamId(req.params.id)
        if (!recordId) {
            res.status(400).json({ error: "Invalid record id" })
            return
        }

        const existing = await prisma.record.findFirst({
            where: { id: recordId, userId },
        })
        if (!existing) {
            res.status(404).json({ error: "Record not found" })
            return
        }

        await prisma.record.delete({
            where: { id: recordId },
        })

        res.status(200).json({ message: "Record deleted successfully" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
})

// Dashboard endpoints
app.get("/api/v1/dashboard/summary", userMiddleware, async (req, res) => {
    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        const byType = await prisma.record.groupBy({
            by: ["type"],
            where: { userId },
            _sum: { amount: true },
        })

        let income = 0
        let expense = 0
        for (const row of byType) {
            const sum = row._sum.amount ?? 0
            if (row.type === "INCOME") income += sum
            else if (row.type === "EXPENSE") expense += sum
        }

        res.status(200).json({
            income,
            expense,
            net: income - expense,
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
})

app.get("/api/v1/dashboard/category-summary", userMiddleware, async (req, res) => {
    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        let categorySummary = await prisma.record.groupBy({
            by: ['category', 'type'],
            where: {
                userId: userId
            },
            _sum: {
                amount: true
            },
            orderBy: {
                category: "asc"
            }
        })

        res.status(200).json({ categorySummary })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
})

app.get("/api/v1/dashboard/trends", userMiddleware, async (req, res) => {
    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ error: "Not authorized" })
            return
        }

        let thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

        let trends = await prisma.record.findMany({
            where: {
                userId: userId,
                date: {
                    gte: thirtyDaysAgo
                }
            },
            select: {
                date: true,
                amount: true,
                type: true
            },
            orderBy: {
                date: "asc"
            }
        })

        res.status(200).json({ trends })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
})

app.listen(port, () => {
    console.log(`Server is running on localhost:${port}`);
    
})
