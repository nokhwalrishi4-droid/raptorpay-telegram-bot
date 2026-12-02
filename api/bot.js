export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("⚡ RaptorPay Bot Webhook Active");
  }

  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
  const adminId = process.env.ADMIN_ID || "5358005527";
  const botUsername = "raptorpayy_bot";

  // मुख्य अनिवार्य चैनल (ऑटोमैटिक जॉइन चेक के लिए)
  const MAIN_CHANNEL = {
    name: "RaptorPay Official",
    username: "@raptorpay",
    url: "https://t.me/raptorpay"
  };

  // प्राइवेट हिस्ट्री चैनल लिंक
  const PRIVATE_HISTORY_CHANNEL = {
    name: "RaptorPay History Channel",
    url: "https://t.me/+QyUcMHb-LOgzYjBl"
  };

  // सिंगल-यूज 1,000 यूजर माइलस्टोन कोड पूल
  const CODE_POOL = [
    "RP1000-ALPHA-01",
    "RP1000-BETA-02",
    "RP1000-GAMMA-03",
    "RP1000-DELTA-04",
    "RP1000-OMEGA-05"
  ];

  // यहाँ अपनी कस्टम/मैन्युअल ट्रांजैक्शन हिस्ट्री कभी भी अपडेट कर सकते हैं
  const CUSTOM_TRANSACTION_HISTORY = [
    "🟢 #TXN9041 | ₹199 Giveaway Benefit | Verified | Today",
    "🟢 #TXN9038 | ₹99 Cashback Pass | Credited | Yesterday",
    "🟡 #TXN9032 | 1,000 Milestone Batch | Active | Recent"
  ];

  globalThis.__raptorState = globalThis.__raptorState || {
    userCodes: {},
    usedCodes: new Set(),
    referrals: {},
    referredBy: {},
    supportWaiting: new Set()
  };
  const state = globalThis.__raptorState;

  const tg = async (method, payload) => {
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      return await response.json();
    } catch (err) {
      console.error(`Telegram API error (${method}):`, err);
      return { ok: false };
    }
  };

  const mainMenu = {
    inline_keyboard: [
      [
        { text: "🎁 Claim Code", callback_data: "claim_code" },
        { text: "✅ Verify / Channels", callback_data: "verify_channels" }
      ],
      [
        { text: "👥 Refer & Unlock", callback_data: "refer_unlock" },
        { text: "📜 Transaction History", callback_data: "tx_history" }
      ],
      [
        { text: "📖 How It Works", callback_data: "how_it_works" },
        { text: "📞 Contact Support", callback_data: "contact_support" }
      ]
    ]
  };

  const isMainChannelJoined = async (userId) => {
    const checkRes = await tg("getChatMember", {
      chat_id: MAIN_CHANNEL.username,
      user_id: userId
    });
    const status = checkRes?.result?.status;
    return ["creator", "administrator", "member", "restricted"].includes(status);
  };

  const assignSingleUseCode = (userId) => {
    const uid = String(userId);
    if (state.userCodes[uid]) {
      return { alreadyClaimed: true, code: state.userCodes[uid] };
    }
    const availableCode = CODE_POOL.find((c) => !state.usedCodes.has(c));
    if (!availableCode) {
      return { alreadyClaimed: false, code: null };
    }
    state.usedCodes.add(availableCode);
    state.userCodes[uid] = availableCode;
    return { alreadyClaimed: false, code: availableCode };
  };

  const sendJoinPrompt = async (chatId, reasonText) => {
    await tg("sendMessage", {
      chat_id: chatId,
      text:
        `🔒 *चैनल वेरिफिकेशन ज़रूरी है*\n\n` +
        `${reasonText}\n\n` +
        `1️⃣ पहले *${MAIN_CHANNEL.name}* जॉइन करें।\n` +
        `2️⃣ फिर *Check Again* दबाएं।`,
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [{ text: `📢 Join ${MAIN_CHANNEL.name}`, url: MAIN_CHANNEL.url }],
          [{ text: "🔄 Check Again", callback_data: "verify_channels" }],
          [{ text: "🏠 Main Menu", callback_data: "main_menu" }]
        ]
      }
    });
  };

  const body = req.body || {};

  // 1. Inline बटन क्लिक (Callback Query)
  if (body.callback_query) {
    const cq = body.callback_query;
    const chatId = cq.message?.chat?.id;
    const userId = cq.from?.id;
    const data = cq.data;

    await tg("answerCallbackQuery", { callback_query_id: cq.id });

    if (!chatId || !userId) {
      return res.status(200).json({ ok: true });
    }

    if (data === "main_menu") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "⚡ *RAPTOR PAY — 1,000 User Giveaway Hub*\n\n✨ नीचे दिए गए बटनों से अपना रिवॉर्ड और फीचर्स एक्सेस करें:",
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "verify_channels") {
      const joined = await isMainChannelJoined(userId);
      if (joined) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `✅ *चैनल वेरिफिकेशन सफल!*\n\n` +
            `• *Main Channel:* ${MAIN_CHANNEL.name} (Verified ✓)\n` +
            `• *History Channel:* ${PRIVATE_HISTORY_CHANNEL.url}\n\n` +
            `🎁 अब आप *Claim Code* दबाकर अपना कोड ले सकते हैं।`,
          parse_mode: "Markdown",
          reply_markup: mainMenu
        });
      } else {
        await sendJoinPrompt(
          chatId,
          `आपने अभी तक *${MAIN_CHANNEL.name}* (${MAIN_CHANNEL.username}) जॉइन नहीं किया है।`
        );
      }
    } else if (data === "claim_code") {
      const joined = await isMainChannelJoined(userId);
      if (!joined) {
        await sendJoinPrompt(
          chatId,
          `कोड अनलॉक करने से पहले *${MAIN_CHANNEL.name}* जॉइन करना अनिवार्य है।`
        );
        return res.status(200).json({ ok: true });
      }

      const result = assignSingleUseCode(userId);
      if (!result.code) {
        await tg("sendMessage", {
          chat_id: chatId,
          text: "⚠️ *कोड समाप्त*\n\nफिलहाल सभी उपलब्ध कोड जारी हो चुके हैं। नए बैच के लिए अपडेट का इंतज़ार करें।",
          parse_mode: "Markdown",
          reply_markup: mainMenu
        });
      } else if (result.alreadyClaimed) {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `🎟️ *आपका पहले से जारी सिंगल-यूज कोड*\n\n` +
            `\`${result.code}\`\n\n` +
            `⚠️ *नोट:* प्रत्येक यूजर को सिर्फ एक ही कोड मिलता है।`,
          parse_mode: "Markdown",
          reply_markup: mainMenu
        });
      } else {
        await tg("sendMessage", {
          chat_id: chatId,
          text:
            `🎉 *बधाई हो! आपका सिंगल-यूज कोड तैयार है*\n\n` +
            `🔑 *Code:* \`${result.code}\`\n` +
            `📜 *History Channel:* ${PRIVATE_HISTORY_CHANNEL.url}\n\n` +
            `इसे कॉपी करें और RaptorPay में इस्तेमाल करें।`,
          parse_mode: "Markdown",
          reply_markup: mainMenu
        });
      }
    } else if (data === "refer_unlock") {
      const refCount = state.referrals[String(userId)] || 0;
      const inviteLink = `https://t.me/${botUsername}?start=${userId}`;
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `👥 *Refer & Unlock*\n\n` +
          `• *आपके रेफरल:* ${refCount}\n` +
          `• *आपका रेफरल लिंक:*\n\`${inviteLink}\`\n\n` +
          `इस लिंक को दोस्तों के साथ शेयर करें और रिवॉर्ड अनलॉक करें।`,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "tx_history") {
      const listText = CUSTOM_TRANSACTION_HISTORY.join("\n");
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `📜 *Transaction History*\n\n` +
          `${listText}\n\n` +
          `🔒 *Private History Channel:*\n${PRIVATE_HISTORY_CHANNEL.url}`,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "how_it_works") {
      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `📖 *How It Works*\n\n` +
          `1️⃣ *${MAIN_CHANNEL.name}* जॉइन करें और *Verify / Channels* से चेक करें।\n` +
          `2️⃣ *Claim Code* दबाकर अपना सिंगल-यूज कोड कॉपी करें।\n` +
          `3️⃣ *Refer & Unlock* से लिंक शेयर करें और *Transaction History* में अपडेट देखें।`,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "contact_support") {
      // Contact Support फिलहाल लाइव नहीं किया गया है (बाद में अपडेट किया जाएगा)
      await tg("sendMessage", {
        chat_id: chatId,
        text: "⏳ *Contact Support*\n\nसपोर्ट सेक्शन फिलहाल लाइव नहीं है। जल्द ही अपडेट किया जाएगा।",
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    }

    return res.status(200).json({ ok: true });
  }

  // 2. सामान्य टेक्स्ट मैसेज / /start
  const msg = body.message;
  if (msg?.text) {
    const chatId = msg.chat.id;
    const userId = msg.from?.id;
    const text = msg.text.trim();

    if (text.startsWith("/start")) {
      const parts = text.split(/\s+/);
      const referrerId = parts[1];

      if (referrerId && String(referrerId) !== String(userId) && !state.referredBy[String(userId)]) {
        state.referredBy[String(userId)] = String(referrerId);
        state.referrals[String(referrerId)] = (state.referrals[String(referrerId)] || 0) + 1;
      }

      await tg("sendMessage", {
        chat_id: chatId,
        text:
          `✨ *⚡ RAPTOR PAY BOT ⚡* ✨\n` +
          `━━━━━━━━━━━━━━━\n` +
          `🎉 *1,000 User Milestone Giveaway* में आपका स्वागत है!\n\n` +
          `📢 *Main Channel:* ${MAIN_CHANNEL.username}\n` +
          `🔒 *History Channel:* ${PRIVATE_HISTORY_CHANNEL.url}\n\n` +
          `नीचे दिए गए बटनों का इस्तेमाल करें:`,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
      return res.status(200).json({ ok: true });
    }

    // Contact Support लाइव न होने के कारण सामान्य टेक्स्ट मैसेज को सपोर्ट फॉरवर्ड नहीं किया जा रहा है
    await tg("sendMessage", {
      chat_id: chatId,
      text: "ℹ️ कृपया नीचे दिए गए बटनों का इस्तेमाल करें (`/start` से मेन्यू खोलें)।",
      reply_markup: mainMenu
    });
  }

  return res.status(200).json({ ok: true });
}
