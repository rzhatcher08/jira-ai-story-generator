import api, { route } from "@forge/api";
import { run as resolverRun } from "./resolver.js";

// Serve the Custom UI
export const run = async (event, context) => {
  // If this is a backend request (has action), route to resolver
  if (event?.payload?.action) {
    return await resolverRun(event, context);
  }
  
  // Otherwise, serve the Custom UI
  return {
    body: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>AI Story Generator</title>
        </head>
        <body>
          <div id="root"></div>
          <script type="module" src="/static/dist/assets/index-d077face.js"></script>
        </body>
      </html>
    `,
    headers: {
      "Content-Type": "text/html"
    }
  };
};

export async function handler(event, context) {
  // This function will handle the backend logic
  // For now, it just returns the UI
  return {
    body: "AI Story Generator is working!"
  };
}
