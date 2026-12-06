import { required } from '@stdlib/misc';
import { once } from 'lodash';

/**
 * A database model, loaded the first time it is asked for. `load` must keep
 * the `process.env.CLIENT ? null : await import(...)` form: the bundler drops
 * the import from the client that way. Only the server asks for a model.
 */
export function serverModel<Model>(load: () => Promise<Model | null>) {
  return once(async () =>
    required(await load(), 'a database model: only the server has them'),
  );
}
