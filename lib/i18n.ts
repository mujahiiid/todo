import type { Locale } from "@/lib/types";

const dictionaries = {
  en: {
    today: "Today", pages: "Pages", newPage: "New page", settings: "Settings", history: "History", statistics: "Statistics",
    thisWeek: "This week", complete: "Completed", missed: "Missed", pending: "Pending", addBlock: "Add block", emptyToday: "Nothing scheduled today.",
    noPages: "You don’t have any pages yet.", firstPage: "Create your first page", enableReminders: "Enable reminders so we can notify you when a task is due.",
    enable: "Enable", report: "Weekly report", edit: "Edit", duplicate: "Duplicate", delete: "Delete", language: "Language", timezone: "Timezone",
    weekStarts: "Week starts on", theme: "Theme", signOut: "Sign out", search: "Search routines…", currentWeek: "Current week", save: "Save",
    habitProgress: "Progress by habit", level: "Level", xpToNextLevel: "XP to next level", completedDays: "completed days", badges: "Badges", xpRule: "Each habit earns 10 XP once per completed day.", noHabitsYet: "Add a habit to start earning XP.", badgeUnlocked: "Unlocked", badgeLocked: "Keep going to unlock",
    accountSync: "Account & sync", checkingAccount: "Checking account…", signedInAs: "Signed in as", guestSession: "Guest session. Connect an email to sync habits across devices.", syncOn: "Your habits are syncing across devices.", localOnly: "Cloud sync is not configured.", noHabitsForAccount: "No habits are saved under this email yet. If your habits are on another device, connect from that device first.",
    badgeFirstDay: "First step", badgeSevenDay: "7-day streak", badgeThirtyDay: "30-day streak", badgeFiftyDays: "50 completed days",
  },
  ar: {
    today: "اليوم", pages: "الصفحات", newPage: "صفحة جديدة", settings: "الإعدادات", history: "السجل", statistics: "الإحصائيات",
    thisWeek: "هذا الأسبوع", complete: "مكتمل", missed: "فائت", pending: "قيد الانتظار", addBlock: "إضافة كتلة", emptyToday: "لا توجد مهام اليوم.",
    noPages: "ليس لديك صفحات بعد.", firstPage: "أنشئ صفحتك الأولى", enableReminders: "فعّل التذكيرات لنرسل لك إشعاراً عند موعد المهمة.",
    enable: "تفعيل", report: "تقرير أسبوعي", edit: "تعديل", duplicate: "نسخ", delete: "حذف", language: "اللغة", timezone: "المنطقة الزمنية",
    weekStarts: "بداية الأسبوع", theme: "المظهر", signOut: "تسجيل الخروج", search: "ابحث في الروتين…", currentWeek: "الأسبوع الحالي", save: "حفظ",
    habitProgress: "تقدم كل عادة", level: "المستوى", xpToNextLevel: "نقطة للمستوى التالي", completedDays: "يوم مكتمل", badges: "الشارات", xpRule: "كل عادة تكسب 10 نقاط مرة واحدة عن كل يوم مكتمل.", noHabitsYet: "أضف عادة لتبدأ في جمع النقاط.", badgeUnlocked: "تم فتحها", badgeLocked: "واصل التقدم لفتحها",
    accountSync: "الحساب والمزامنة", checkingAccount: "جارٍ التحقق من الحساب…", signedInAs: "تم تسجيل الدخول بالبريد", guestSession: "جلسة زائر. اربط بريدًا لمزامنة العادات بين أجهزتك.", syncOn: "عاداتك تتزامن بين أجهزتك.", localOnly: "مزامنة السحابة غير مُعدة.", noHabitsForAccount: "لا توجد عادات محفوظة لهذا البريد بعد. إذا كانت عاداتك على جهاز آخر، اربط الحساب من ذلك الجهاز أولًا.",
    badgeFirstDay: "الخطوة الأولى", badgeSevenDay: "ستريك 7 أيام", badgeThirtyDay: "ستريك 30 يومًا", badgeFiftyDays: "50 يومًا مكتملًا",
  },
} as const;

export function dictionary(locale: Locale) { return dictionaries[locale]; }
