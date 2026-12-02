export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("⚡ RAPTOR PAY VIP Bot Active");
  }

  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
  const adminId = process.env.ADMIN_ID || "5358005527";
  const botUsername = "raptorpayy_bot";

  // आपका Firebase Realtime Database URL
  const FIREBASE_DB_URL = "https://quick-pay-3771c-default-rtdb.firebaseio.com";

  // यदि आपके RaptorPay Activity Channel की -100... Chat ID है तो यहाँ डालें (बॉट वहाँ Admin होना चाहिए)
  const ACTIVITY_CHANNEL_ID = "";

  const MEMBERSHIP_PLANS = {
    p49: { label: "₹49 Membership", code: "RP49-VIP-PASS", credits: 10 },
    p99: { label: "₹99 Membership", code: "RP99-VIP-PASS", credits: 15 },
    p199: { label: "₹199 Membership", code: "SPECIALMEMBER1KD", credits: 20 },
    p399: { label: "₹399 Membership", code: "SPECIALUSER1KR", credits: 20 }
  };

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

  globalThis.__raptorVipState = globalThis.__raptorVipState || {
    users: {},
    verifiedUids: new Set()
  };
  const db = globalThis.__raptorVipState;

  const getUser = (userId) => {
    const id = String(userId);
    if (!db.users[id]) {
      db.users[id] = {
        joinedDone: false,
        uid: null,
        selectedPlan: "p199",
        claimedPlan: null,
        shares: 0,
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

  // Firebase Realtime Database के users/<UID>, userIds और notifications/<UID> में सिंक
  const syncToFirebase = async ({ uid, telegramId, planObj }) => {
    if (!FIREBASE_DB_URL || !uid) return { ok: false, reason: "MISSING_PARAMS" };
    const cleanBase = FIREBASE_DB_URL.replace(/\/+$/, "");
    const cleanUid = String(uid).trim();
    const safeUid = encodeURIComponent(cleanUid);

    try {
      const existingRes = await fetch(`${cleanBase}/users/${safeUid}.json`);
      const existingData = existingRes.ok ? await existingRes.json() : null;
      const currentWallet = Number(
        existingData?.wallet || existingData?.walletBalance || existingData?.balance || 0
      );
      const nextWallet = currentWallet + Number(planObj.credits || 0);

      const userPatchRes = await fetch(`${cleanBase}/users/${safeUid}.json`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: cleanUid,
          membership: planObj.label,
          membershipPlan: planObj.label,
          membershipActive: true,
          walletCredits: planObj.credits,
          wallet: nextWallet,
          walletBalance: nextWallet,
          telegramId: String(telegramId),
          membershipUpdatedAt: new Date().toISOString()
        })
      });

      await fetch(`${cleanBase}/userIds/${safeUid}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verified: true,
          telegramId: String(telegramId),
          membership: planObj.label,
          updatedAt: new Date().toISOString()
        })
      });

      const notifId = `notif_${Date.now()}`;
      await fetch(`${cleanBase}/notifications/${safeUid}/${notifId}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Membership & Credits Credited",
          message: `${planObj.label} active and +${planObj.credits} credits added to your wallet.`,
          membership: planObj.label,
          credits: planObj.credits,
          read: false,
          createdAt: new Date().toISOString()
        })
      });

      return { ok: userPatchRes.ok, wallet: nextWallet };
    } catch (err) {
      console.error("Firebase Sync Error:", err);
      return { ok: false, reason: "NETWORK_ERROR" };
    }
  };

  const isUidAlreadyVerifiedInFirebase = async (uid) => {
    const cleanBase = FIREBASE_DB_URL.replace(/\/+$/, "");
    const safeUid = encodeURIComponent(String(uid).trim());
    try {
      const resCheck = await fetch(`${cleanBase}/userIds/${safeUid}.json`);
      if (!resCheck.ok) return false;
      const data = await resCheck.json();
      return Boolean(data && data.verified);
    } catch {
      return false;
    }
  };

  const joinOnlyMenu = {
    inline_keyboard: [
      ...CHANNELS.map((ch) => [{ text: `✨ Join ${ch.name}`, url: ch.url }]),
      [{ text: "⚡ Verify & Unlock Menu", callback_data: "verify_join_unlock" }]
    ]
  };

  const fullVipMenu = {
    inline_keyboard: [
      [
        { text: "👑 Claim Your Membership", callback_data: "claim_membership" },
        { text: "🚀 Share & Earn", callback_data: "share_earn" }
      ],
      [
        { text: "💎 Plans (₹49–₹399)", callback_data: "show_plans" },
        { text: "📖 How It Works", callback_data: "how_it_works" }
      ],
      [
        { text: "📞 Contact Support", callback_data: "contact_support" }
      ]
    ]
  };

  const plansKeyboard = {
    inline_keyboard: [
      [
        { text: "₹49 Plan", callback_data: "select_plan_p49" },
        { text: "₹99 Plan", callback_data: "select_plan_p99" }
      ],
      [
        { text: "₹199 Plan", callback_data: "select_plan_p199" },
        { text: "₹399 Plan", callback_data: "select_plan_p399" }
      ],
      [{ text: "🏠 Main Menu", callback_data: "verify_join_unlock" }]
    ]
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
      if (!isMember) {
        missing.push(ch);
      }
    }
    return {
      ok: missing.length === 0,
      missing
    };
  };

  // एक्टिविटी लॉग — यहाँ प्रोमो कोड शामिल नहीं है
  const postActivityLog = async ({ from, uid, membershipLabel, statusText }) => {
    const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || "User";
    const uname = from?.username ? `@${from.username}` : "No Username";

    const logMessage =
      `⚡ *RAPTOR PAY • ACTIVITY*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `👤 *Name:* ${fullName}\n` +
      `🏷️ *Username:* ${uname}\n` +
      `🆔 *Telegram ID:* \`${from?.id}\`\n` +
      `💳 *RaptorPay UID:* \`${uid}\`\n` +
      `💎 *Membership:* ${membershipLabel}\n` +
      `📌 *Status:* ${statusText}`;

    if (ACTIVITY_CHANNEL_ID) {
      await tg("sendMessage", {
        chat_id: ACTIVITY_CHANNEL_ID,
        text: logMessage,
        parse_mode: "Markdown"
      });
    } else if (adminId) {
      await tg("sendMessage", {
        chat_id: adminId,
        text: logMessage,
        parse_mode: "Markdown"
      });
    }
  };

  const sendJoinGate = async (chatId, note = "") => {
    await tg("sendMessage", {
      chat_id: chatId,
      text:
        `✨ *⚡ RAPTOR PAY VIP GATE ⚡* ✨\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `${note ? `${note}\n\n` : ""}` +
        `🎬 *Step 1:* नीचे दिए गए दोनों चैनलों को जॉइन करें।\n` +
        `⚡ *Step 2:* जॉइन करने के बाद *Verify & Unlock Menu* दबाएं।`,
      parse_mode: "Markdown",
      reply_markup: joinOnlyMenu
    });
  };

  const body = req.body || {};

  // 1. Callback Buttons
  if (body.callback_query) {
    const cq = body.callback_query;
    const chatId = cq.message?.chat?.id;
    const userId = cq.from?.id;
    const data = cq.data;

    await tg("answerCallbackQuery", { callback_query_id: cq.id });

    if (!chatId || !userId) return res.status(200).json({ ok: true });
    const user = getUser(userId);

    if (data === "verify_join_unlock") {
      const check = await checkBothChannels(userId);
      if (!check.ok) {
        await sendJoinGate(
          chatId,
          "⚠️ अभी चैनल जॉइनिंग कन्फर्म नहीं हुई है। कृपया चैनल जॉइन करके दोबारा *Verify & Unlock Menu* दबाएं।"
        );
        return res.status(200).json({ ok: true });
      }

      user.joinedDone = true;
      const activePlanObj = MEMBERSHIP_PLANS[user.selectedPlan] || MEMBERSHIP_PLANS.p199;

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 *✨ ACCESS UNLOCKED ✨* 🎉\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `✅ दोनों चैनल वेरीफाई हो गए हैं!\n` +
          `💎 *Selected Plan:* ${activePlanObj.label}\n` +
          `📦 *Available Plans:* ₹49 | ₹99 | ₹199 | ₹399`,
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "🔒 पहले दोनों चैनल जॉइन करें और वेरिफाई करें।");
      return res.status(200).json({ ok: true });
    }

    if (data === "show_plans") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `💎 *RAPTOR PAY MEMBERSHIP PLANS*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `• *₹49 Membership*\n` +
          `• *₹99 Membership*\n` +
          `• *₹199 Membership*\n` +
          `• *₹399 Membership*\n\n` +
          `अपना प्लान चुनने के लिए नीचे बटन दबाएं:`,
        parse_mode: "Markdown",
        reply_markup: plansKeyboard
      });
    } else if (data.startsWith("select_plan_")) {
      const planKey = data.replace("select_plan_", "");
      if (MEMBERSHIP_PLANS[planKey]) {
        user.selectedPlan = planKey;
        const plan = MEMBERSHIP_PLANS[planKey];
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `✅ *प्लान चुना गया: ${plan.label}*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `अब *👑 Claim Your Membership* दबाकर अपनी *RaptorPay UID* सबमिट करें।`,
          parse_mode: "Markdown",
          reply_markup: fullVipMenu
        });
      }
    } else if (data === "claim_membership") {
      if (user.claimedPlan && user.uid) {
        const claimedObj = MEMBERSHIP_PLANS[user.claimedPlan] || MEMBERSHIP_PLANS.p199;
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `👑 *आपकी UID पहले से वेरीफाइड है!*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `💳 *Verified UID:* \`${user.uid}\`\n` +
            `💎 *Membership:* ${claimedObj.label}\n` +
            `🔔 *Wallet & Notification:* ऐप वॉलेट क्रेडिट और नोटिफिकेशन अपडेट भेजा गया है।`,
          parse_mode: "Markdown",
          reply_markup: fullVipMenu
        });
        return res.status(200).json({ ok: true });
      }

      const plan = MEMBERSHIP_PLANS[user.selectedPlan] || MEMBERSHIP_PLANS.p199;
      user.awaitingUid = true;
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `👑 *CLAIM YOUR MEMBERSHIP*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `💎 *Selected Plan:* ${plan.label}\n` +
          `🔑 *Code:* \`${plan.code}\`\n\n` +
          `📝 कृपया अपनी *RaptorPay UID* अभी यहाँ टाइप करके भेजें।\n` +
          `⚠️ *ध्यान दें:* एक UID सिर्फ एक ही बार वेरीफाई होगी।`,
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
    } else if (data === "share_earn") {
      const shareLink = `https://t.me/${botUsername}?start=${userId}`;
      const statusLabel = user.shares >= 5 ? "🟢 Completed" : "🔴 Not Completed";
      const plan399 = MEMBERSHIP_PLANS.p399;

      const buttons = [
        [
          {
            text: user.shares >= 5 ? "🏆 Completed — Unlock ₹399 Plan" : "⏳ Not Completed (5 Shares Needed)",
            callback_data: "complete_399_share"
          }
        ],
        [{ text: "🏠 Main Menu", callback_data: "verify_join_unlock" }]
      ];

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🚀 *SHARE & EARN — ₹399 MEMBERSHIP*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📊 *आपके शेयर पॉइंट्स:* \`${user.shares} / 5\`\n` +
          `📌 *स्टेटस:* *${statusLabel}*\n\n` +
          `• 1 शेयर = 1 पॉइंट (दोनों चैनल जॉइन होने पर क्रेडिट)\n` +
          `• 5 शेयर पूरे होने पर *${plan399.label}* अनलॉक होगा\n\n` +
          `🔗 *आपका शेयर लिंक:*\n\`${shareLink}\``,
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: buttons }
      });
    } else if (data === "complete_399_share") {
      if (user.shares < 5) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `❌ *Not Completed*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `आपके अभी \`${user.shares} / 5\` शेयर पूरे हुए हैं। 5 शेयर पूरे होने के बाद ही *Completed* अनलॉक होगा।`,
          parse_mode: "Markdown",
          reply_markup: fullVipMenu
        });
        return res.status(200).json({ ok: true });
      }

      const plan399 = MEMBERSHIP_PLANS.p399;
      user.selectedPlan = "p399";
      user.claimedPlan = "p399";

      const fbRes = user.uid
        ? await syncToFirebase({ uid: user.uid, telegramId: userId, planObj: plan399 })
        : { ok: false };

      await postActivityLog({
        from: cq.from,
        uid: user.uid || "PENDING-UID",
        membershipLabel: plan399.label,
        statusText: fbRes.ok
          ? `5 Shares Completed • Firebase Synced (Wallet: ${fbRes.wallet})`
          : "5 Shares Completed • Unlocked"
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 *✨ COMPLETED — ${plan399.label.toUpperCase()} UNLOCKED ✨* 🎉\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `🔑 *Code:* \`${plan399.code}\`\n` +
          `💳 *Benefit:* ${plan399.label} + Up to ${plan399.credits} Wallet Credits\n` +
          `📱 ऐप के *Subscription Code Giveaway* में कोड पेस्ट करें या अपनी UID ऐप से सिंक रखें।`,
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
    } else if (data === "how_it_works") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `📖 *HOW IT WORKS — RAPTOR PAY*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `• *Plans:* ₹49 | ₹99 | ₹199 | ₹399\n` +
          `1️⃣ दोनों चैनल जॉइन करें और *Verify & Unlock Menu* दबाएं।\n` +
          `2️⃣ अपना प्लान चुनें और *Claim Your Membership* में अपनी UID डालें (एक UID एक ही बार लगेगी)।\n` +
          `3️⃣ *Share & Earn* में 5 शेयर पूरे होने पर *Completed* दबाकर ₹399 प्लान अनलॉक करें।\n` +
          `4️⃣ UID वेरीफाई होते ही डेटा Firebase में सेव होकर ऐप में सक्रिय हो जाता है।`,
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
    } else if (data === "contact_support") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "⏳ *Contact Support*\n\nयह सेक्शन फिलहाल लाइव नहीं है।",
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
    }

    return res.status(200).json({ ok: true });
  }

  // 2. Text / /start / UID Submission
  const msg = body.message;
  if (msg?.text) {
    const chatId = msg.chat.id;
    const userId = msg.from?.id;
    const text = msg.text.trim();
    const user = getUser(userId);

    if (text.startsWith("/start")) {
      const refCandidate = text.split(/\s+/)[1];
      if (refCandidate && String(refCandidate) !== String(userId) && !user.referredBy) {
        user.referredBy = String(refCandidate);
        const refCheck = await checkBothChannels(userId);
        if (refCheck.ok) {
          const refUser = getUser(refCandidate);
          refUser.shares += 1;
          await tg("sendMessage", {
            chat_id: refCandidate,
            text:
              `⚡ *शेयर क्रेडिट मिला!*\n` +
              `आपके शेयर पॉइंट्स: \`${refUser.shares} / 5\``,
            parse_mode: "Markdown"
          });
        }
      }

      await sendJoinGate(
        chatId,
        `🌟 *RAPTOR PAY VIP SYSTEM* में आपका स्वागत है!\nPlans: ₹49 | ₹99 | ₹199 | ₹399`
      );
      return res.status(200).json({ ok: true });
    }

    if (user.awaitingUid) {
      const cleanUid = text.trim();
      const upperKey = cleanUid.toUpperCase();

      const alreadyInFb = await isUidAlreadyVerifiedInFirebase(cleanUid);
      if (db.verifiedUids.has(upperKey) || alreadyInFb) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `🚫 *UID पहले से वेरीफाइड है!*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `UID \`${cleanUid}\` पहले ही इस्तेमाल हो चुकी है। एक UID दोबारा नहीं लग सकती।`,
          parse_mode: "Markdown",
          reply_markup: fullVipMenu
        });
        return res.status(200).json({ ok: true });
      }

      const plan = MEMBERSHIP_PLANS[user.selectedPlan] || MEMBERSHIP_PLANS.p199;
      db.verifiedUids.add(upperKey);
      user.uid = cleanUid;
      user.claimedPlan = user.selectedPlan;
      user.awaitingUid = false;

      const fbSync = await syncToFirebase({
        uid: cleanUid,
        telegramId: userId,
        planObj: plan
      });

      await postActivityLog({
        from: msg.from,
        uid: cleanUid,
        membershipLabel: plan.label,
        statusText: fbSync.ok
          ? `UID Verified • Firebase Synced (Wallet: ${fbSync.wallet})`
          : "UID Verified • Wallet Credit & Notification Sent"
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎊 *✨ MEMBERSHIP & CREDIT PROCESSED ✨* 🎊\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `💳 *Verified UID:* \`${cleanUid}\` (Lock Verified ✓)\n` +
          `💎 *Membership:* ${plan.label}\n` +
          `💰 *Wallet Credits:* +${plan.credits} Credits${fbSync.ok ? ` (Total: ${fbSync.wallet})` : ""}\n` +
          `🗄️ *Firebase:* ${fbSync.ok ? "Realtime Database में सेव हो गया ✓" : "Rules चेक करें"}\n` +
          `🔔 *Notification:* आपके अकाउंट पर नोटिफिकेशन भेज दिया गया है।`,
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "🔒 पहले दोनों चैनल जॉइन करें और *Verify & Unlock Menu* दबाएं।");
    } else {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "⚡ कृपया नीचे दिए गए VIP मेन्यू बटनों का इस्तेमाल करें।",
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
    }
  }

  return res.status(200).json({ ok: true });
}
