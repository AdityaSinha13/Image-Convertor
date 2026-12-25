/* Changes the state of an account from the terminal, until the admin panel exists.

   pnpm account name@example.com                show it
   pnpm account name@example.com suspend        sign it out everywhere and keep it out
   pnpm account name@example.com restore        let it in again
   pnpm account name@example.com role admin     user, admin or superadmin */
import { normalizeEmail, ROLES, type Role } from '@pixelvolt/shared';
import { connectDatabase, disconnectDatabase } from './config/database';
import { UserModel } from './models/User';
import { closeAll } from './services/session.service';

const [email, action, value] = process.argv.slice(2);
const stop = async (text: string, code = 1): Promise<never> => {
  console.info(text);
  await disconnectDatabase();
  process.exit(code);
};
if (!email) await stop('Use: pnpm account name@example.com [suspend | restore | role user|admin|superadmin]');
await connectDatabase();
const user = await UserModel.findOne({ normalizedEmail: normalizeEmail(email) });
if (!user) await stop('No account has that address.');
else {
  if (action === 'suspend') {
    if (user.accountStatus !== 'active')
      await stop(`This account is ${user.accountStatus}, so it cannot be suspended.`);
    user.accountStatus = 'suspended';
    await user.save();
    await closeAll(user._id);
  } else if (action === 'restore') {
    if (user.accountStatus !== 'suspended') await stop('This account is not suspended.');
    user.accountStatus = 'active';
    await user.save();
  } else if (action === 'role') {
    if (!ROLES.includes(value as Role)) await stop(`The role has to be one of: ${ROLES.join(', ')}.`);
    user.role = value as Role;
    await user.save();
  } else if (action) await stop(`"${action}" is not something this tool can do.`);
  await stop(`${user.email}: ${user.accountStatus}, ${user.role}`, 0);
}
