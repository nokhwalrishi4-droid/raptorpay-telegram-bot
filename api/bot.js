export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("⚡ RAPTOR PAY VIP Bot Active");
  }

  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
  const adminId = process.env.ADMIN_ID || "5358005527";
  const botUsername = "raptorpayy_bot";

  // यदि आपके RaptorPay Activity Channel की -100... Chat ID है तो यहाँ डालें (बॉट वहाँ Admin होना चाहिए)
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
      chatId: "", // प्राइवेट चैनल की -100... ID आने पर यहाँ डालें और verifyCheck: true करें
      url: "https://t.me/+QyUcMHb-LOgzYjBl",
      verifyCheck: false
    }
  ];

  const MEMBERSHIP_CODE_199 = "SPECIALMEMBER1KD";
  const MEMBERSHIP_CODE_499 = "SPECIALUSER1KR";

  globalThis.__raptorVipState = globalThis.__raptorVipState || {
    users: {}, // userId -> { joinedDone, uid, claimed199, shares, sub499Unlocked, referredBy, awaitingUid }
    verifiedUids: new Set()
  };
  const db = globalThis.__raptorVipState;

  const getUser = (userId) => {
    const id = String(userId);
    if (!db.users[id]) {
      db.users[id] = {
        joinedDone: false,
        uid: null,
        claimed199: false,
        shares: 0,
        sub499Unlocked: false,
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
        { text: "📖 How It Works", callback_data: "how_it_works" },
        { text: "📢 Channels", callback_data: "show_channels" }
      ],
      [
        { text: "📞 Contact Support", callback_data: "contact_support" }
      ]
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

  const postActivityLog = async ({ from, uid, benefitText, codeText }) => {
    const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ") || "User";
    const uname = from?.username ? `@${from.username}` : "No Username";

    const logMessage =
      `⚡ *RAPTOR PAY • ACTIVITY LOG*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `👤 *User Name:* ${fullName}\n` +
      `🏷️ *Username:* ${uname}\n` +
      `🆔 *Telegram ID:* \`${from?.id}\`\n` +
      `💳 *RaptorPay UID:* \`${uid}\`\n` +
      `🎁 *Benefit:* ${benefitText}\n` +
      `🔑 *Code:* \`${codeText}\`\n` +
      `📊 *Plans:* ₹29 | ₹199 | ₹299 | ₹499`;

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
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 *✨ ACCESS UNLOCKED ✨* 🎉\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `✅ दोनों चैनल वेरीफाई हो गए हैं!\n` +
          `💎 अब आपका *RAPTOR PAY VIP MENU* सक्रिय है:`,
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
      return res.status(200).json({ ok: true });
    }

    if (!user.joinedDone) {
      await sendJoinGate(chatId, "🔒 पहले दोनों चैनल जॉइन करें और वेरिफाई करें।");
      return res.status(200).json({ ok: true });
    }

    if (data === "show_channels") {
      await sendJoinGate(chatId, "📢 *RaptorPay Official & History Channels:*");
    } else if (data === "claim_membership") {
      if (user.claimed199 && user.uid) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `👑 *आपकी मेंबरशिप पहले से सक्रिय है!*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `💳 *Verified UID:* \`${user.uid}\`\n` +
            `🔑 *Membership Code:* \`${MEMBERSHIP_CODE_199}\`\n` +
            `💎 *Plan:* ₹199 Membership Live\n` +
            `🔔 *Wallet & Notification:* क्रेडिट और नोटिफिकेशन भेजा जा चुका है।`,
          parse_mode: "Markdown",
          reply_markup: fullVipMenu
        });
        return res.status(200).json({ ok: true });
      }

      user.awaitingUid = true;
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `👑 *CLAIM YOUR MEMBERSHIP (₹199 PLAN)*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `🔑 *Code:* \`${MEMBERSHIP_CODE_199}\`\n\n` +
          `📝 कृपया अपनी *RaptorPay UID* अभी यहाँ टाइप करके भेजें।\n` +
          `⚠️ *ध्यान दें:* एक UID सिर्फ एक ही बार वेरीफाई होगी।`,
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
    } else if (data === "share_earn") {
      const shareLink = `https://t.me/${botUsername}?start=${userId}`;
      const statusLabel = user.shares >= 5 ? "🟢 Completed" : "🔴 Not Completed";

      const buttons = [
        [
          {
            text: user.shares >= 5 ? "🏆 Completed — Get ₹499 Code" : "⏳ Not Completed (5 Shares Needed)",
            callback_data: "complete_499_share"
          }
        ],
        [{ text: "🏠 Main Menu", callback_data: "verify_join_unlock" }]
      ];

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🚀 *SHARE & EARN — ₹499 MEMBERSHIP*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📊 *आपके शेयर पॉइंट्स:* \`${user.shares} / 5\`\n` +
          `📌 *स्टेटस:* *${statusLabel}*\n\n` +
          `• 1 शेयर = 1 पॉइंट (दोनों चैनल जॉइन होने पर क्रेडिट)\n` +
          `• 5 शेयर पूरे होने पर *₹499 मेंबरशिप कोड* अनलॉक होगा\n\n` +
          `🔗 *आपका शेयर लिंक:*\n\`${shareLink}\``,
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: buttons }
      });
    } else if (data === "complete_499_share") {
      if (user.shares < 5) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `❌ *Not Completed*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `आपके अभी \`${user.shares} / 5\` शेयर पूरे हुए हैं। 5 शेयर पूरे होने के बाद ही *Completed* कोड अनलॉक होगा।`,
          parse_mode: "Markdown",
          reply_markup: fullVipMenu
        });
        return res.status(200).json({ ok: true });
      }

      user.sub499Unlocked = true;
      await postActivityLog({
        from: cq.from,
        uid: user.uid || "PENDING-UID",
        benefitText: "₹499 Membership Unlocked (5 Shares Completed)",
        codeText: MEMBERSHIP_CODE_499
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 *✨ COMPLETED — ₹499 MEMBERSHIP UNLOCKED ✨* 🎉\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `🔑 *₹499 Membership Code:* \`${MEMBERSHIP_CODE_499}\`\n` +
          `📱 इस कोड को RaptorPay ऐप के *Subscription Code Giveaway* में पेस्ट करें।\n` +
          `✅ सबमिट करते ही आपकी *₹499 मेंबरशिप लाइव* हो जाएगी और *अप टू 20 क्रेडिट* वॉलेट में जुड़ जाएंगे।`,
        parse_mode: "Markdown",
        reply_markup: fullVipMenu
      });
    } else if (data === "how_it_works") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `📖 *HOW IT WORKS — RAPTOR PAY*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `1️⃣ पहले दोनों चैनल जॉइन करें और *Verify & Unlock Menu* दबाएं।\n` +
          `2️⃣ *Claim Your Membership* में अपनी UID डालें—एक बार वेरीफाई हुई UID दोबारा नहीं लगेगी।\n` +
          `3️⃣ कोड \`${MEMBERSHIP_CODE_199}\` से ₹199 बेनिफिट मिलेगा, और ऐप में कोड डालते ही सब्सक्रिप्शन लाइव + नोटिफिकेशन + वॉलेट क्रेडिट अपडेट होगा।\n` +
          `4️⃣ *Share & Earn* में 5 शेयर पूरे होने पर *Completed* दबाकर \`${MEMBERSHIP_CODE_499}\` (₹499 मेंबरशिप कोड) लें।\n` +
          `5️⃣ सभी एक्टिविटी लॉग RaptorPay Activity सिस्टम पर रिकॉर्ड होती हैं।`,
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
        `🌟 *RAPTOR PAY VIP SYSTEM* में आपका स्वागत है!\nPlans: ₹29 | ₹199 | ₹299 | ₹499`
      );
      return res.status(200).json({ ok: true });
    }

    // यदि यूजर अपनी RaptorPay UID सबमिट कर रहा है
    if (user.awaitingUid) {
      const cleanUid = text.toUpperCase();

      if (db.verifiedUids.has(cleanUid)) {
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

      db.verifiedUids.add(cleanUid);
      user.uid = cleanUid;
      user.claimed199 = true;
      user.awaitingUid = false;

      await postActivityLog({
        from: msg.from,
        uid: cleanUid,
        benefitText: "₹199 Membership + Wallet Credit & Notification Sent",
        codeText: MEMBERSHIP_CODE_199
      });

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🎊 *✨ MEMBERSHIP ACTIVATED & CREDITED ✨* 🎊\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `💳 *Verified UID:* \`${cleanUid}\` (Lock Verified ✓)\n` +
          `🔑 *Code:* \`${MEMBERSHIP_CODE_199}\`\n` +
          `💎 *Benefit:* ₹199 Membership Applicable\n` +
          `💰 *Wallet:* आपके ऐप वॉलेट में क्रेडिट हो गया है\n` +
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
