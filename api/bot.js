export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("⚡ RAPTOR PAY Giveaway Bot Active");
  }

  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
  const adminId = process.env.ADMIN_ID || "5358005527";
  const botUsername = "raptorpayy_bot";

  const APP_URL = "https://raptorpay.vercel.app/";
  const FIREBASE_DB_URL = "https://quick-pay-3771c-default-rtdb.firebaseio.com";

  // Channel for subscriptions, activities, and user messages
  const SUBSCRIPTION_CHANNEL_ID = process.env.SUBSCRIPTION_CHANNEL_ID || "@raptorpayy";
  const SUBSCRIPTION_CHANNEL_INVITE = "https://t.me/raptorpayy";

  const ACTIVITY_CHANNEL_ID = process.env.ACTIVITY_CHANNEL_ID || "@raptorpayy";
  const ACTIVITY_CHANNEL_URL = process.env.ACTIVITY_CHANNEL_URL || "https://t.me/raptorpayy";

  const USER_MESSAGE_LOG_CHANNEL_ID = process.env.USER_MESSAGE_LOG_CHANNEL_ID || "@raptorpayy";

  const OFFER_VALID_TEXT = "⏳ Offer Valid Till January 2027 Only (Expires After Jan 2027)";
  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

  const CHANNELS = [
    {
      name: "RaptorPay Main Channel",
      chatId: "@raptorpay",
      url: "https://t.me/raptorpay",
      verifyCheck: true
    },
    {
      name: "RaptorPay History Channel",
      chatId: "@raptorpayy",
      url: "https://t.me/+QyUcMHb-LOgzYjBl",
      verifyCheck: false
    }
  ];

  const PLANS = {
    p49: {
      key: "p49",
      tier: 1,
      title: "Bronze (₹49 / 30 days)",
      pointsRequired: 9,
      code: "RP-BRONZE-30D",
      benefits: [
        "1 Month (30 Days) Validity",
        "Monthly Payment Links & Higher Wallet Limit",
        "Lower Commission & Faster Payouts"
      ]
    },
    p99: {
      key: "p99",
      tier: 2,
      title: "Silver (₹99 / 30 days)",
      pointsRequired: 12,
      code: "RP-SILVER-30D",
      benefits: [
        "1 Month (30 Days) Validity",
        "Higher Monthly Links & Wallet Limit",
        "Reduced Commission & Extra Pay Themes"
      ]
    },
    p199: {
      key: "p199",
      tier: 3,
      title: "Gold (₹199 / 30 days)",
      pointsRequired: 30,
      code: "RP-GOLD-199-50U",
      benefits: [
        "1 Month (30 Days) Validity",
        "First 50 Users Special Offer",
        "Expanded Limits, Low Commission & Store Access"
      ]
    },
    p399: {
      key: "p399",
      tier: 4,
      title: "Developer (₹399 / 30 days)",
      pointsRequired: 50,
      code: "RP-DEV-399-VIP",
      benefits: [
        "1 Month (30 Days) Validity",
        "Top-Tier Limits & Priority Features",
        "Full Access & Wallet Credit Boost"
      ]
    },
    p499: {
      key: "p499",
      tier: 5,
      title: "Unlimited (₹499 / 30 days)",
      pointsRequired: 100,
      code: "RP-UNLIMITED-499",
      benefits: [
        "1 Month (30 Days) Validity",
        "Unlimited Links, Wallet Limit & Withdrawals",
        "0% Commission & All Premium Features"
      ]
    }
  };

  const escapeHtml = (val) =>
    String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const formatPts = (num) => {
    const n = Number(num || 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, "");
  };

  const isEmailInput = (rawInput) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(rawInput || "").trim());

  const toDbKey = (rawInput) => {
    const cleaned = String(rawInput || "").trim().toLowerCase();
    if (cleaned.includes("@")) {
      return cleaned.replace(/[^a-z0-9]/g, "_");
    }
    return String(rawInput || "").trim();
  };

  const maskUidOrEmail = (rawInput) => {
    const s = String(rawInput || "").trim();
    if (!s) return "N/A";
    if (s.includes("@")) {
      const [local, domain] = s.split("@");
      const start = local.slice(0, Math.min(2, local.length));
      const end = local.length > 2 ? local.slice(-1) : "";
      return `${start}***${end}@${domain}`;
    }
    if (s.length <= 4) {
      return `${s[0]}***${s[s.length - 1] || ""}`;
    }
    return `${s.slice(0, 2)}***${s.slice(-2)}`;
  };

  const sanitizeIncomingTextForChannel = (rawText) => {
    const trimmed = String(rawText || "").trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("/")) return trimmed;
    if (trimmed.includes("@") || /^[a-zA-Z0-9_-]{5,}$/.test(trimmed)) {
      return maskUidOrEmail(trimmed);
    }
    return trimmed.slice(0, 300);
  };

  const rollRandomBonusUpTo50 = () => {
    const isLucky50 = Math.random() < 0.1;
    if (isLucky50) return 50;
    const pool = [5, 10, 15, 20, 25, 30, 35, 40];
    return pool[Math.floor(Math.random() * pool.length)];
  };

  globalThis.__raptorGiveawayState = globalThis.__raptorGiveawayState || {
    users: {},
    verifiedUids: new Set(),
    boundEmailsByUser: {},
    boundUidsByUser: {}
  };
  const db = globalThis.__raptorGiveawayState;

  const getUser = (userId) => {
    const id = String(userId);
    if (!db.users[id]) {
      db.users[id] = {
        joinedDone: false,
        points: 0,
        uid: null,
        email: null,
        primaryId: null,
        dbKey: null,
        activePlanKey: null,
        activePlanTier: 0,
        planExpiresAt: 0,
        activeCode: null,
        bonusReceived: 0,
        claimedOnce: false,
        referredBy: null,
        referralRewarded: false,
        awaitingUid: false,
        lastBotMsgId: null,
        refTransactions: []
      };
    }
    return db.users[id];
  };

  const addRefTx = (user, label, deltaPoints, deltaBonus = 0) => {
    user.refTransactions = user.refTransactions || [];
    user.refTransactions.unshift({
      tag: "REF",
      label,
      deltaPoints,
      deltaBonus,
      at: new Date().toISOString().slice(0, 16).replace("T", " ")
    });
    if (user.refTransactions.length > 15) {
      user.refTransactions.length = 15;
    }
  };

  const isPlanExpired = (user) => {
    if (!user.activePlanKey || !user.planExpiresAt) return true;
    return Date.now() >= Number(user.planExpiresAt);
  };

  const getHighestAffordablePlan = (points) => {
    const p = Number(points || 0);
    if (p >= PLANS.p499.pointsRequired) return PLANS.p499;
    if (p >= PLANS.p399.pointsRequired) return PLANS.p399;
    if (p >= PLANS.p199.pointsRequired) return PLANS.p199;
    if (p >= PLANS.p99.pointsRequired) return PLANS.p99;
    if (p >= PLANS.p49.pointsRequired) return PLANS.p49;
    return null;
  };

  const evaluatePlanEligibility = (user, targetPlan) => {
    const p = Number(user.points || 0);
    const expired = isPlanExpired(user);
    const currentTier = expired ? 0 : Number(user.activePlanTier || 0);

    if (!expired && currentTier >= 5 && targetPlan.tier < 5) {
      return {
        allowed: false,
        reason: "You already have Unlimited (₹499) active. Lower plans or transfers to others are not allowed."
      };
    }

    if (!expired && user.activePlanKey === targetPlan.key) {
      const remDays = Math.max(1, Math.ceil((user.planExpiresAt - Date.now()) / (24 * 60 * 60 * 1000)));
      return {
        allowed: false,
        reason: `${targetPlan.title} is already active for this ID (${remDays}d left). Renewal is available after 30-day expiry.`
      };
    }

    if (!expired && targetPlan.tier < currentTier) {
      return {
        allowed: false,
        reason: "You can only upgrade to a higher plan than your active plan. Lower plans are not allowed."
      };
    }

    if (p < targetPlan.pointsRequired) {
      return {
        allowed: false,
        reason: `Need ${targetPlan.pointsRequired} points (you have ${formatPts(p)}).`
      };
    }

    return { allowed: true, reason: "" };
  };

  const tg = async (method, payload) => {
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      return await response.json();
    } catch (err) {
      console.error(`Telegram API Error (${method}):`, err);
      return { ok: false };
    }
  };

  const clearPreviousBotMessage = async (chatId, user, fallbackMsgId = null) => {
    const msgIdToDelete = user.lastBotMsgId || fallbackMsgId;
    if (chatId && msgIdToDelete) {
      await tg("deleteMessage", {
        chat_id: chatId,
        message_id: msgIdToDelete
      });
      user.lastBotMsgId = null;
    }
  };

  const sendFreshScreen = async (chatId, user, text, replyMarkup, triggerMsgId = null) => {
    await clearPreviousBotMessage(chatId, user, triggerMsgId);
    const res = await tg("sendMessage", {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      reply_markup: replyMarkup
    });
    if (res?.ok && res?.result?.message_id) {
      user.lastBotMsgId = res.result.message_id;
    }
    return res;
  };

  const checkBothChannels = async (userId) => {
    const missing = [];
    for (const ch of CHANNELS) {
      if (!ch.verifyCheck || !ch.chatId) continue;
      const resData = await tg("getChatMember", {
        chat_id: ch.chatId,
        user_id: userId
      });
      const status = resData?.result?.status;
      const isMember = ["creator", "administrator", "member", "restricted"].includes(status);
      if (!isMember) missing.push(ch);
    }
    return { ok: missing.length === 0, missing };
  };

  const isUidAlreadyUsed = async (rawInput) => {
    const dbKey = toDbKey(rawInput);
    const upper = dbKey.toUpperCase();
    if (db.verifiedUids.has(upper)) return true;

    if (FIREBASE_DB_URL) {
      const base = FIREBASE_DB_URL.replace(/\/+$/, "");
      const safeKey = encodeURIComponent(dbKey);
      try {
        const res = await fetch(`${base}/botGiveawayUsed/${safeKey}.json`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.verified) return true;
        }
      } catch {}
    }
    return false;
  };

  const PLAN_IDS = { p49: "bronze", p99: "silver", p199: "gold", p399: "developer", p499: "unlimited" };

  const syncToRaptorFirebase = async ({ rawInput, telegramId, planObj, bonusAmount }) => {
    if (!FIREBASE_DB_URL || !rawInput) return { ok: false, bonus: 0, dbKey: "" };
    const base = FIREBASE_DB_URL.replace(/\/+$/, "");
    const trimmed = String(rawInput).trim();
    const dbKey = toDbKey(trimmed);
    const safeKey = encodeURIComponent(dbKey);

    try {
      const rewardKey = `tg_${Date.now()}_${String(telegramId).replace(/[^0-9a-zA-Z_-]/g, "")}`;
      const rewardRes = await fetch(`${base}/botRewards/${safeKey}/${rewardKey}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(bonusAmount || 0),
          walletType: "bonus",
          kind: "bonus",
          planId: PLAN_IDS[planObj.key] || "",
          months: 1,
          note: `Giveaway Bot Bonus - ${planObj.title}`,
          source: "RaptorPay Giveaway Bot",
          telegramId: String(telegramId),
          input: trimmed,
          claimed: false,
          createdAt: Date.now()
        })
      });

      if (rewardRes.ok) {
        await fetch(`${base}/botGiveawayUsed/${safeKey}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            verified: true,
            telegramId: String(telegramId),
            planId: PLAN_IDS[planObj.key] || "",
            updatedAt: new Date().toISOString()
          })
        });
      }

      return { ok: rewardRes.ok, bonus: Number(bonusAmount || 0), dbKey };
    } catch (err) {
      console.error("Firebase Sync Error:", err);
      return { ok: false, bonus: 0, dbKey };
    }
  };

  // Posts incoming user messages to the designated channel
  const postUserMessageToChannel = async ({ from, rawText, contextLabel }) => {
    if (!USER_MESSAGE_LOG_CHANNEL_ID) return;
    const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || "User";
    const uname = from?.username ? `@${from.username}` : "No Username";
    const safeMsg = sanitizeIncomingTextForChannel(rawText);

    const msgLogText =
      `📩 <b>USER MESSAGE LOG</b>\n` +
      `━━━━━━━━━━━━━━━\n` +
      `👤 <b>User:</b> ${escapeHtml(fullName)} (${escapeHtml(uname)})\n` +
      `🆔 <b>TG ID:</b> <code>${escapeHtml(from?.id)}</code>\n` +
      `📌 <b>Type:</b> ${escapeHtml(contextLabel)}\n` +
      `💬 <b>Message:</b> <code>${escapeHtml(safeMsg)}</code>`;

    await tg("sendMessage", {
      chat_id: USER_MESSAGE_LOG_CHANNEL_ID,
      text: msgLogText,
      parse_mode: "HTML"
    });
  };

  // All subscriptions notification channel @raptorpayy (NO promo code)
  const postSubscriptionNotification = async ({ from, rawId, planTitle, statusText }) => {
    if (!SUBSCRIPTION_CHANNEL_ID) return;
    const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || "User";
    const uname = from?.username ? `@${from.username}` : "No Username";
    const maskedId = maskUidOrEmail(rawId);

    const subText =
      `👑 <b>SUBSCRIPTION ALERT</b>\n` +
      `━━━━━━━━━━━━━━━\n` +
      `👤 <b>User:</b> ${escapeHtml(fullName)} (${escapeHtml(uname)})\n` +
      `🆔 <b>TG ID:</b> <code>${escapeHtml(from?.id)}</code>\n` +
      `🔐 <b>ID / Email:</b> <code>${escapeHtml(maskedId)}</code>\n` +
      `💎 <b>Plan:</b> ${escapeHtml(planTitle)}\n` +
      `📌 <b>Status:</b> ${escapeHtml(statusText)}`;

    await tg("sendMessage", {
      chat_id: SUBSCRIPTION_CHANNEL_ID,
      text: subText,
      parse_mode: "HTML"
    });
  };

  // Activity Log (no promo code, masked UID/Email)
  const postActivityLog = async ({ from, rawId, membershipTitle, statusText }) => {
    const targetChat = ACTIVITY_CHANNEL_ID || adminId;
    if (!targetChat || targetChat === SUBSCRIPTION_CHANNEL_ID) return;

    const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || "User";
    const uname = from?.username ? `@${from.username}` : "No Username";
    const maskedId = maskUidOrEmail(rawId);

    const logText =
      `⚡ <b>RAPTOR PAY ACTIVITIES</b>\n` +
      `━━━━━━━━━━━━━━━\n` +
      `👤 <b>User:</b> ${escapeHtml(fullName)} (${escapeHtml(uname)})\n` +
      `🆔 <b>TG ID:</b> <code>${escapeHtml(from?.id)}</code>\n` +
      `🔐 <b>ID / Email:</b> <code>${escapeHtml(maskedId)}</code>\n` +
      `👑 <b>Plan:</b> ${escapeHtml(membershipTitle)}\n` +
      `📌 <b>Status:</b> ${escapeHtml(statusText)}`;

    await tg("sendMessage", {
      chat_id: targetChat,
      text: logText,
      parse_mode: "HTML"
    });
  };

  const joinGateKeyboard = {
    inline_keyboard: [
      ...CHANNELS.map((ch) => [{ text: `📢 ${ch.name}`, url: ch.url }]),
      [{ text: "✅ Verify & Unlock", callback_data: "verify_channels" }]
    ]
  };

  const mainMenuKeyboard = {
    inline_keyboard: [
      [
        { text: "🎁 Claim ID", callback_data: "claim_uid_start" },
        { text: "👑 Membership", callback_data: "plans_points" }
      ],
      [
        { text: "💰 Wallet", callback_data: "open_wallet" },
        { text: "🪪 Linked IDs", callback_data: "my_linked_ids" }
      ],
      [
        { text: "👥 Refer & Earn", callback_data: "refer_points" },
        { text: "❓ How It Works", callback_data: "how_it_works" }
      ],
      [
        { text: "💬 Support", callback_data: "contact_support" },
        { text: "🚀 Apply Now", url: APP_URL }
      ]
    ]
  };

  const membershipKeyboard = {
    inline_keyboard: [
      [
        { text: "Bronze ₹49 (9)", callback_data: "select_plan_p49" },
        { text: "Silver ₹99 (12)", callback_data: "select_plan_p99" }
      ],
      [
        { text: "Gold ₹199 (30)", callback_data: "select_plan_p199" },
        { text: "Dev ₹399 (50)", callback_data: "select_plan_p399" }
      ],
      [
        { text: "Unlimited ₹499 (100)", callback_data: "select_plan_p499" },
        { text: "🚀 Apply Now", url: APP_URL }
      ],
      [
        { text: "⬅️ Back", callback_data: "back_main" }
      ]
    ]
  };

  const backOnlyKeyboard = {
    inline_keyboard: [
      [{ text: "⬅️ Back", callback_data: "back_main" }]
    ]
  };

  const referKeyboard = {
    inline_keyboard: [
      [{ text: "🏆 Redeem Points", callback_data: "redeem_by_points" }],
      [{ text: "⬅️ Back", callback_data: "back_main" }]
    ]
  };

  const sendJoinGate = async (chatId, user, note = "", triggerMsgId = null) => {
    await sendFreshScreen(
      chatId,
      user,
      `⚡ <b>RAPTOR PAY GIVEAWAY</b>\n` +
        `━━━━━━━━━━━━━━━\n` +
        `${OFFER_VALID_TEXT}\n` +
        `${note ? `\n${escapeHtml(note)}\n` : "\n"}` +
        `1. Join required channels\n` +
        `2. Tap <b>Verify & Unlock</b>`,
      joinGateKeyboard,
      triggerMsgId
    );
  };

  const sendMainMenu = async (chatId, user, triggerMsgId = null) => {
    const boundInfo = user.primaryId ? `<code>${escapeHtml(user.primaryId)}</code>` : "Not Linked";
    await sendFreshScreen(
      chatId,
      user,
      `⚡ <b>RAPTOR PAY MENU</b>\n` +
        `━━━━━━━━━━━━━━━\n` +
        `${OFFER_VALID_TEXT}\n\n` +
        `⭐ <b>Points:</b> <code>${escapeHtml(formatPts(user.points))}</code>\n` +
        `🎁 <b>Bonus:</b> <code>₹${escapeHtml(formatPts(user.bonusReceived))}</code>\n` +
        `🔐 <b>Linked ID:</b> ${boundInfo}\n\n` +
        `Select an option below:`,
      mainMenuKeyboard,
      triggerMsgId
    );
  };

  const body = req.body || {};

  if (body.callback_query) {
    const cq = body.callback_query;
    const chatId = cq.message?.chat?.id;
    const cqMsgId = cq.message?.message_id;
    const userId = cq.from?.id;
    const data = cq.data;

    await tg("answerCallbackQuery", { callback_query_id: cq.id });
    if (!chatId || !userId) return res.status(200).json({ ok: true });

    const user = getUser(userId);

    if (data === "verify_channels") {
      const check = await checkBothChannels(userId);
      if (!check.ok) {
        await sendJoinGate(
          chatId,
          user,
          "⚠️ Channels not joined yet. Join first and tap Verify & Unlock.",
          cqMsgId
        );
        return res.status(200).json({ ok: true });
      }

      user.joinedDone = true;

      if (user.referredBy && !user.referralRewarded) {
        user.referralRewarded = true;
        const refUser = getUser(user.referredBy);
        refUser.points = Number((Number(refUser.points || 0) + 1).toFixed(2));
        addRefTx(refUser, `REF Join (${userId})`, +1, 0);
        await tg("sendMessage", {
          chat_id: user.referredBy,
          text:
            `🎉 <b>REF +1 Referral Point</b>\n` +
            `⭐ <b>Total Points:</b> <code>${escapeHtml(formatPts(refUser.points))}</code>`,
          parse_mode: "HTML"
        });
      }

      await sendMainMenu(chatId, user, cqMsgId);
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, user, "🔒 Join channels and verify first.", cqMsgId);
      return res.status(200).json({ ok: true });
    }

    if (data === "back_main") {
      user.awaitingUid = false;
      await sendMainMenu(chatId, user, cqMsgId);
      return res.status(200).json({ ok: true });
    }

    if (data === "my_linked_ids") {
      const linkedEmail = user.email || db.boundEmailsByUser[String(userId)] || "Not Added";
      const linkedUid = user.uid || db.boundUidsByUser[String(userId)] || "Not Added";

      await sendFreshScreen(
        chatId,
        user,
        `🪪 <b>YOUR LINKED EMAIL & UID</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `📧 <b>Email ID:</b> <code>${escapeHtml(linkedEmail)}</code>\n` +
          `🆔 <b>RaptorPay UID:</b> <code>${escapeHtml(linkedUid)}</code>\n\n` +
          `Only one Email ID and one UID can be added.`,
        backOnlyKeyboard,
        cqMsgId
      );
      return res.status(200).json({ ok: true });
    }

    if (data === "open_wallet") {
      const txLines =
        user.refTransactions && user.refTransactions.length
          ? user.refTransactions
              .slice(0, 8)
              .map(
                (t) =>
                  `• <code>REF</code> <code>${escapeHtml(t.at)}</code> — ${escapeHtml(t.label)} (${t.deltaPoints >= 0 ? `+${formatPts(t.deltaPoints)}` : formatPts(t.deltaPoints)} pts${t.deltaBonus ? `, +₹${formatPts(t.deltaBonus)} bonus` : ""})`
              )
              .join("\n")
          : "• <code>REF</code> No referral history yet.";

      await sendFreshScreen(
        chatId,
        user,
        `💰 <b>WALLET & REFERRING TRANSACTION HISTORY</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `⭐ <b>Points:</b> <code>${escapeHtml(formatPts(user.points))}</code>\n` +
          `🎁 <b>Bonus Balance:</b> <code>₹${escapeHtml(formatPts(user.bonusReceived))}</code>\n` +
          `🔐 <b>Bound ID:</b> <code>${escapeHtml(user.primaryId || "Not Linked")}</code>\n\n` +
          `📜 <b>Referring Transaction History (REF):</b>\n${txLines}`,
        backOnlyKeyboard,
        cqMsgId
      );
      return res.status(200).json({ ok: true });
    }

    if (data === "claim_uid_start") {
      if (user.claimedOnce && user.primaryId) {
        const currentPlan = user.activePlanKey ? PLANS[user.activePlanKey] : null;
        await sendFreshScreen(
          chatId,
          user,
          `✅ <b>ALREADY CLAIMED (ONE-TIME LIMIT)</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `🔐 <b>Bound ID:</b> <code>${escapeHtml(user.primaryId)}</code>\n` +
            `👑 <b>Plan:</b> ${escapeHtml(currentPlan ? currentPlan.title : "None (Need Points)")}\n` +
            `🎁 <b>Bonus:</b> <code>₹${escapeHtml(formatPts(user.bonusReceived))}</code>`,
          backOnlyKeyboard,
          cqMsgId
        );
        return res.status(200).json({ ok: true });
      }

      user.awaitingUid = true;
      await sendFreshScreen(
        chatId,
        user,
        `🎁 <b>BIND & CLAIM BONUS</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `${OFFER_VALID_TEXT}\n\n` +
          `Send your <b>RaptorPay UID</b> or <b>Email</b>.\n` +
          `• Only <b>1 Email & 1 UID</b> allowed\n` +
          `• One claim per user (no second claim)\n` +
          `• Unlocks <b>up to ₹50 Bonus</b>`,
        backOnlyKeyboard,
        cqMsgId
      );
    } else if (data === "refer_points") {
      const shareLink = `https://t.me/${botUsername}?start=${userId}`;
      const p = Number(user.points || 0);

      let nextGoalText = "9 pts = Bronze ₹49";
      if (p >= 100) nextGoalText = "Top plan Unlimited ₹499 unlocked";
      else if (p >= 50) nextGoalText = `100 pts = Unlimited ₹499 (${formatPts(100 - p)} left)`;
      else if (p >= 30) nextGoalText = `50 pts = Dev ₹399 (${formatPts(50 - p)} left)`;
      else if (p >= 12) nextGoalText = `30 pts = Gold ₹199 (${formatPts(30 - p)} left)`;
      else if (p >= 9) nextGoalText = `12 pts = Silver ₹99 (${formatPts(12 - p)} left)`;

      await sendFreshScreen(
        chatId,
        user,
        `👥 <b>REFER & EARN</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `⭐ <b>Points:</b> <code>${escapeHtml(formatPts(p))}</code>\n` +
          `🎯 <b>Next:</b> ${escapeHtml(nextGoalText)}\n\n` +
          `9 pts = Bronze ₹49\n` +
          `12 pts = Silver ₹99\n` +
          `30 pts = Gold ₹199\n` +
          `50 pts = Dev ₹399\n` +
          `100 pts = Unlimited ₹499\n\n` +
          `🔗 <b>Invite Link:</b>\n<code>${escapeHtml(shareLink)}</code>`,
        referKeyboard,
        cqMsgId
      );
    } else if (data === "redeem_by_points") {
      if (!user.primaryId) {
        user.awaitingUid = true;
        await sendFreshScreen(
          chatId,
          user,
          `⚠️ Bind your <b>RaptorPay UID</b> or <b>Email</b> first.`,
          backOnlyKeyboard,
          cqMsgId
        );
        return res.status(200).json({ ok: true });
      }

      const unlockedPlan = getHighestAffordablePlan(user.points);
      if (!unlockedPlan) {
        await sendFreshScreen(
          chatId,
          user,
          `🔒 <b>NOT ENOUGH POINTS</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `You have <code>${escapeHtml(formatPts(user.points))}</code> pts.\n` +
            `Need at least <b>9 pts</b> for Bronze ₹49.`,
          backOnlyKeyboard,
          cqMsgId
        );
        return res.status(200).json({ ok: true });
      }

      const elig = evaluatePlanEligibility(user, unlockedPlan);
      if (!elig.allowed) {
        await sendFreshScreen(
          chatId,
          user,
          `🔒 <b>CANNOT REDEEM</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `${escapeHtml(elig.reason)}`,
          backOnlyKeyboard,
          cqMsgId
        );
        return res.status(200).json({ ok: true });
      }

      user.activePlanKey = unlockedPlan.key;
      user.activePlanTier = unlockedPlan.tier;
      user.planExpiresAt = Date.now() + THIRTY_DAYS_MS;
      user.activeCode = unlockedPlan.code;
      addRefTx(user, `REF Plan Unlocked: ${unlockedPlan.title}`, 0, 0);

      const fbRes = await syncToRaptorFirebase({
        rawInput: user.primaryId,
        telegramId: userId,
        planObj: unlockedPlan,
        bonusAmount: 0
      });

      await postSubscriptionNotification({
        from: cq.from,
        rawId: user.primaryId,
        planTitle: unlockedPlan.title,
        statusText: `Unlocked (${formatPts(user.points)} pts) • ${fbRes.ok ? "Synced" : "Pending"}`
      });

      await postActivityLog({
        from: cq.from,
        rawId: user.primaryId,
        membershipTitle: unlockedPlan.title,
        statusText: `Redeemed (${formatPts(user.points)} pts) • ${fbRes.ok ? "Synced to App" : "Pending"}`
      });

      await sendFreshScreen(
        chatId,
        user,
        `🎉 <b>SUBSCRIPTION UNLOCKED</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `🔐 <b>Auto-Detected ID:</b> <code>${escapeHtml(user.primaryId)}</code>\n` +
          `👑 <b>Plan:</b> ${escapeHtml(unlockedPlan.title)}\n` +
          `🎟️ <b>Code:</b> <code>${escapeHtml(unlockedPlan.code)}</code>\n` +
          `📲 <b>App Status:</b> ${fbRes.ok ? "Sent to RaptorPay App" : "Queued"}`,
        backOnlyKeyboard,
        cqMsgId
      );
    } else if (data === "plans_points") {
      await sendFreshScreen(
        chatId,
        user,
        `👑 <b>MEMBERSHIP PLANS (30D)</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `${OFFER_VALID_TEXT}\n` +
          `Your Points: <code>${escapeHtml(formatPts(user.points))}</code>\n` +
          `Select a plan below:`,
        membershipKeyboard,
        cqMsgId
      );
    } else if (data?.startsWith("select_plan_")) {
      const planKey = data.replace("select_plan_", "");
      const selectedPlan = PLANS[planKey];
      if (!selectedPlan) {
        await sendFreshScreen(
          chatId,
          user,
          "⚠️ Invalid plan selected.",
          backOnlyKeyboard,
          cqMsgId
        );
        return res.status(200).json({ ok: true });
      }

      const elig = evaluatePlanEligibility(user, selectedPlan);
      if (!elig.allowed) {
        await sendFreshScreen(
          chatId,
          user,
          `🔒 <b>${escapeHtml(selectedPlan.title)} — LOCKED</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `${escapeHtml(elig.reason)}\n` +
            `✨ <b>Perks:</b> ${escapeHtml(selectedPlan.benefits.join(" • "))}`,
          backOnlyKeyboard,
          cqMsgId
        );
        return res.status(200).json({ ok: true });
      }

      if (!user.primaryId) {
        user.awaitingUid = true;
        await sendFreshScreen(
          chatId,
          user,
          `✅ <b>POINTS ELIGIBLE FOR ${escapeHtml(selectedPlan.title)}</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `Send your <b>RaptorPay UID</b> or <b>Email</b> once to bind and activate.`,
          backOnlyKeyboard,
          cqMsgId
        );
        return res.status(200).json({ ok: true });
      }

      user.activePlanKey = selectedPlan.key;
      user.activePlanTier = selectedPlan.tier;
      user.planExpiresAt = Date.now() + THIRTY_DAYS_MS;
      user.activeCode = selectedPlan.code;
      addRefTx(user, `REF Plan Activated: ${selectedPlan.title}`, 0, 0);

      const fbRes = await syncToRaptorFirebase({
        rawInput: user.primaryId,
        telegramId: userId,
        planObj: selectedPlan,
        bonusAmount: 0
      });

      await postSubscriptionNotification({
        from: cq.from,
        rawId: user.primaryId,
        planTitle: selectedPlan.title,
        statusText: `Activated (${formatPts(user.points)} pts) • ${fbRes.ok ? "Synced" : "Pending"}`
      });

      await postActivityLog({
        from: cq.from,
        rawId: user.primaryId,
        membershipTitle: selectedPlan.title,
        statusText: `Activated (${formatPts(user.points)} pts) • ${fbRes.ok ? "Synced to App" : "Pending"}`
      });

      await sendFreshScreen(
        chatId,
        user,
        `🎉 <b>SUBSCRIPTION ACTIVATED</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `🔐 <b>Auto-Detected ID:</b> <code>${escapeHtml(user.primaryId)}</code>\n` +
          `👑 <b>Plan:</b> ${escapeHtml(selectedPlan.title)}\n` +
          `🎟️ <b>Code:</b> <code>${escapeHtml(selectedPlan.code)}</code>\n` +
          `📲 <b>App Status:</b> ${fbRes.ok ? "Sent to RaptorPay App" : "Queued"}\n` +
          `✨ <b>Perks:</b> ${escapeHtml(selectedPlan.benefits.join(" • "))}`,
        backOnlyKeyboard,
        cqMsgId
      );
    } else if (data === "how_it_works") {
      await sendFreshScreen(
        chatId,
        user,
        `❓ <b>HOW IT WORKS & RULES</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `${OFFER_VALID_TEXT}\n\n` +
          `1. Join channels & verify\n` +
          `2. 1 Referral = 1 Pt (after join)\n` +
          `3. Bind 1 Email or UID (one-time claim, up to ₹50 bonus)\n` +
          `4. Points Required:\n` +
          `   9=Bronze | 12=Silver | 30=Gold\n` +
          `   50=Dev | 100=Unlimited\n` +
          `5. Plan & Renewal Rules:\n` +
          `   • Upgrade allowed with higher points\n` +
          `   • Unlimited (₹499) cannot downgrade or transfer to others\n` +
          `   • Same plan cannot repeat until 30-day expiry; renew next month with required points`,
        backOnlyKeyboard,
        cqMsgId
      );
    } else if (data === "contact_support") {
      await sendFreshScreen(
        chatId,
        user,
        `💬 <b>SUPPORT</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `Contact admin for help.\n` +
          `Subscription Channel: ${escapeHtml(SUBSCRIPTION_CHANNEL_INVITE)}`,
        backOnlyKeyboard,
        cqMsgId
      );
    }

    return res.status(200).json({ ok: true });
  }

  const msg = body.message;
  if (msg?.text) {
    const chatId = msg.chat.id;
    const msgId = msg.message_id;
    const userId = msg.from?.id;
    const text = msg.text.trim();
    const user = getUser(userId);

    const contextLabel = text.startsWith("/start")
      ? "/start Command"
      : user.awaitingUid
      ? "ID / Email Input"
      : "Chat Message";

    await postUserMessageToChannel({
      from: msg.from,
      rawText: text,
      contextLabel
    });

    if (text.startsWith("/start")) {
      const refId = text.split(/\s+/)[1];
      if (refId && String(refId) !== String(userId) && !user.referredBy) {
        user.referredBy = String(refId);
      }

      await sendJoinGate(
        chatId,
        user,
        `Welcome to RAPTOR PAY Giveaway!\n30D Plans: ₹49 | ₹99 | ₹199 | ₹399 | ₹499`,
        msgId
      );
      return res.status(200).json({ ok: true });
    }

    if (user.awaitingUid) {
      if (user.claimedOnce && user.primaryId) {
        user.awaitingUid = false;
        await sendFreshScreen(
          chatId,
          user,
          `⚠️ <b>ONE-TIME CLAIM ONLY</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `You already claimed with <code>${escapeHtml(user.primaryId)}</code>.\n` +
            `Second claim or new ID is not allowed.`,
          backOnlyKeyboard,
          msgId
        );
        return res.status(200).json({ ok: true });
      }

      const cleanInput = text.trim();
      const inputIsEmail = isEmailInput(cleanInput);

      if (inputIsEmail && db.boundEmailsByUser[String(userId)]) {
        user.awaitingUid = false;
        await sendFreshScreen(
          chatId,
          user,
          `⚠️ Only <b>one Email ID</b> can be linked to this bot.`,
          backOnlyKeyboard,
          msgId
        );
        return res.status(200).json({ ok: true });
      }
      if (!inputIsEmail && db.boundUidsByUser[String(userId)]) {
        user.awaitingUid = false;
        await sendFreshScreen(
          chatId,
          user,
          `⚠️ Only <b>one UID</b> can be linked to this bot.`,
          backOnlyKeyboard,
          msgId
        );
        return res.status(200).json({ ok: true });
      }

      const alreadyUsed = await isUidAlreadyUsed(cleanInput);
      if (alreadyUsed) {
        await sendFreshScreen(
          chatId,
          user,
          `⚠️ <b>ALREADY USED</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `<code>${escapeHtml(cleanInput)}</code> is already used. Try another ID/Email.`,
          backOnlyKeyboard,
          msgId
        );
        return res.status(200).json({ ok: true });
      }

      const bonusAmount = rollRandomBonusUpTo50();
      const dbKey = toDbKey(cleanInput);
      db.verifiedUids.add(dbKey.toUpperCase());

      if (inputIsEmail) {
        user.email = cleanInput;
        db.boundEmailsByUser[String(userId)] = cleanInput;
      } else {
        user.uid = cleanInput;
        db.boundUidsByUser[String(userId)] = cleanInput;
      }

      user.primaryId = cleanInput;
      user.dbKey = dbKey;
      user.bonusReceived = bonusAmount;
      user.claimedOnce = true;
      user.awaitingUid = false;

      const eligiblePlan = getHighestAffordablePlan(user.points);
      if (eligiblePlan) {
        user.activePlanKey = eligiblePlan.key;
        user.activePlanTier = eligiblePlan.tier;
        user.planExpiresAt = Date.now() + THIRTY_DAYS_MS;
        user.activeCode = eligiblePlan.code;
      }

      addRefTx(user, "REF ID Bound & Bonus", 0, bonusAmount);

      const fbSync = await syncToRaptorFirebase({
        rawInput: cleanInput,
        telegramId: userId,
        planObj: eligiblePlan || { key: "bonus_only", title: "Bonus Only" },
        bonusAmount
      });

      if (eligiblePlan) {
        await postSubscriptionNotification({
          from: msg.from,
          rawId: cleanInput,
          planTitle: eligiblePlan.title,
          statusText: `Activated on Claim • ${fbSync.ok ? "Synced" : "Pending"}`
        });
      }

      await postActivityLog({
        from: msg.from,
        rawId: cleanInput,
        membershipTitle: eligiblePlan ? eligiblePlan.title : "Bonus Only",
        statusText: `Claimed • +₹${bonusAmount} Bonus • ${fbSync.ok ? "Synced" : "Pending"}`
      });

      await sendFreshScreen(
        chatId,
        user,
        `🎉 <b>CLAIMED & LINKED</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `🔐 <b>Bound ID:</b> <code>${escapeHtml(cleanInput)}</code>\n` +
          `🎁 <b>Bonus Balance:</b> +₹${bonusAmount}${fbSync.ok ? " (sent to bonus wallet)" : ""}\n` +
          `👑 <b>Plan:</b> ${escapeHtml(eligiblePlan ? eligiblePlan.title : "Locked (Earn points to unlock)")}\n` +
          `📌 One-time claim completed.`,
        backOnlyKeyboard,
        msgId
      );
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, user, "🔒 Join channels and tap Verify & Unlock.", msgId);
    } else {
      await sendMainMenu(chatId, user, msgId);
    }
  }

  return res.status(200).json({ ok: true });
}
