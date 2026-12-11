import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = global as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const max = Number(process.env.DATABASE_POOL_SIZE);
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: Number.isInteger(max) && max > 0 ? max : 10,
    connectionTimeoutMillis: 5000,
  });
  return new PrismaClient({ adapter });
}

const prisma = globalForPrisma.prisma ?? createPrismaClient();

globalForPrisma.prisma = prisma;

export default prisma;
