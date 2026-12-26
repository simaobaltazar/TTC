const { PrismaClient } = require('@prisma/client');

// A passwordHash nunca sai da base de dados, a não ser que se peça (no login)
const prisma = new PrismaClient({ omit: { user: { passwordHash: true } } });

module.exports = { prisma };
