import { trpc } from 'src/trpc/server';

import { loginProcedure } from './login';
import { logoutProcedure } from './logout';
import { refreshProcedure } from './refresh';

export const sessionsRouter = trpc.router({
  login: loginProcedure(),
  refresh: refreshProcedure(),
  logout: logoutProcedure(),
});
