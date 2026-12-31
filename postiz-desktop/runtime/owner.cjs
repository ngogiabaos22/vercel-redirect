// Prints the account the desktop app signs in to, as {"id","email"} or null:
// the first one of this database. Run in the server folder.
// usage: node owner.cjs [new email address]
require('./title.cjs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { PrismaClient } = createRequire(path.join(process.cwd(), 'schema.prisma'))('@prisma/client');

(async () => {
  const prisma = new PrismaClient();
  const [, , newEmail] = process.argv;
  const user = await prisma.user.findFirst({
    where: { deletedAt: null },
    orderBy: [{ activated: 'desc' }, { createdAt: 'asc' }],
    select: { id: true, email: true, activated: true },
  });
  const changes = {
    // made while emails were switched on, which asks to confirm the address
    ...(user && !user.activated ? { activated: true } : {}),
    ...(user && newEmail && newEmail !== user.email ? { email: newEmail } : {}),
  };
  if (Object.keys(changes).length) {
    await prisma.user.update({ where: { id: user.id }, data: changes }).catch((error) => {
      // another account has this address
      if (error.code !== 'P2002') {
        throw error;
      }
      changes.email = undefined;
    });
  }
  console.log(JSON.stringify(user && { id: user.id, email: changes.email || user.email }));
  await prisma.$disconnect();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
