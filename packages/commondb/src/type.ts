import {z} from "zod"

export const userSchema = z.object({
    name: z.string().min(3).max(255),
    email: z.string().email(),
    password: z.string().min(6).max(255),
    role: z.enum(["ADMIN", "USER"]).default("USER"),
    createdAt: z.date().default(new Date()),
    updatedAt: z.date().default(new Date()),
})

export let siginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6).max(255),
})

export let recordSchema = z.object({
    amount: z.number().positive(),
    type: z.enum(["INCOME", "EXPENSE"]),
    category: z.string().min(3).max(255),
    date: z.date().default(new Date()),
    note: z.string().optional(),
    userId: z.string().uuid(),
}) 

