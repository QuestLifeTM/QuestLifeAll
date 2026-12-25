import { AdminPermission, adminPermissions } from "@/types/content";

export const defaultAdminPermissions: AdminPermission[] = ["quests.view_published", "inbox.view", "profile.manage"];
export const grantableAdminPermissions = adminPermissions.filter(
  (permission) => permission !== "admins.manage" && permission !== "quests.review_publish",
);
export const permissionLabels: Record<AdminPermission, string> = {
  "content.delete": "Delete content",
  "admins.manage": "Manage admins",
  "inbox.view": "Inbox",
  "profile.manage": "Profile",
  "quests.create_draft": "Create drafts",
  "quests.review_publish": "Review and publish",
  "quests.submit_review": "Submit for review",
  "quests.view_all": "View all quests",
  "quests.view_published": "View published",
};
export const permissionDescriptions: Record<AdminPermission, string> = {
  "content.delete": "Delete adventure packs and scheduled featured batches.",
  "admins.manage": "Invite admins and manage their access to dashboard tools.",
  "inbox.view": "Review admin notifications and publication decisions.",
  "profile.manage": "Update the admin's own display name and password.",
  "quests.create_draft": "Create new quest drafts for the content library.",
  "quests.review_publish": "Review submitted quests and publish approved work.",
  "quests.submit_review": "Send draft quests to the review queue.",
  "quests.view_all": "View the complete quest library, including drafts and archived work.",
  "quests.view_published": "Browse the live quests available in the mobile app.",
};
