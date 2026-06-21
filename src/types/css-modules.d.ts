// Allow TypeScript to import CSS Modules (used by web-only components)
declare module '*.module.css' {
  const classes: { readonly [key: string]: string };
  export default classes;
}
