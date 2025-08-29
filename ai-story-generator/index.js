import api, { route } from "@forge/api";
import { run as resolverRun } from "./resolver.js";

// Handle backend requests for UI Kit 2
export const run = async (event, context) => {
  // Route all requests to the resolver
  return await resolverRun(event, context);
};
