export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("RAPTOR PAY Bot Active");
  }

  try {
    // =========================================================
    // SECOND BOT MODE (?mode=support) - @raptorpayhelp_bot
    // =========================================================
    if (req.query?.mode === "support") {
      const SUPPORT_TOKEN =
        process.env.SUPPORT_BOT_TOKEN || "9133650751:AAGpr6BwY5PS2MA1dMFODGJmIO_dH-2AsKw";
      const SUPPORT_ADMIN_ID = String(process.env.ADMIN_ID || "5358005527");

      const SUPPORT_AI_CONFIG = {
        endpoint: "https://api.cohere.ai/compatibility/v1/chat/completions",
        apiKey: process.env.COHERE_API_KEY || "F6rOc6mb9zXIbOfr69RfyBgFbBMMZ78HCbpLmyGa",
        model: "command-a-03-2025"
      };

      globalThis.__raptorHelpBotState = globalThis.__raptorHelpBotState || {
        adminOnline: false,
        notifiedUsers: {},
        replyMap: {}
      };
      const sState = globalThis.__raptorHelpBotState;

      const tgSupport = async (method, payload) => {
        try {
          const response = await fetch(`https://api.telegram.org/bot${SUPPORT_TOKEN}/${method}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          return await response.json();
        } catch (err) {
          console.error(`Support Telegram API Error (${method}):`, err);
          return { ok: false };
        }
      };

      const detectLang = (text = "") => {
        if (/[\u0900-\u097F]/.test(text)) return "hi";
        const hindiWords =
          /\b(kya|hai|hain|kaise|kahan|kab|kyun|mera|meri|mere|aap|tum|chahiye|nahi|haan|batao|karo|karna|milega|bhejo|sawal|madad|help)\b/i;
        if (hindiWords.test(text)) return "hi";
        return "en";
      };

      const askSupportAI = async (userText, lang) => {
        const systemPrompt =
          lang === "hi"
            ? "आप RaptorPay के सहायक AI सपोर्ट असिस्टेंट हैं। यूज़र के सवाल का स्पष्ट और मददगार जवाब हिंदी में दें।"
            : "You are a helpful AI support assistant for RaptorPay. Answer the user's question clearly and concisely in English.";

        try {
          const resp = await fetch(SUPPORT_AI_CONFIG.endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${SUPPORT_AI_CONFIG.apiKey}`
            },
            body: JSON.stringify({
              model: SUPPORT_AI_CONFIG.model,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userText }
              ],
              temperature: 0.4
            })
          });
          if (!resp.ok) return null;
          const data = await resp.json();
          return data?.choices?.[0]?.message?.content?.trim() || null;
        } catch (err) {
          console.error("Support AI Error:", err);
          return null;
        }
      };

      const msg = req.body?.message;
      if (msg?.text) {
        const chatId = msg.chat.id;
        const senderId = String(msg.from?.id || "");
        const text = msg.text.trim();
        const lang = detectLang(text);
        const fullName =
          [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") || "User";

        if (SUPPORT_ADMIN_ID && senderId === SUPPORT_ADMIN_ID) {
          if (text === "/online") {
            sState.adminOnline = true;
            sState.notifiedUsers = {};
            await tgSupport("sendMessage", {
              chat_id: chatId,
              text: "Admin Status: ONLINE"
            });
            return res.status(200).json({ ok: true });
          }

          if (text === "/offline") {
            sState.adminOnline = false;
            sState.notifiedUsers = {};
            await tgSupport("sendMessage", {
              chat_id: chatId,
              text: "Admin Status: OFFLINE"
            });
            return res.status(200).json({ ok: true });
          }

          if (msg.reply_to_message) {
            const targetUserId = sState.replyMap[msg.reply_to_message.message_id];
            if (targetUserId) {
              await tgSupport("sendMessage", {
                chat_id: targetUserId,
                text: text
              });
              return res.status(200).json({ ok: true });
            }
          }
        }

        if (sState.adminOnline) {
          if (SUPPORT_ADMIN_ID && senderId !== SUPPORT_ADMIN_ID) {
            const fwd = await tgSupport("sendMessage", {
              chat_id: SUPPORT_ADMIN_ID,
              text: `Name: ${fullName}\nID: \`${senderId}\`\nMessage: ${text}`,
              parse_mode: "Markdown"
            });
            if (fwd?.result?.message_id) {
              sState.replyMap[fwd.result.message_id] = senderId;
            }

            if (!sState.notifiedUsers[senderId]) {
              sState.notifiedUsers[senderId] = true;
              await tgSupport("sendMessage", {
                chat_id: chatId,
                text:
                  lang === "hi"
                    ? "एडमिन ऑनलाइन आ गए हैं, अब आप एडमिन के साथ बात कर सकते हैं।"
                    : "Admin is online now, you can chat with the admin."
              });
            }
          }
          return res.status(200).json({ ok: true });
        }

        const aiReply = await askSupportAI(text, lang);
        await tgSupport("sendMessage", {
          chat_id: chatId,
          text:
            aiReply ||
            (lang === "hi"
              ? "एडमिन अभी ऑफलाइन हैं और AI से अभी उत्तर नहीं मिल पाया है, कृपया थोड़ी देर बाद प्रयास करें।"
              : "Admin is currently offline and no AI response could be retrieved right now, please try again shortly.")
        });
      }

      return res.status(200).json({ ok: true });
    }

    // =========================================================
    // MAIN RAPTOR PAY MENU BOT (WITH BACK BUTTON ON EVERY OPTION)
    // =========================================================
    const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
    const botUsername = "raptorpayy_bot";
    const APP_URL = "https://raptorpay.vercel.app/";
    const FIREBASE_DB_URL = "https://quick-pay-3771c-default-rtdb.firebaseio.com";

    const toDbKey = (rawInput) => {
      const cleaned = String(rawInput || "").trim().toLowerCase();
      if (cleaned.includes("@")) {
        return cleaned.replace(/[^a-z0-9]/g, "_");
      }
      return String(rawInput || "").trim();
    };

    const fbBase = () => FIREBASE_DB_URL.replace(/\/+$/, "");

    globalThis.__raptorMenuState = globalThis.__raptorMenuState || {
      users: {}
    };
    const db = globalThis.__raptorMenuState;

    const getUser = (userId) => {
      const id = String(userId);
      if (!db.users[id]) {
        db.users[id] = {
          points: 0,
          bonus: 0,
          linkedId: null,
          awaitingId: false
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

    const hydrateUser = async (userId, user) => {
      if (user.linkedId || !FIREBASE_DB_URL) return;
      try {
        const r = await fetch(`${fbBase()}/botGiveawayUsers/${encodeURIComponent(String(userId))}.json`);
        if (r.ok) {
          const d = await r.json();
          if (d && d.input) {
            user.linkedId = d.input;
          }
        }
      } catch {}
    };

    const mainMenuKeyboard = {
      inline_keyboard: [
        [
          { text: "🎁 Claim ID", callback_data: "opt_claim_id" },
          { text: "👑 Membership", callback_data: "opt_membership" }
        ],
        [
          { text: "💰 Wallet", callback_data: "opt_wallet" },
          { text: "🪪 Linked IDs", callback_data: "opt_linked_ids" }
        ],
        [
          { text: "👥 Refer & Earn", callback_data: "opt_refer" },
          { text: "❓ How It Works", callback_data: "opt_how_it_works" }
        ],
        [
          { text: "💬 Support", callback_data: "opt_support" },
          { text: "🚀 Apply Now", url: APP_URL }
        ]
      ]
    };

    const backKeyboard = {
      inline_keyboard: [[{ text: "⬅️ Back", callback_data: "back_main" }]]
    };

    const buildMenuText = (user) => {
      const linkedLabel = user.linkedId ? `\`${user.linkedId}\`` : "Not Linked";
      return (
        `⚡ *RAPTOR PAY MENU*\n` +
        `━━━━━━━━━━━━━━━\n` +
        `⏳ Offer Valid Till January 2027 Only\n` +
        `(Expires After Jan 2027)\n\n` +
        `⭐ Points: ${user.points}\n` +
        `🎁 Bonus: ₹${user.bonus}\n` +
        `🔒 Linked ID: ${linkedLabel}\n\n` +
        `Select an option below:`
      );
    };

    const sendOrEditMainMenu = async (chatId, user, messageId = null) => {
      user.awaitingId = false;
      const text = buildMenuText(user);
      if (messageId) {
        await tg("editMessageText", {
          chat_id: chatId,
          message_id: messageId,
          text,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
        });
      } else {
        await tg("sendMessage", {
          chat_id: chatId,
          text,
          parse_mode: "Markdown",
          reply_markup: mainMenuKeyboard
        });
      }
    };

    const showOptionScreen = async (chatId, messageId, text, extraRows = []) => {
      await tg("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            ...extraRows,
            [{ text: "⬅️ Back", callback_data: "back_main" }]
          ]
        }
      });
    };

    const body = req.body || {};

    if (body.callback_query) {
      const cq = body.callback_query;
      const chatId = cq.message?.chat?.id;
      const messageId = cq.message?.message_id;
      const userId = cq.from?.id;
      const data = cq.data;

      await tg("answerCallbackQuery", { callback_query_id: cq.id });
      if (!chatId || !userId || !messageId) return res.status(200).json({ ok: true });

      const user = getUser(userId);
      await hydrateUser(userId, user);

      if (data === "back_main") {
        await sendOrEditMainMenu(chatId, user, messageId);
        return res.status(200).json({ ok: true });
      }

      if (data === "opt_claim_id") {
        if (user.linkedId) {
          await showOptionScreen(
            chatId,
            messageId,
            `🎁 *CLAIM ID*\n━━━━━━━━━━━━━━━\n` +
              `आपकी ID पहले से लिंक है: \`${user.linkedId}\`\n` +
              `दोबारा ID लगाने की ज़रूरत नहीं है।`
          );
        } else {
          user.awaitingId = true;
          await showOptionScreen(
            chatId,
            messageId,
            `🎁 *CLAIM ID*\n━━━━━━━━━━━━━━━\n` +
              `अपना *RaptorPay UID* या *Email* यहाँ टाइप करके भेजें।`
          );
        }
        return res.status(200).json({ ok: true });
      }

      if (data === "opt_membership") {
        await showOptionScreen(
          chatId,
          messageId,
          `👑 *MEMBERSHIP*\n━━━━━━━━━━━━━━━\n` +
            `• Bronze (₹49 / 30 days) — 2 Points\n` +
            `• Silver (₹99 / 30 days) — 3 Points\n` +
            `• Gold (₹199 / 30 days) — 5 Points\n` +
            `• Developer (₹399 / 30 days) — 10 Points\n` +
            `• Unlimited (₹499 / 30 days) — 15 Points\n\n` +
            `⏳ Offer Valid Till January 2027 Only`
        );
        return res.status(200).json({ ok: true });
      }

      if (data === "opt_wallet") {
        await showOptionScreen(
          chatId,
          messageId,
          `💰 *WALLET*\n━━━━━━━━━━━━━━━\n` +
            `⭐ Points: ${user.points}\n` +
            `🎁 Bonus: ₹${user.bonus}\n` +
            `🔒 Linked ID: ${user.linkedId ? `\`${user.linkedId}\`` : "Not Linked"}`
        );
        return res.status(200).json({ ok: true });
      }

      if (data === "opt_linked_ids") {
        await showOptionScreen(
          chatId,
          messageId,
          `🪪 *LINKED IDs*\n━━━━━━━━━━━━━━━\n` +
            `Linked ID: ${user.linkedId ? `\`${user.linkedId}\`` : "Not Linked"}`
        );
        return res.status(200).json({ ok: true });
      }

      if (data === "opt_refer") {
        const refLink = `https://t.me/${botUsername}?start=${userId}`;
        await showOptionScreen(
          chatId,
          messageId,
          `👥 *REFER & EARN*\n━━━━━━━━━━━━━━━\n` +
            `⭐ Your Points: ${user.points}\n\n` +
            `आपका रेफरल लिंक:\n\`${refLink}\``
        );
        return res.status(200).json({ ok: true });
      }

      if (data === "opt_how_it_works") {
        await showOptionScreen(
          chatId,
          messageId,
          `❓ *HOW IT WORKS*\n━━━━━━━━━━━━━━━\n` +
            `1. *Claim ID* से अपना RaptorPay UID या Email जोड़ें।\n` +
            `2. *Refer & Earn* से पॉइंट्स बढ़ाएं।\n` +
            `3. *Membership* और *Wallet* में अपनी डिटेल्स देखें।`
        );
        return res.status(200).json({ ok: true });
      }

      if (data === "opt_support") {
        await showOptionScreen(
          chatId,
          messageId,
          `💬 *SUPPORT*\n━━━━━━━━━━━━━━━\n` +
            `सपोर्ट के लिए संपर्क करें: @raptorpayhelp_bot`
        );
        return res.status(200).json({ ok: true });
      }

      return res.status(200).json({ ok: true });
    }

    const msg = body.message;
    if (msg?.text) {
      const chatId = msg.chat.id;
      const userId = msg.from?.id;
      const text = msg.text.trim();
      const user = getUser(userId);
      await hydrateUser(userId, user);

      if (text.startsWith("/start")) {
        const refId = text.split(/\s+/)[1];
        if (refId && String(refId) !== String(userId)) {
          const refUser = getUser(refId);
          refUser.points += 1;
        }
        await sendOrEditMainMenu(chatId, user);
        return res.status(200).json({ ok: true });
      }

      if (user.awaitingId) {
        user.linkedId = text;
        user.awaitingId = false;

        if (FIREBASE_DB_URL) {
          const dbKey = toDbKey(text);
          try {
            await fetch(`${fbBase()}/botGiveawayUsers/${encodeURIComponent(String(userId))}.json`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ input: text, dbKey, updatedAt: new Date().toISOString() })
            });
          } catch {}
        }

        await tg("sendMessage", {
          chat_id: chatId,
          text: `🎁 *CLAIM ID*\n━━━━━━━━━━━━━━━\nID लिंक हो गई है: \`${text}\``,
          parse_mode: "Markdown",
          reply_markup: backKeyboard
        });
        return res.status(200).json({ ok: true });
      }

      await sendOrEditMainMenu(chatId, user);
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Handler Error:", err);
    return res.status(200).json({ ok: true });
  }
}
