export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send(" RAPTOR PAY Giveaway Bot Active");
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
      title: "Bronze (49 / 30 days)",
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
      title: "Silver (99 / 30 days)",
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
      title: "Gold (199 / 30 days)",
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
      title: "Developer (399 / 30 days)",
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
      title: "Unlimited (499 / 30 days)",
      pointsRequired: 15,
      code: "RP-UNLIMITED-499",
      benefits: [
        "1 Month (30 Days) Validity",
        "Unlimited Links, Wallet Limit & Withdrawals",
        "0% Commission & All Premium Features"
      ]
    }
  };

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

  // Plan key (bot) -> plan id (RaptorPay website)
  const PLAN_IDS = { p49: "bronze", p99: "silver", p199: "gold", p399: "developer", p499: "unlimited" };

  // IMPORTANT: bot kabhi bhi users/<id> ya userIds/<id> ko overwrite nahi karta (wahan asli wallet/ID mapping hai).
  // Reward sirf botRewards/<UID | 10-digit ID | email_key>/<id> me likhta hai; RaptorPay website ise apne aap
  // user ke asli account me add kar deti hai (bonus balance + membership).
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

  //        
  const postActivityLog = async ({ from, uid, membershipTitle, statusText }) => {
    const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || "User";
    const uname = from?.username ? `@${from.username}` : "No Username";

    const logText =
      ` *RAPTOR PAY  ACTIVITY*\n` +
      `\n` +
      ` *Name:* ${fullName}\n` +
      ` *Username:* ${uname}\n` +
      ` *Telegram ID:* \`${from?.id}\`\n` +
      ` *RaptorPay UID / Email:* \`${uid}\`\n` +
      ` *Membership:* ${membershipTitle}\n` +
      ` *Status:* ${statusText}`;

    if (ACTIVITY_CHANNEL_ID) {
      await tg("sendMessage", {
        chat_id: ACTIVITY_CHANNEL_ID,
        text: logText,
        parse_mode: "Markdown"
      });
    } else if (adminId) {
      await tg("sendMessage", {
        chat_id: adminId,
        text: logText,
        parse_mode: "Markdown"
      });
    }
  };

  const joinGateKeyboard = {
    inline_keyboard: [
      ...CHANNELS.map((ch) => [{ text: ` Join ${ch.name}`, url: ch.url }]),
      [{ text: " Verify & Unlock RaptorPay", callback_data: "verify_channels" }]
    ]
  };

  const mainMenuKeyboard = {
    inline_keyboard: [
      [
        { text: " Claim Membership / UID", callback_data: "claim_uid_start" },
        { text: " Refer & Earn Points", callback_data: "refer_points" }
      ],
      [
        { text: " Plans & Points", callback_data: "plans_points" },
        { text: " How It Works", callback_data: "how_it_works" }
      ],
      [
        { text: " RaptorPay Apply Now", url: APP_URL }
      ],
      [
        { text: " Contact Support", callback_data: "contact_support" }
      ]
    ]
  };

  const sendJoinGate = async (chatId, note = "") => {
    await tg("sendMessage", {
      chat_id: chatId,
      text:
        ` * RAPTOR PAY GIVEAWAY BOT * \n` +
        `\n` +
        `${note ? `${note}\n\n` : ""}` +
        ` *Step 1:*     RaptorPay    \n` +
        ` *Step 2:*     *Verify & Unlock RaptorPay* `,
      parse_mode: "Markdown",
      reply_markup: joinGateKeyboard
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
          "            *Verify & Unlock RaptorPay* "
        );
        return res.status(200).json({ ok: true });
      }

      user.joinedDone = true;
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          ` * RAPTOR PAY ACCESS UNLOCKED * \n` +
          `\n` +
          `    !\n` +
          ` *  :* \`${user.points}\`\n` +
          ` *First 50 Users:* Gold (199 / 30 days) \n\n` +
          `      :`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "        ");
      return res.status(200).json({ ok: true });
    }

    if (data === "claim_uid_start") {
      if (user.uid && user.activePlanKey) {
        const currentPlan = PLANS[user.activePlanKey];
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            ` *    !*\n` +
            `\n` +
            ` *RaptorPay UID / Email:* \`${user.uid}\`\n` +
            ` *Plan:* ${currentPlan.title}\n` +
            ` *Code:* \`${currentPlan.code}\`\n` +
            ` *Credits Received:* +${user.creditsReceived}\n` +
            ` *Message:*   *RaptorPay Giveaway Bot*    `,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      user.awaitingUid = true;
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          ` *CLAIM YOUR RAPTOR PAY MEMBERSHIP*\n` +
          `\n` +
          `  *RaptorPay UID*  *Email*     \n` +
          `          \n` +
          `  UID/Email      \n` +
          `   *  10 * ()    `,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    } else if (data === "refer_points") {
      const shareLink = `https://t.me/${botUsername}?start=${userId}`;
      const p = user.points;

      let nextGoalText = "2     Bronze (49 / 30 days) ";
      if (p >= 15) nextGoalText = "Top plan Unlimited (499 / 30 days) unlocked";
      else if (p >= 10) nextGoalText = `15 points = Unlimited (499 / 30 days) (${15 - p} more)`;
      else if (p >= 5) nextGoalText = `10   Developer (399 / 30 days) (${10 - p}  )`;
      else if (p >= 3) nextGoalText = `5   Gold (199 / 30 days) (${5 - p}  )`;
      else if (p >= 2) nextGoalText = `3   Silver (99 / 30 days) (${3 - p}  )`;

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          ` *RAPTOR PAY REFER & EARN (LIFETIME POINTS)*\n` +
          `\n` +
          ` *  :* \`${p}\`\n` +
          ` * :* ${nextGoalText}\n\n` +
          ` *2 Points* = Bronze (49 / 30 days)\n` +
          ` *3 Points* = Silver (99 / 30 days)\n` +
          ` *5 Points* = Gold (199 / 30 days)\n` +
          ` *10 Points* = Developer (399 / 30 days)\n` +
          ` *15 Points* = Unlimited (499 / 30 days)\n\n` +
          ` * RaptorPay  :*\n\`${shareLink}\``,
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [{ text: " Redeem By My Points", callback_data: "redeem_by_points" }],
            [{ text: " RaptorPay Apply Now", url: APP_URL }],
            [{ text: " Main Menu", callback_data: "verify_channels" }]
          ]
        }
      });
    } else if (data === "redeem_by_points") {
      if (!user.uid) {
        user.awaitingUid = true;
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `   *RaptorPay UID*  *Email*             `,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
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
            ` *   *\n\n` +
            `  \`${user.points}\`      *2 *   Bronze (49 / 30 days)  `,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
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
        statusText: `Points Redeemed (${user.points} pts)  +${bonusCredits} Credits  Synced`
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          ` * MEMBERSHIP UNLOCKED BY POINTS * \n` +
          `\n` +
          ` *Plan:* ${unlockedPlan.title}\n` +
          ` *Code:* \`${unlockedPlan.code}\`\n` +
          ` *Wallet Credit:* +${bonusCredits} Credits${fbRes.ok ? " (will be added to your RaptorPay account)" : ""}\n` +
          ` *Message:*   *RaptorPay Giveaway Bot*    `,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    } else if (data === "plans_points") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          ` *RAPTOR PAY MEMBERSHIP PLANS (30 DAYS)*\n` +
          `\n` +
          ` *Bronze (49 / 30 days)*  *2 Points*\n` +
          `  ${PLANS.p49.benefits.join("  ")}\n\n` +
          ` *Silver (99 / 30 days)*  *3 Points*\n` +
          `  ${PLANS.p99.benefits.join("  ")}\n\n` +
          ` *Gold (199 / 30 days)*  *5 Points* (First 50 Users Offer)\n` +
          `  ${PLANS.p199.benefits.join("  ")}\n\n` +
          ` *Developer (399 / 30 days)*  *10 Points*\n` +
          `  ${PLANS.p399.benefits.join("  ")}\n\n` +
          ` *Unlimited (499 / 30 days)*  *15 Points*\n` +
          `  ${PLANS.p499.benefits.join(" | ")}\n\n` +
          `   *  10 * ()  `,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    } else if (data === "how_it_works") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          ` *HOW TO USE  RAPTOR PAY GIVEAWAY BOT*\n` +
          `\n` +
          `1 *Verify:*      *Verify & Unlock RaptorPay* \n` +
          `2 *UID / Email & Membership:*  *RaptorPay UID*  *Email*   ,  ,   *  10 * ()    \n` +
          `3 *Points (Lifetime):*\n` +
          `    2 Points = Bronze (49 / 30 days)\n` +
          `    3 Points = Silver (99 / 30 days)\n` +
          `    5 Points = Gold (199 / 30 days)\n` +
          `    10 Points = Developer (399 / 30 days)\n` +
          `    15 Points = Unlimited (499 / 30 days)\n` +
          `4 *Open RaptorPay:* ${APP_URL}`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    } else if (data === "contact_support") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: " *Contact Support*\n\n     ",
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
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
              ` *   !*\n` +
              `  : \`${refUser.points}\``,
            parse_mode: "Markdown"
          });
        }
      }

      await sendJoinGate(
        chatId,
        ` *RAPTOR PAY GIVEAWAY BOT*    !\n1 Month Plans: Bronze 49 | Silver 99 | Gold 199 | Developer 399 | Unlimited 499`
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
            ` *UID / Email      !*\n` +
            `\n` +
            `\`${cleanInput}\`      ,    `,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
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
        statusText: `Applied via Giveaway Bot  +${credits} Credits  ${fbSync.ok ? "Synced" : "Pending"}`
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          ` * RAPTOR PAY MEMBERSHIP APPLIED * \n` +
          `\n` +
          ` *Message:*   *RaptorPay Giveaway Bot*    \n` +
          ` *RaptorPay UID / Email:* \`${cleanInput}\`\n` +
          ` *Plan:* ${assignedPlan.title}\n` +
          ` *Code:* \`${assignedPlan.code}\`\n` +
          ` *Wallet Credits:* +${credits} Credits${fbSync.ok ? " (will be added to your RaptorPay account)" : ""}\n` +
          ` *Notification:*  RaptorPay          \n\n` +
          ` *:* ${assignedPlan.benefits.join("  ")}`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "       *Verify & Unlock RaptorPay* ");
    } else {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "     RaptorPay     ",
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    }
  }

  return res.status(200).json({ ok: true });
      }
