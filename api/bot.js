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
        const res = await fetch(`${base}/userIds/${safeKey}.json`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.verified) return true;
        }
      } catch {}
    }
    return false;
  };

  const syncToRaptorFirebase = async ({ rawInput, telegramId, planObj, credits }) => {
    if (!FIREBASE_DB_URL || !rawInput) return { ok: false, wallet: 0, dbKey: "" };
    const base = FIREBASE_DB_URL.replace(/\/+$/, "");
    const trimmed = String(rawInput).trim();
    const dbKey = toDbKey(trimmed);
    const safeKey = encodeURIComponent(dbKey);

    try {
      const existingRes = await fetch(`${base}/users/${safeKey}.json`);
      const existingData = existingRes.ok ? await existingRes.json() : null;
      const prevWallet = Number(
        existingData?.wallet || existingData?.walletBalance || existingData?.balance || 0
      );
      const nextWallet = prevWallet + Number(credits || 0);

      const patchPayload = {
        uid: trimmed,
        dbKey,
        membership: planObj.title,
        membershipPlan: planObj.title,
        membershipActive: true,
        membershipValidity: "30 Days (1 Month)",
        grantedBy: "RaptorPay Giveaway Bot",
        lastCreditsEarned: Number(credits || 0),
        wallet: nextWallet,
        walletBalance: nextWallet,
        telegramId: String(telegramId),
        updatedAt: new Date().toISOString()
      };

      if (trimmed.includes("@")) {
        patchPayload.email = trimmed.toLowerCase();
      }

      const patchRes = await fetch(`${base}/users/${safeKey}.json`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patchPayload)
      });

      await fetch(`${base}/userIds/${safeKey}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verified: true,
          uid: trimmed,
          telegramId: String(telegramId),
          membership: planObj.title,
          updatedAt: new Date().toISOString()
        })
      });

      const notifKey = `raptor_giveaway_${Date.now()}`;
      await fetch(`${base}/notifications/${safeKey}/${notifKey}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "RaptorPay Giveaway Bot",
          message: `${planObj.title} (1 Month) active via Giveaway Bot and +${credits} credits added to your wallet.`,
          membership: planObj.title,
          credits: Number(credits || 0),
          source: "RaptorPay Giveaway Bot",
          read: false,
          createdAt: new Date().toISOString()
        })
      });

      return { ok: patchRes.ok, wallet: nextWallet, dbKey };
    } catch (err) {
      console.error("Firebase Sync Error:", err);
      return { ok: false, wallet: 0, dbKey };
    }
  };

  // एक्टिविटी लॉग — प्रोमो कोड शामिल नहीं है
  const postActivityLog = async ({ from, uid, membershipTitle, statusText }) => {
    const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || "User";
    const uname = from?.username ? `@${from.username}` : "No Username";

    const logText =
      `⚡ *RAPTOR PAY • ACTIVITY*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `👤 *Name:* ${fullName}\n` +
      `🏷️ *Username:* ${uname}\n` +
      `🆔 *Telegram ID:* \`${from?.id}\`\n` +
      `💳 *RaptorPay UID / Email:* \`${uid}\`\n` +
      `💎 *Membership:* ${membershipTitle}\n` +
      `📌 *Status:* ${statusText}`;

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
      ...CHANNELS.map((ch) => [{ text: `✨ Join ${ch.name}`, url: ch.url }]),
      [{ text: "✅ Verify & Unlock RaptorPay", callback_data: "verify_channels" }]
    ]
  };

  const mainMenuKeyboard = {
    inline_keyboard: [
      [
        { text: "🎁 Claim Membership / UID", callback_data: "claim_uid_start" },
        { text: "🚀 Refer & Earn Points", callback_data: "refer_points" }
      ],
      [
        { text: "💎 Plans & Points", callback_data: "plans_points" },
        { text: "📖 How It Works", callback_data: "how_it_works" }
      ],
      [
        { text: "⚡ RaptorPay Apply Now", url: APP_URL }
      ],
      [
        { text: "📞 Contact Support", callback_data: "contact_support" }
      ]
    ]
  };

  const sendJoinGate = async (chatId, note = "") => {
    await tg("sendMessage", {
      chat_id: chatId,
      text:
        `✨ *⚡ RAPTOR PAY GIVEAWAY BOT ⚡* ✨\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `${note ? `${note}\n\n` : ""}` +
        `🎬 *Step 1:* नीचे दिए गए दोनों RaptorPay चैनलों को जॉइन करें।\n` +
        `⚡ *Step 2:* जॉइन करने के बाद *Verify & Unlock RaptorPay* दबाएं।`,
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
          "⚠️ अभी चैनल जॉइनिंग कन्फर्म नहीं हुई है। कृपया चैनल जॉइन करके *Verify & Unlock RaptorPay* दबाएं।"
        );
        return res.status(200).json({ ok: true });
      }

      user.joinedDone = true;
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 *✨ RAPTOR PAY ACCESS UNLOCKED ✨* 🎉\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `✅ चैनल वेरिफिकेशन पूरा हुआ!\n` +
          `⭐ *आपके लाइफटाइम पॉइंट्स:* \`${user.points}\`\n` +
          `🎁 *First 50 Users:* Gold (₹199 / 30 days) ऑफर\n\n` +
          `नीचे दिए गए बटनों का इस्तेमाल करें:`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "🔒 पहले दोनों चैनल जॉइन करें और वेरिफाई करें।");
      return res.status(200).json({ ok: true });
    }

    if (data === "claim_uid_start") {
      if (user.uid && user.activePlanKey) {
        const currentPlan = PLANS[user.activePlanKey];
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `✅ *मेंबरशिप पहले से सक्रिय है!*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `💳 *RaptorPay UID / Email:* \`${user.uid}\`\n` +
            `💎 *Plan:* ${currentPlan.title}\n` +
            `🎟️ *Code:* \`${currentPlan.code}\`\n` +
            `💰 *Credits Received:* +${user.creditsReceived}\n` +
            `📩 *Message:* यह मेंबरशिप *RaptorPay Giveaway Bot* द्वारा दी गई है।`,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      user.awaitingUid = true;
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎁 *CLAIM YOUR RAPTOR PAY MEMBERSHIP*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📝 अपनी *RaptorPay UID* या *Email* अभी यहाँ टाइप करके भेजें।\n` +
          `• सबमिट करते ही यह आपके अकाउंट पर लागू हो जाएगी।\n` +
          `• एक UID/Email सिर्फ एक ही बार वेरीफाई होगी।\n` +
          `• वॉलेट में *अप टू 10 क्रेडिट* (रैंडम) जुड़ेंगे और नोटिफिकेशन जाएगा।`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    } else if (data === "refer_points") {
      const shareLink = `https://t.me/${botUsername}?start=${userId}`;
      const p = user.points;

      let nextGoalText = "2 पॉइंट पूरे करें → Bronze (₹49 / 30 days) अनलॉक";
      if (p >= 10) nextGoalText = "🏆 सभी माइलस्टोन पूरे — Developer (₹399 / 30 days) उपलब्ध";
      else if (p >= 5) nextGoalText = `10 पॉइंट पर Developer (₹399 / 30 days) (${10 - p} पॉइंट बाकी)`;
      else if (p >= 3) nextGoalText = `5 पॉइंट पर Gold (₹199 / 30 days) (${5 - p} पॉइंट बाकी)`;
      else if (p >= 2) nextGoalText = `3 पॉइंट पर Silver (₹99 / 30 days) (${3 - p} पॉइंट बाकी)`;

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🚀 *RAPTOR PAY REFER & EARN (LIFETIME POINTS)*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `⭐ *आपके लाइफटाइम पॉइंट्स:* \`${p}\`\n` +
          `🎯 *अगला लक्ष्य:* ${nextGoalText}\n\n` +
          `• *2 Points* = Bronze (₹49 / 30 days)\n` +
          `• *3 Points* = Silver (₹99 / 30 days)\n` +
          `• *5 Points* = Gold (₹199 / 30 days)\n` +
          `• *10 Points* = Developer (₹399 / 30 days)\n\n` +
          `🔗 *आपका RaptorPay शेयर लिंक:*\n\`${shareLink}\``,
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🏆 Redeem By My Points", callback_data: "redeem_by_points" }],
            [{ text: "⚡ RaptorPay Apply Now", url: APP_URL }],
            [{ text: "🏠 Main Menu", callback_data: "verify_channels" }]
          ]
        }
      });
    } else if (data === "redeem_by_points") {
      if (!user.uid) {
        user.awaitingUid = true;
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `⚠️ पहले अपनी *RaptorPay UID* या *Email* भेजें ताकि पॉइंट्स के हिसाब से मेंबरशिप आपके अकाउंट पर लागू हो सके।`,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      let unlockedPlan = null;
      if (user.points >= 10) unlockedPlan = PLANS.p399;
      else if (user.points >= 5) unlockedPlan = PLANS.p199;
      else if (user.points >= 3) unlockedPlan = PLANS.p99;
      else if (user.points >= 2) unlockedPlan = PLANS.p49;

      if (!unlockedPlan) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `❌ *पॉइंट्स पूरे नहीं हुए*\n\n` +
            `आपके अभी \`${user.points}\` पॉइंट हैं। कम से कम *2 पॉइंट* होने पर Bronze (₹49 / 30 days) अनलॉक होगा।`,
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
        statusText: `Points Redeemed (${user.points} pts) • +${bonusCredits} Credits • Synced`
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 *✨ MEMBERSHIP UNLOCKED BY POINTS ✨* 🎉\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `💎 *Plan:* ${unlockedPlan.title}\n` +
          `🎟️ *Code:* \`${unlockedPlan.code}\`\n` +
          `💰 *Wallet Credit:* +${bonusCredits} Credits${fbRes.ok ? ` (Wallet: ${fbRes.wallet})` : ""}\n` +
          `📩 *Message:* यह मेंबरशिप *RaptorPay Giveaway Bot* द्वारा दी गई है।`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    } else if (data === "plans_points") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `💎 *RAPTOR PAY MEMBERSHIP PLANS (30 DAYS)*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `• *Bronze (₹49 / 30 days)* — *2 Points*\n` +
          `  ${PLANS.p49.benefits.join(" • ")}\n\n` +
          `• *Silver (₹99 / 30 days)* — *3 Points*\n` +
          `  ${PLANS.p99.benefits.join(" • ")}\n\n` +
          `• *Gold (₹199 / 30 days)* — *5 Points* (First 50 Users Offer)\n` +
          `  ${PLANS.p199.benefits.join(" • ")}\n\n` +
          `• *Developer (₹399 / 30 days)* — *10 Points*\n` +
          `  ${PLANS.p399.benefits.join(" • ")}\n\n` +
          `💳 वॉलेट में *अप टू 10 क्रेडिट* (रैंडम) मिलते हैं।`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    } else if (data === "how_it_works") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `📖 *HOW TO USE — RAPTOR PAY GIVEAWAY BOT*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `1️⃣ *Verify:* दोनों चैनल जॉइन करें और *Verify & Unlock RaptorPay* दबाएं।\n` +
          `2️⃣ *UID / Email & Membership:* अपनी *RaptorPay UID* या *Email* डालें—मेंबरशिप लागू होगी, कोड मिलेगा, वॉलेट में *अप टू 10 क्रेडिट* (रैंडम) जुड़ेंगे और नोटिफिकेशन जाएगा।\n` +
          `3️⃣ *Points (Lifetime):*\n` +
          `   • 2 Points = Bronze (₹49 / 30 days)\n` +
          `   • 3 Points = Silver (₹99 / 30 days)\n` +
          `   • 5 Points = Gold (₹199 / 30 days)\n` +
          `   • 10 Points = Developer (₹399 / 30 days)\n` +
          `4️⃣ *Open RaptorPay:* ${APP_URL}`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    } else if (data === "contact_support") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "⏳ *Contact Support*\n\nयह सेक्शन फिलहाल लाइव नहीं है।",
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
              `⭐ *नया रेफरल पॉइंट मिला!*\n` +
              `आपके लाइफटाइम पॉइंट्स: \`${refUser.points}\``,
            parse_mode: "Markdown"
          });
        }
      }

      await sendJoinGate(
        chatId,
        `🌟 *RAPTOR PAY GIVEAWAY BOT* में आपका स्वागत है!\n1 Month Plans: Bronze ₹49 | Silver ₹99 | Gold ₹199 | Developer ₹399`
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
            `🚫 *UID / Email पहले से इस्तेमाल हो चुकी है!*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `\`${cleanInput}\` एक बार वेरीफाई हो चुकी है, दोबारा नहीं लग सकती।`,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      let assignedPlan = PLANS.p199;
      if (db.first50GoldCount < 50) {
        db.first50GoldCount += 1;
        assignedPlan = PLANS.p199;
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
        statusText: `Applied via Giveaway Bot • +${credits} Credits • ${fbSync.ok ? "Synced" : "Pending"}`
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎊 *✨ RAPTOR PAY MEMBERSHIP APPLIED ✨* 🎊\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📩 *Message:* यह मेंबरशिप *RaptorPay Giveaway Bot* द्वारा दी गई है।\n` +
          `💳 *RaptorPay UID / Email:* \`${cleanInput}\`\n` +
          `💎 *Plan:* ${assignedPlan.title}\n` +
          `🎟️ *Code:* \`${assignedPlan.code}\`\n` +
          `💰 *Wallet Credits:* +${credits} Credits${fbSync.ok ? ` (Total: ${fbSync.wallet})` : ""}\n` +
          `🔔 *Notification:* आपके RaptorPay अकाउंट पर नोटिफिकेशन और बेनिफिट लागू कर दिया गया है।\n\n` +
          `✨ *फायदे:* ${assignedPlan.benefits.join(" • ")}`,
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "🔒 पहले दोनों चैनल जॉइन करें और *Verify & Unlock RaptorPay* दबाएं।");
    } else {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "⚡ कृपया नीचे दिए गए RaptorPay मेन्यू बटनों का इस्तेमाल करें।",
        parse_mode: "Markdown",
        reply_markup: mainMenuKeyboard
      });
    }
  }

  return res.status(200).json({ ok: true });
}
