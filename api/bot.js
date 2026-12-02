export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("⚡ RAPTOR PAY Giveaway Bot Active");
  }

  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
  const adminId = process.env.ADMIN_ID || "5358005527";
  const botUsername = "raptorpayy_bot";

  const APP_URL = "https://raptorpay.vercel.app/";
  const FIREBASE_DB_URL = "https://quick-pay-3771c-default-rtdb.firebaseio.com";
  const ACTIVITY_CHANNEL_ID = "";

  const CHANNELS = [
    {
      name: "RaptorPay Main Channel",
      chatId: "@raptorpay",
      url: "https://t.me/raptorpay",
      verifyCheck: true
    },
    {
      name: "RaptorPay History Channel",
      chatId: "",
      url: "https://t.me/+QyUcMHb-LOgzYjBl",
      verifyCheck: false
    }
  ];

  const PLANS = {
    p49: {
      key: "p49",
      title: "Bronze (₹49 / 30 days)",
      pointsRequired: 2,
      code: "RP-BRONZE-30D",
      benefits: [
        "1 Month (30 Days) Validity",
        "Monthly Payment Links & Higher Wallet Limit",
        "Lower Commission & Faster Payouts"
      ]
    },
    p99: {
      key: "p99",
      title: "Silver (₹99 / 30 days)",
      pointsRequired: 3,
      code: "RP-SILVER-30D",
      benefits: [
        "1 Month (30 Days) Validity",
        "Higher Monthly Links & Wallet Limit",
        "Reduced Commission & Extra Pay Themes"
      ]
    },
    p199: {
      key: "p199",
      title: "Gold (₹199 / 30 days)",
      pointsRequired: 5,
      code: "RP-GOLD-199-50U",
      benefits: [
        "1 Month (30 Days) Validity",
        "First 50 Users Special Offer",
        "Expanded Limits, Low Commission & Store Access"
      ]
    },
    p399: {
      key: "p399",
      title: "Developer (₹399 / 30 days)",
      pointsRequired: 10,
      code: "RP-DEV-399-VIP",
      benefits: [
        "1 Month (30 Days) Validity",
        "Top-Tier Limits & Priority Features",
        "Full Access & Wallet Credit Boost"
      ]
    },
    p499: {
      key: "p499",
      title: "Unlimited (₹499 / 30 days)",
      pointsRequired: 15,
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

  const toDbKey = (rawInput) => {
    const cleaned = String(rawInput || "").trim().toLowerCase();
    if (cleaned.includes("@")) {
      return cleaned.replace(/[^a-z0-9]/g, "_");
    }
    return String(rawInput || "").trim();
  };

  const rollRandomCreditsUpTo10 = () => {
    const isLuckyTen = Math.random() < 0.12;
    if (isLuckyTen) return 10;
    const pool = [2, 3, 4, 5, 6, 7];
    return pool[Math.floor(Math.random() * pool.length)];
  };

  globalThis.__raptorGiveawayState = globalThis.__raptorGiveawayState || {
    users: {},
    verifiedUids: new Set(),
    first50GoldCount: 0
  };
  const db = globalThis.__raptorGiveawayState;

  const getUser = (userId) => {
    const id = String(userId);
    if (!db.users[id]) {
      db.users[id] = {
        joinedDone: false,
        points: 0,
        uid: null,
        dbKey: null,
        activePlanKey: null,
        activeCode: null,
        creditsReceived: 0,
        referredBy: null,
        awaitingUid: false
      };
    }
    return db.users[id];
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

  const syncToRaptorFirebase = async ({ rawInput, telegramId, planObj, credits }) => {
    if (!FIREBASE_DB_URL || !rawInput) return { ok: false, wallet: 0, dbKey: "" };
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
          amount: Number(credits || 0),
          kind: "bonus",
          planId: PLAN_IDS[planObj.key] || "",
          months: 1,
          note: `Giveaway Bot - ${planObj.title}`,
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

      return { ok: rewardRes.ok, wallet: Number(credits || 0), dbKey };
    } catch (err) {
      console.error("Firebase Sync Error:", err);
      return { ok: false, wallet: 0, dbKey };
    }
  };

  const postActivityLog = async ({ from, uid, membershipTitle, statusText }) => {
    const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || "User";
    const uname = from?.username ? `@${from.username}` : "No Username";

    const logText =
      `⚡ <b>RAPTOR PAY • ACTIVITY</b>\n` +
      `━━━━━━━━━━━━━━━\n` +
      `👤 <b>Name:</b> ${escapeHtml(fullName)}\n` +
      `🔗 <b>Username:</b> ${escapeHtml(uname)}\n` +
      `🆔 <b>ID:</b> <code>${escapeHtml(from?.id)}</code>\n` +
      `💳 <b>UID / Email:</b> <code>${escapeHtml(uid)}</code>\n` +
      `👑 <b>Plan:</b> ${escapeHtml(membershipTitle)}\n` +
      `📌 <b>Status:</b> ${escapeHtml(statusText)}`;

    if (ACTIVITY_CHANNEL_ID) {
      await tg("sendMessage", {
        chat_id: ACTIVITY_CHANNEL_ID,
        text: logText,
        parse_mode: "HTML"
      });
    } else if (adminId) {
      await tg("sendMessage", {
        chat_id: adminId,
        text: logText,
        parse_mode: "HTML"
      });
    }
  };

  // Compact & consistent inline keyboards
  const joinGateKeyboard = {
    inline_keyboard: [
      ...CHANNELS.map((ch) => [{ text: `📢 ${ch.name}`, url: ch.url }]),
      [{ text: "✅ Verify & Unlock", callback_data: "verify_channels" }]
    ]
  };

  // Main menu: includes "RaptorPay Apply Now"
  const mainMenuKeyboard = {
    inline_keyboard: [
      [
        { text: "🎁 Claim UID", callback_data: "claim_uid_start" },
        { text: "👑 Membership", callback_data: "plans_points" }
      ],
      [
        { text: "👥 Refer & Earn", callback_data: "refer_points" },
        { text: "❓ How It Works", callback_data: "how_it_works" }
      ],
      [
        { text: "🚀 RaptorPay Apply Now", url: APP_URL }
      ],
      [
        { text: "💬 Support", callback_data: "contact_support" }
      ]
    ]
  };

  // Membership screen: only membership options + "RaptorPay Apply Now" + Back
  const membershipKeyboard = {
    inline_keyboard: [
      [
        { text: "Bronze ₹49", callback_data: "select_plan_p49" },
        { text: "Silver ₹99", callback_data: "select_plan_p99" }
      ],
      [
        { text: "Gold ₹199", callback_data: "select_plan_p199" },
        { text: "Dev ₹399", callback_data: "select_plan_p399" }
      ],
      [
        { text: "Unlimited ₹499", callback_data: "select_plan_p499" }
      ],
      [
        { text: "🚀 RaptorPay Apply Now", url: APP_URL }
      ],
      [
        { text: "⬅️ Back", callback_data: "back_main" }
      ]
    ]
  };

  // Inner screens: Back button only (no Apply Now outside Main & Membership)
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

  const sendJoinGate = async (chatId, note = "") => {
    await tg("sendMessage", {
      chat_id: chatId,
      text:
        `⚡ <b>RAPTOR PAY GIVEAWAY</b>\n` +
        `━━━━━━━━━━━━━━━\n` +
        `${note ? `${escapeHtml(note)}\n\n` : ""}` +
        `1. Join required channels\n` +
        `2. Tap <b>Verify & Unlock</b>`,
      parse_mode: "HTML",
      reply_markup: joinGateKeyboard
    });
  };

  const sendMainMenu = async (chatId, user) => {
    await tg("sendMessage", {
      chat_id: chatId,
      text:
        `⚡ <b>RAPTOR PAY MENU</b>\n` +
        `━━━━━━━━━━━━━━━\n` +
        `⭐ <b>Points:</b> <code>${user.points}</code>\n` +
        `🔥 <b>Offer:</b> Gold ₹199 (First 50)\n\n` +
        `Select an option below:`,
      parse_mode: "HTML",
      reply_markup: mainMenuKeyboard
    });
  };

  const body = req.body || {};

  if (body.callback_query) {
    const cq = body.callback_query;
    const chatId = cq.message?.chat?.id;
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
          "⚠️ Channels not joined yet. Join first and tap Verify & Unlock."
        );
        return res.status(200).json({ ok: true });
      }

      user.joinedDone = true;
      await sendMainMenu(chatId, user);
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "🔒 Join channels and verify first.");
      return res.status(200).json({ ok: true });
    }

    if (data === "back_main") {
      user.awaitingUid = false;
      await sendMainMenu(chatId, user);
      return res.status(200).json({ ok: true });
    }

    if (data === "claim_uid_start") {
      if (user.uid && user.activePlanKey) {
        const currentPlan = PLANS[user.activePlanKey];
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `✅ <b>ALREADY CLAIMED</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `💳 <b>UID / Email:</b> <code>${escapeHtml(user.uid)}</code>\n` +
            `👑 <b>Plan:</b> ${escapeHtml(currentPlan.title)}\n` +
            `🎟️ <b>Code:</b> <code>${escapeHtml(currentPlan.code)}</code>\n` +
            `💰 <b>Credits:</b> +${user.creditsReceived}`,
          parse_mode: "HTML",
          reply_markup: backOnlyKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      user.awaitingUid = true;
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎁 <b>CLAIM MEMBERSHIP</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `Send your <b>RaptorPay UID</b> or <b>Email</b>.\n` +
          `• One claim per UID / Email\n` +
          `• Includes <b>2–10 bonus credits</b>`,
        parse_mode: "HTML",
        reply_markup: backOnlyKeyboard
      });
    } else if (data === "refer_points") {
      const shareLink = `https://t.me/${botUsername}?start=${userId}`;
      const p = user.points;

      let nextGoalText = "2 pts = Bronze ₹49";
      if (p >= 15) nextGoalText = "Top plan Unlimited ₹499 unlocked";
      else if (p >= 10) nextGoalText = `15 pts = Unlimited ₹499 (${15 - p} left)`;
      else if (p >= 5) nextGoalText = `10 pts = Dev ₹399 (${10 - p} left)`;
      else if (p >= 3) nextGoalText = `5 pts = Gold ₹199 (${5 - p} left)`;
      else if (p >= 2) nextGoalText = `3 pts = Silver ₹99 (${3 - p} left)`;

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `👥 <b>REFER & EARN</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `⭐ <b>Points:</b> <code>${p}</code>\n` +
          `🎯 <b>Next:</b> ${escapeHtml(nextGoalText)}\n\n` +
          `2 pts = Bronze ₹49\n` +
          `3 pts = Silver ₹99\n` +
          `5 pts = Gold ₹199\n` +
          `10 pts = Dev ₹399\n` +
          `15 pts = Unlimited ₹499\n\n` +
          `🔗 <b>Invite Link:</b>\n<code>${escapeHtml(shareLink)}</code>`,
        parse_mode: "HTML",
        reply_markup: referKeyboard
      });
    } else if (data === "redeem_by_points") {
      if (!user.uid) {
        user.awaitingUid = true;
        await tg("sendMessage", {
          chat_id: chatId,
          text: `⚠️ Send your <b>RaptorPay UID</b> or <b>Email</b> first.`,
          parse_mode: "HTML",
          reply_markup: backOnlyKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      let unlockedPlan = null;
      if (user.points >= 15) unlockedPlan = PLANS.p499;
      else if (user.points >= 10) unlockedPlan = PLANS.p399;
      else if (user.points >= 5) unlockedPlan = PLANS.p199;
      else if (user.points >= 3) unlockedPlan = PLANS.p99;
      else if (user.points >= 2) unlockedPlan = PLANS.p49;

      if (!unlockedPlan) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `❌ <b>NOT ENOUGH POINTS</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `You have <code>${user.points}</code> pts. Need at least <b>2 pts</b> for Bronze ₹49.`,
          parse_mode: "HTML",
          reply_markup: backOnlyKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      const bonusCredits = rollRandomCreditsUpTo10();
      user.activePlanKey = unlockedPlan.key;
      user.activeCode = unlockedPlan.code;
      user.creditsReceived = bonusCredits;

      const fbRes = await syncToRaptorFirebase({
        rawInput: user.uid,
        telegramId: userId,
        planObj: unlockedPlan,
        credits: bonusCredits
      });

      await postActivityLog({
        from: cq.from,
        uid: user.uid,
        membershipTitle: unlockedPlan.title,
        statusText: `Redeemed (${user.points} pts) • +${bonusCredits} Cr • ${fbRes.ok ? "Synced" : "Pending"}`
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 <b>PLAN UNLOCKED</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `👑 <b>Plan:</b> ${escapeHtml(unlockedPlan.title)}\n` +
          `🎟️ <b>Code:</b> <code>${escapeHtml(unlockedPlan.code)}</code>\n` +
          `💰 <b>Credits:</b> +${bonusCredits}${fbRes.ok ? " (added to account)" : ""}`,
        parse_mode: "HTML",
        reply_markup: backOnlyKeyboard
      });
    } else if (data === "plans_points") {
      // Only membership options + Apply Now + Back
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `👑 <b>MEMBERSHIP PLANS (30D)</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `Select a plan below:`,
        parse_mode: "HTML",
        reply_markup: membershipKeyboard
      });
    } else if (data?.startsWith("select_plan_")) {
      const planKey = data.replace("select_plan_", "");
      const selectedPlan = PLANS[planKey];
      if (!selectedPlan) {
        await tg("sendMessage", {
          chat_id: chatId,
          text: "⚠️ Invalid plan selected.",
          parse_mode: "HTML",
          reply_markup: backOnlyKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `💎 <b>${escapeHtml(selectedPlan.title)}</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `⭐ <b>Points Req:</b> <code>${selectedPlan.pointsRequired}</code>\n` +
          `🎟️ <b>Code:</b> <code>${escapeHtml(selectedPlan.code)}</code>\n` +
          `✨ <b>Perks:</b> ${escapeHtml(selectedPlan.benefits.join(" • "))}`,
        parse_mode: "HTML",
        reply_markup: backOnlyKeyboard
      });
    } else if (data === "how_it_works") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `❓ <b>HOW IT WORKS</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `1. Join channels & verify\n` +
          `2. Send UID / Email to claim\n` +
          `3. Earn points via referrals:\n` +
          `   2=Bronze | 3=Silver | 5=Gold\n` +
          `   10=Dev | 15=Unlimited\n` +
          `4. Get 2–10 bonus credits`,
        parse_mode: "HTML",
        reply_markup: backOnlyKeyboard
      });
    } else if (data === "contact_support") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `💬 <b>SUPPORT</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `Contact admin for help.`,
        parse_mode: "HTML",
        reply_markup: backOnlyKeyboard
      });
    }

    return res.status(200).json({ ok: true });
  }

  const msg = body.message;
  if (msg?.text) {
    const chatId = msg.chat.id;
    const userId = msg.from?.id;
    const text = msg.text.trim();
    const user = getUser(userId);

    if (text.startsWith("/start")) {
      const refId = text.split(/\s+/)[1];
      if (refId && String(refId) !== String(userId) && !user.referredBy) {
        user.referredBy = String(refId);
        const checkNewUser = await checkBothChannels(userId);
        if (checkNewUser.ok) {
          const refUser = getUser(refId);
          refUser.points += 1;
          await tg("sendMessage", {
            chat_id: refId,
            text:
              `🎉 <b>+1 Referral Point</b>\n` +
              `⭐ <b>Total Points:</b> <code>${refUser.points}</code>`,
            parse_mode: "HTML"
          });
        }
      }

      await sendJoinGate(
        chatId,
        `Welcome to RAPTOR PAY Giveaway!\n30D Plans: ₹49 | ₹99 | ₹199 | ₹399 | ₹499`
      );
      return res.status(200).json({ ok: true });
    }

    if (user.awaitingUid) {
      const cleanInput = text.trim();
      const alreadyUsed = await isUidAlreadyUsed(cleanInput);

      if (alreadyUsed) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `⚠️ <b>ALREADY USED</b>\n` +
            `━━━━━━━━━━━━━━━\n` +
            `<code>${escapeHtml(cleanInput)}</code> has already claimed. Try another UID / Email.`,
          parse_mode: "HTML",
          reply_markup: backOnlyKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      let assignedPlan = PLANS.p199;
      if (db.first50GoldCount < 50) {
        db.first50GoldCount += 1;
        assignedPlan = PLANS.p199;
      } else if (user.points >= 15) {
        assignedPlan = PLANS.p499;
      } else if (user.points >= 10) {
        assignedPlan = PLANS.p399;
      } else if (user.points >= 5) {
        assignedPlan = PLANS.p199;
      } else if (user.points >= 3) {
        assignedPlan = PLANS.p99;
      } else if (user.points >= 2) {
        assignedPlan = PLANS.p49;
      }

      const credits = rollRandomCreditsUpTo10();
      const dbKey = toDbKey(cleanInput);
      db.verifiedUids.add(dbKey.toUpperCase());
      user.uid = cleanInput;
      user.dbKey = dbKey;
      user.activePlanKey = assignedPlan.key;
      user.activeCode = assignedPlan.code;
      user.creditsReceived = credits;
      user.awaitingUid = false;

      const fbSync = await syncToRaptorFirebase({
        rawInput: cleanInput,
        telegramId: userId,
        planObj: assignedPlan,
        credits
      });

      await postActivityLog({
        from: msg.from,
        uid: cleanInput,
        membershipTitle: assignedPlan.title,
        statusText: `Claimed • +${credits} Cr • ${fbSync.ok ? "Synced" : "Pending"}`
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 <b>MEMBERSHIP APPLIED</b>\n` +
          `━━━━━━━━━━━━━━━\n` +
          `💳 <b>UID / Email:</b> <code>${escapeHtml(cleanInput)}</code>\n` +
          `👑 <b>Plan:</b> ${escapeHtml(assignedPlan.title)}\n` +
          `🎟️ <b>Code:</b> <code>${escapeHtml(assignedPlan.code)}</code>\n` +
          `💰 <b>Credits:</b> +${credits}${fbSync.ok ? " (synced to account)" : ""}\n` +
          `✨ <b>Perks:</b> ${escapeHtml(assignedPlan.benefits.join(" • "))}`,
        parse_mode: "HTML",
        reply_markup: backOnlyKeyboard
      });
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "🔒 Join channels and tap Verify & Unlock.");
    } else {
      await sendMainMenu(chatId, user);
    }
  }

  return res.status(200).json({ ok: true });
}
