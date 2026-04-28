import { app } from "./app.js";
import { env } from "./config/env.js";

import "./queue/workers/twitter.worker.js";
import "./queue/workers/linkedin.worker.js";
import "./queue/workers/instagram.worker.js";
import "./queue/workers/threads.worker.js";

import { dispatchScheduledPosts } from "./queue/scheduler.js";

app.listen(env.PORT, () => {
  console.log(`API listening on :${env.PORT}`);
  console.log("BullMQ workers started for all platforms");

  setInterval(async () => {
    try {
      await dispatchScheduledPosts();
    } catch (err) {
      console.error("Scheduler dispatch error:", err);
    }
  }, 60_000);
});
