export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("Bot webhook endpoint is active");
  }

  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
  const adminId = process.env.ADMIN_ID || "5358005527";

  const tg = async (method, payload) => {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return response.json();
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

  const body = req.body || {};

  // 1. बटन क्लिक (Callback Query) संभालना
  if (body.callback_query) {
    const cq = body.callback_query;
    const chatId = cq.message?.chat?.id;
    const data = cq.data;

    await tg("answerCallbackQuery", { callback_query_id: cq.id });

    if (data === "claim_code") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "🎁 *Claim Code*\n\nयहाँ वेरिफिकेशन और चैनल चेक पूरा होने के बाद आपका कॉपी करने लायक कोड दिखेगा।",
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "verify_channels") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "✅ *Verify / Channels*\n\nसभी जरूरी चैनलों और डिवाइस वेरिफिकेशन की जांच यहाँ होगी।",
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "refer_unlock") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: `👥 *Refer & Unlock*\n\nआपका रेफरल लिंक:\n\`https://t.me/${cq.message?.chat?.username || "YourBot"}?start=${cq.from.id}\``,
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "tx_history") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "📜 *Transaction History*\n\nयहाँ आपकी कस्टम/मैन्युअल ट्रांजैक्शन हिस्ट्री दिखेगी।",
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "how_it_works") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "📖 *How It Works*\n\n1. सभी चैनल जॉइन करें और वेरिफिकेशन पूरा करें।\n2. कोड कॉपी करें और ऐप में डालें।\n3. ₹99/₹199 फ्री बेनिफिट या प्रीमियम रिवॉर्ड पाएं।",
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    } else if (data === "contact_support") {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "📞 *Contact Support*\n\nकृपया अपना मैसेज या समस्या यहाँ लिखें।",
        parse_mode: "Markdown",
        reply_markup: mainMenu
      });
    }

    return res.status(200).json({ ok: true });
  }

  // 2. सामान्य मैसेज / /start संभालना
  const msg = body.message;
  if (msg?.text) {
    const chatId = msg.chat.id;

    if (msg.text.startsWith("/start")) {
      await tg("sendMessage", {
        chat_id: chatId,
        text: "👋 नमस्ते! बॉट सक्रिय है। नीचे दिए गए बटनों का इस्तेमाल करें:",
        reply_markup: mainMenu
      });
    } else if (adminId && String(chatId) !== String(adminId)) {
      await tg("sendMessage", {
        chat_id: adminId,
        text: `📩 *नया यूजर मैसेज*\n\n*User ID:* \`${msg.from.id}\`\n*Name:* ${msg.from.first_name || ""}\n*Message:* ${msg.text}`,
        parse_mode: "Markdown"
      });
      await tg("sendMessage", {
        chat_id: chatId,
        text: "✅ आपका मैसेज सपोर्ट टीम को भेज दिया गया है।",
        reply_markup: mainMenu
      });
    }
  }

  return res.status(200).json({ ok: true });
}
