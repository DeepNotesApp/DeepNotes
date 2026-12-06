// Modules without types.
// The server ones are only reached through the server's source, for its types.
declare module 'pg';
declare module '@deepnotes/simple-lru-cache';
declare module 'assets/*' {
  const url: string;
  export default url;
}
