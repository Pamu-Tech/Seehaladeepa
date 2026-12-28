/** Path the site is served under, for example "/seehaladeepa". Empty when it has its own address. */
export function readBasePath(value) {
  if (!value || value === "/") return "";
  if (!/^(\/[a-z0-9-]+)+$/.test(value)) throw new Error(`BASE_PATH must look like "/seehaladeepa", not "${value}"`);
  return value;
}
