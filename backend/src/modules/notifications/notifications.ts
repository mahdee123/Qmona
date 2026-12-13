import { Schema, model, Types } from "mongoose";
import { Router } from "express";
import { currentUser, requireInquiryManager } from "../../middleware/auth.js";
import { logger } from "../../lib/logger.js";

export const NOTIFICATION_TYPES = ["new_lead", "lead_status", "traffic_alert"] as const;

interface NotificationAttrs {
  type: (typeof NOTIFICATION_TYPES)[number];
  title: string;
  link: string;
  key?: string;
  read_by: Types.ObjectId[];
  created_at: Date;
}

const schema = new Schema<NotificationAttrs>({
  type: { type: String, enum: NOTIFICATION_TYPES, required: true },
  title: { type: String, required: true },
  link: { type: String, default: "" },
  // Set only for alerts that must be raised once (for example one traffic alert per day).
  key: { type: String, unique: true, sparse: true },
  read_by: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
  created_at: { type: Date, default: Date.now, index: true },
});

export const Notification = model<NotificationAttrs>("Notification", schema);

/** Returns true when created. A failure never breaks the action that triggered it. */
export async function notify(input: Pick<NotificationAttrs, "type" | "title"> & { link?: string; key?: string }): Promise<boolean> {
  try {
    await Notification.create(input);
    return true;
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) logger.warn("notification failed", { message: err instanceof Error ? err.message : String(err) });
    return false;
  }
}

export function notificationRoutes(manage: Router) {
  const router = Router();
  router.use(requireInquiryManager);

  router.get("/", async (req, res) => {
    const me = new Types.ObjectId(currentUser(req).id);
    const [docs, unread] = await Promise.all([
      Notification.find().sort({ created_at: -1 }).limit(30).lean(),
      Notification.countDocuments({ read_by: { $ne: me } }),
    ]);
    res.json({
      unread,
      results: docs.map((n) => ({ id: String(n._id), type: n.type, title: n.title, link: n.link, created_at: n.created_at, is_read: n.read_by.some((u) => u.equals(me)) })),
    });
  });

  router.post("/read", async (req, res) => {
    const me = new Types.ObjectId(currentUser(req).id);
    await Notification.updateMany({ read_by: { $ne: me } }, { $addToSet: { read_by: me } });
    res.json({ detail: "Marked as read." });
  });

  manage.use("/notifications", router);
}
