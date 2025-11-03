import { PrismaClient, Role, UserStatus } from '@prisma/client'
import * as argon from 'argon2'

const prisma = new PrismaClient()

async function main() {
    console.log('🌱 Seeding...')

    const passwordAdmin = await argon.hash('admin')
    const passwordManager = await argon.hash('manager')
    const passwordVolunteer = await argon.hash('volunteer')

    // Upsert ensures idempotent seeding (runs safely multiple times)
    await prisma.user.upsert({
        where: { email: 'admin@example.com' },
        update: {},
        create: {
            name: 'admin',
            email: 'admin@example.com',
            hashed_password: passwordAdmin,
            role: Role.ADMIN,
            status: UserStatus.ACTIVE,
        },
    })

    await prisma.user.upsert({
        where: { email: 'manager@example.com' },
        update: {},
        create: {
            name: 'manager',
            email: 'manager@example.com',
            hashed_password: passwordManager,
            role: Role.EVENT_MANAGER,
            status: UserStatus.ACTIVE,
        },
    })

    await prisma.user.upsert({
        where: { email: 'volunteer@example.com' },
        update: {},
        create: {
            name: 'volunteer',
            email: 'volunteer@example.com',
            hashed_password: passwordVolunteer,
            role: Role.VOLUNTEER,
            status: UserStatus.ACTIVE,
        },
    })

    console.log('✅ Seeding completed.')
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
