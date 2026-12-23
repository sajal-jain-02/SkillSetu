import "dotenv/config";
import { PrismaClient } from "@prisma/client";

async function main() {
  const emailArg = process.argv[2]?.trim().toLowerCase();
  if (!emailArg) {
    console.error("Usage: npm run admin:promote --workspace=server -- <email>");
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({
      where: { email: emailArg },
      select: { id: true, email: true, role: true, name: true },
    });

    if (!user) {
      console.error(
        `[admin:promote] No user found with email "${emailArg}". Sign in once in the app first so JIT user sync creates the row.`
      );
      process.exitCode = 1;
      return;
    }

    if (user.role === "ADMIN") {
      console.log(`[admin:promote] "${user.email}" is already ADMIN.`);
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { role: "ADMIN" },
    });

    console.log(
      `[admin:promote] Promoted "${user.email}" (${user.name}) from ${user.role} to ADMIN. Refresh the app to see the Admin link in the sidebar.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("[admin:promote] Failed:", err);
  process.exitCode = 1;
});
