import type { Message } from "@db/schema";
import type { Doodle } from "@lib/doodle";

const drawPicture = async (doodle: Doodle, name: string) => {
  try {
    // Only loaded when it's needed, because it slows down cold starts.
    const { renderDoodle } = await import("@lib/doodle-picture");
    return (await renderDoodle(doodle, name)).toString("base64");
  } catch (error) {
    // The notification is still useful without its picture.
    console.warn("Failed to draw the doodle's picture:", error);
  }
};

export const notifyWebhook = async (message: Message, doodle?: Doodle) => {
  if (!process.env.WEBHOOK_URL || !process.env.WEBHOOK_TOKEN) {
    throw new Error(
      "WEBHOOK_URL and WEBHOOK_TOKEN must be set in the environment variables.",
    );
  }

  // JSON leaves this out when it's undefined, as the workflow expects.
  const doodlePicture = doodle && (await drawPicture(doodle, message.name));

  try {
    const response = await fetch(process.env.WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Token": process.env.WEBHOOK_TOKEN,
      },
      body: JSON.stringify({ ...message, doodlePicture }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Webhook returned ${response.status}: ${errorText}`);
    }

    return response.json();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Webhook notification failed:", errorMessage);
    throw error;
  }
};
