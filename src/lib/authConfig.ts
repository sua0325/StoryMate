export function localDevelopmentAuth() {
  return process.env.NODE_ENV === "development" && process.env.STORYMATE_LOCAL_DEV_AUTH === "1";
}
