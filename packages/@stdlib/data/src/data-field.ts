/* eslint-disable @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name */
import type { DataAbstraction } from './data-abstraction';

export interface DataAuthParams {
  dataAbstraction: DataAbstraction<any, any>;
  userId: string | undefined;
  suffix: string;
}

export interface DataField<T = any> {
  dontCache?: boolean;
  cacheLocally?: boolean;
  notifyUpdates?: boolean;

  userGettable?: (params: DataAuthParams) => boolean | Promise<boolean>;
  userSettable?: (params: DataAuthParams) => boolean | Promise<boolean>;

  columns?: Extract<keyof T, string>[];

  get?: (params: {
    model?: T;

    suffix: string;

    dataAbstraction: DataAbstraction<any, any>;
  }) => any | Promise<any>;
  set?: (params: {
    model: T;

    suffix: string;
    value: unknown;
  }) => any;
}
