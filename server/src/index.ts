import { createApp } from "./app.js";
import { topUpSlots } from "./services/slot-topup.js";

const port = Number(process.env.PORT ?? 3000);
// Bind to 0.0.0.0 so a phone on the LAN (Expo Go) can reach the server.
createApp().listen(port, "0.0.0.0", () => {
  console.log(`Haven server listening on http://0.0.0.0:${port}`);
});

// Slots are topped up on start and every 15 minutes, so there is always something to book.
const topUp = () => void topUpSlots().then((n) => n && console.log(`Added ${n} slots.`)).catch((e) => console.error("Slot top-up failed:", e));
topUp();
setInterval(topUp, 15 * 60_000).unref();
