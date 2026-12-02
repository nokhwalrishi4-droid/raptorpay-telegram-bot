export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("⚡ RAPTOR PAY Premium Bot Active");
  }

  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
  const adminId = process.env.ADMIN_ID || "5358005527";
  const botUsername = "raptorpayy_bot";

  // यहाँ अपने दोनों चैनलों की जानकारी सेट करें:
  // - पब्लिक चैनल के लिए chatId में "@username" दें (जैसे "@raptorpay")
  // - प्राइवेट चैनल के लिए chatId में "-100..." वाली Chat ID दें (जब तक ID न हो, verifyCheck: false रखें ताकि अनावश्यक फेल न दिखाए)
  const CHANNELS = [
    {
      name: "RaptorPay Main Channel",
      chatId: "@raptorpay",
      url: "https://t.me/raptorpay",
      verifyCheck: true
    },
    {
      name: "RaptorPay History Channel",
      chatId: "", // यहाँ प्राइवेट चैनल की -100... Chat ID डालें और verifyCheck: true करें
      url: "https://t.me/+QyUcMHb-LOgzYjBl",
      verifyCheck: false
    }
  ];

  // ₹499 सब्सक्रिप्शन गिवअवे कोड पूल (सिंगल-यूज)
  const SUBSCRIPTION_CODES_499 = [
    "RP499-VIP-9001",
    "RP499-VIP-9002",
    "RP499-VIP-9003",
    "RP499-VIP-9004",
    "RP499-VIP-9005"
  ];

  // क्लेम कोड पूल (सिंगल-यूज)
  const CLAIM_CODES = [
    "RP-GIFT-101",
    "RP-GIFT-102",
    "RP-GIFT-103",
    "RP-GIFT-104",
    "RP-GIFT-105"
  ];

  globalThis.__raptorPremiumState = globalThis.__raptorPremiumState || {
    users: {}, // userId -> { points, claimedCode, sub499Code, referredBy }
    usedClaimCodes: new Set(),
    usedSubCodes: new Set()
  };
  const db = globalThis.__raptorPremiumState;

  const getUser = (userId) => {
    const id = String(userId);
    if (!db.users[id]) {
      db.users[id] = {
        points: 0,
        claimedCode: null,
        sub499Code: null,
        referredBy: null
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
      console.error(`Telegram error (${method}):`, err);
      return { ok: false };
    }
  };

  const mainMenu = {
    inline_keyboard: [
      [
        { text: "📢 Join Channels", callback_data: "join_channels" },
        { text: "🎁 Claim Code", callback_data: "claim_code" }
      ],
      [
        { text: "🤝 Share & Earn", callback_data: "share_earn" },
        { text: "📖 How It Works", callback_data: "how_it_works" }
      ],
      [
        { text: "📞 Contact Support", callback_data: "contact_support" }
      ]
    ]
  };

  const verifyChannels = async (userId) => {
    const missing = [];
    const verified = [];

    for (const ch of CHANNELS) {
      if (!ch.verifyCheck || !ch.chatId) {
        verified.push(ch);
        continue;
      }

      const resData = await tg("getChatMember", {
        chat_id: ch.chatId,
        user_id: userId
      });

      const status = resData?.result?.status;
      const joined = ["creator", "administrator", "member", "restricted"].includes(status);

      if (joined) {
        verified.push(ch);
      } else {
        missing.push(ch);
      }
    }

    return {
      allJoined: missing.length === 0,
      missing,
      verified
    };
  };

  const sendJoinScreen = async (chatId, userId, customNote = "") => {
    const statusCheck = await verifyChannels(userId);
    const buttons = CHANNELS.map((ch) => [{ text: `➕ Join ${ch.name}`, url: ch.url }]);
    buttons.push([{ text: "✅ Verify Join Status", callback_data: "verify_join" }]);
    buttons.push([{ text: "🏠 Main Menu", callback_data: "main_menu" }]);

    const statusLines = CHANNELS.map((ch) => {
      if (!ch.verifyCheck || !ch.chatId) {
        return `• *${ch.name}:* Link Ready 🔗`;
      }
      const isMissing = statusCheck.missing.some((m) => m.name === ch.name);
      return isMissing
        ? `• *${ch.name}:* ❌ Not Joined`
        : `• *${ch.name}:* ✅ Joined`;
    }).join("\n");

    await tg("sendMessage", {
      chat_id: chatId,
      text:
        `⚡ *RAPTOR PAY • CHANNEL VERIFICATION*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `${customNote ? `${customNote}\n\n` : ""}` +
        `*चैनल स्टेटस:*\n${statusLines}\n\n` +
        `1️⃣ ऊपर दिए गए बटन से चैनल जॉइन करें।\n` +
        `2️⃣ जॉइन करने के बाद *✅ Verify Join Status* दबाएं।`,
      parse_mode: "Markdown",
      reply_markup: { inline_keyboard: buttons }
    });
  };

  const pickSingleUseCode = (pool, usedSet, existingCode) => {
    if (existingCode) return { code: existingCode, alreadyIssued: true };
    const nextCode = pool.find((c) => !usedSet.has(c));
    if (!nextCode) return { code: null, alreadyIssued: false };
    usedSet.add(nextCode);
    return { code: nextCode, alreadyIssued: false };
  };

  const body = req.body || {};

  // 1. बटन क्लिक (Callback Query)
  if (body.callback_query) {
    const cq = body.callback_query;
    const chatId = cq.message?.chat?.id;
    const userId = cq.from?.id;
    const data = cq.data;

    await tg("answerCallbackQuery", { callback_query_id: cq.id });

    if (!chatId || !userId) {
      return res.status(200).json({ ok: true });
    }

    const user = getUser(userId);

    if (data === "main_menu") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `⚡ *RAPTOR PAY PREMIUM HUB*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `🎯 *आपके पॉइंट्स:* \`${user.points} / 5\`\n` +
          `💎 *₹499 Subscription Reward:* ${user.sub499Code ? `\`${user.sub499Code}\`` : "5 शेयर पर अनलॉक"}\n\n` +
          `नीचे दिए गए प्रीमियम विकल्प चुनें:`,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "join_channels" || data === "verify_join") {
      const check = await verifyChannels(userId);
      if (check.allJoined) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `✅ *वेरिफिकेशन सफल!*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `आपने सभी जरूरी चैनल सफलतापूर्वक जॉइन कर लिए हैं।\n\n` +
            `अब आप *🎁 Claim Code* या *🤝 Share & Earn* का इस्तेमाल कर सकते हैं।`,
          parse_mode: "Markdown",
          reply_markup: mainMenu
        });
      } else {
        await sendJoinScreen(
          chatId,
          userId,
          "⚠️ अभी सभी जरूरी चैनलों की जॉइनिंग कन्फर्म नहीं हुई है।"
        );
      }
    } else if (data === "claim_code") {
      const check = await verifyChannels(userId);
      if (!check.allJoined) {
        await sendJoinScreen(
          chatId,
          userId,
          "🔒 *Claim Code* अनलॉक करने से पहले चैनल जॉइन करके वेरिफाई करें।"
        );
        return res.status(200).json({ ok: true });
      }

      const resCode = pickSingleUseCode(CLAIM_CODES, db.usedClaimCodes, user.claimedCode);
      if (!resCode.code) {
        await tg("sendMessage", {
          chat_id: chatId,
          text: "⚠️ फिलहाल सभी क्लेम कोड जारी हो चुके हैं। नए बैच के लिए अपडेट देखें।",
          parse_mode: "Markdown",
          reply_markup: mainMenu
        });
      } else {
        user.claimedCode = resCode.code;
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `${resCode.alreadyIssued ? "🎟️ *आपका जारी किया गया कोड*" : "🎉 *नया सिंगल-यूज कोड तैयार*"}\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `🔑 *Code:* \`${resCode.code}\`\n` +
            `📱 *कहाँ डालें:* RaptorPay ऐप के *Subscription Code Giveaway* में\n` +
            `💳 *बेनिफिट:* सबमिट करते ही सब्सक्रिप्शन लाइव + मुख्य वॉलेट में *अप टू 20 क्रेडिट*।`,
          parse_mode: "Markdown",
          reply_markup: mainMenu
        });
      }
    } else if (data === "share_earn") {
      const shareLink = `https://t.me/${botUsername}?start=${userId}`;
      let subStatusLine = `🔒 *₹499 Subscription Code:* ${5 - user.points} शेयर और बाकी हैं`;

      if (user.points >= 5) {
        const subRes = pickSingleUseCode(
          SUBSCRIPTION_CODES_499,
          db.usedSubCodes,
          user.sub499Code
        );
        if (subRes.code) {
          user.sub499Code = subRes.code;
          subStatusLine =
            `🏆 *₹499 Subscription Unlocked!*\n` +
            `🎟️ *Subscription Code:* \`${subRes.code}\`\n` +
            `ऐप के *Subscription Code Giveaway* में पेस्ट करें (सब्सक्रिप्शन लाइव + *अप टू 20 क्रेडिट* वॉलेट में)।`;
        }
      }

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `🤝 *SHARE & EARN*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `• *1 शेयर = 1 पॉइंट*\n` +
          `• *5 पॉइंट = ₹499 ऐप सब्सक्रिप्शन कोड*\n` +
          `• *वर्तमान पॉइंट्स:* \`${user.points} / 5\`\n\n` +
          `${subStatusLine}\n\n` +
          `🔗 *आपका शेयर लिंक:*\n\`${shareLink}\``,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "how_it_works") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `📖 *HOW IT WORKS — RAPTOR PAY*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `1️⃣ *Join Channels:* दिए गए चैनलों को जॉइन करें और *Verify Join Status* दबाएं।\n` +
          `2️⃣ *Share & Earn:* अपना लिंक शेयर करें। हर 1 शेयर पर *1 पॉइंट* मिलेगा।\n` +
          `3️⃣ *5 Points = ₹499 Subscription:* 5 पॉइंट पूरे होने पर *₹499 सब्सक्रिप्शन कोड* अनलॉक होगा।\n` +
          `4️⃣ *App Redemption:* कोड को RaptorPay ऐप के *Subscription Code Giveaway* में पेस्ट करें—सब्सक्रिप्शन लाइव होगा और मुख्य वॉलेट में *अप टू 20 क्रेडिट* जुड़ेंगे।`,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "contact_support") {
      // जैसा कि आपने कहा, Contact Support फिलहाल लाइव नहीं किया गया है
      await tg("sendMessage", {
        chat_id: chatId,
        text: "⏳ *Contact Support*\n\nयह सेक्शन फिलहाल लाइव नहीं है।",
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    }

    return res.status(200).json({ ok: true });
  }

  // 2. /start और मैसेज हैंडलिंग
  const msg = body.message;
  if (msg?.text) {
    const chatId = msg.chat.id;
    const userId = msg.from?.id;
    const text = msg.text.trim();

    if (text.startsWith("/start")) {
      const user = getUser(userId);
      const parts = text.split(/\s+/);
      const refId = parts[1];

      if (refId && String(refId) !== String(userId) && !user.referredBy) {
        user.referredBy = String(refId);
        const referrer = getUser(refId);
        referrer.points += 1;

        await tg("sendMessage", {
          chat_id: refId,
          text:
            `🎉 *नया शेयर पॉइंट मिला!*\n` +
            `आपको *+1 पॉइंट* मिला है। कुल पॉइंट्स: \`${referrer.points} / 5\``,
          parse_mode: "Markdown"
        });
      }

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `⚡ *RAPTOR PAY • VIP REWARD BOT*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `नमस्ते *${msg.from?.first_name || "Member"}*! 👋\n\n` +
          `🎯 *5 शेयर = ₹499 सब्सक्रिप्शन कोड*\n` +
          `💳 ऐप में कोड डालते ही सब्सक्रिप्शन लाइव + *अप टू 20 क्रेडिट* वॉलेट में।\n\n` +
          `शुरू करने के लिए नीचे *📢 Join Channels* दबाएं:`,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
      return res.status(200).json({ ok: true });
    }

    await tg("sendMessage", {
      chat_id: chatId,
      text: "⚡ कृपया नीचे दिए गए बटनों का इस्तेमाल करें या `/start` भेजें।",
      parse_mode: "Markdown",
      reply_markup: mainMenu
    });
  }

  return res.status(200).json({ ok: true });
}
