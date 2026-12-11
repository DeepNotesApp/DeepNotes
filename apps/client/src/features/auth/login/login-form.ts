import type { InjectionKey, Ref } from 'vue';

export type LoginStep = 'standard' | 'authenticator' | 'recovery';

/** What the steps of logging in share */
export interface LoginForm {
  step: Ref<LoginStep>;
  email: Ref<string>;
  password: Ref<string>;
  rememberSession: Ref<boolean>;
}

export const loginFormKey: InjectionKey<LoginForm> = Symbol('login-form');
