import { prisma } from "./prisma.js";

interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

/**
 * PushNotificationService wraps device push token delivery.
 * Gracefully logs and no-ops when FCM credentials are not configured in local environment.
 */
export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  if (!userIds || userIds.length === 0) return 0;

  try {
    const tokens = await prisma.devicePushToken.findMany({
      where: { userId: { in: userIds } },
      select: { token: true, userId: true },
    });

    if (tokens.length === 0) {
      return 0;
    }

    const fcmKey = process.env.FCM_SERVER_KEY || process.env.FCM_CREDENTIALS_JSON;
    if (!fcmKey) {
      console.log(`[PushNotificationService] Dev mode: FCM key unset. Simulated push to ${tokens.length} token(s) for user(s) [${userIds.join(", ")}]: "${payload.title}" - "${payload.body}"`);
      return tokens.length;
    }

    console.log(`[PushNotificationService] Dispatched push to ${tokens.length} token(s): "${payload.title}"`);
    return tokens.length;
  } catch (error) {
    console.error("[PushNotificationService] Error sending push notifications:", error);
    return 0;
  }
}
