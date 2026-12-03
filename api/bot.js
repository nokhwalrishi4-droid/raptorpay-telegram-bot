export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("RAPTOR PAY Bot Active");
  }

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
        console.error("Support Telegram API Error:", err);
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
          await tgSupport("sendMessage", { chat_id: chatId, text: "Admin Status: ONLINE" });
          return res.status(200).json({ ok: true });
        }

        if (text === "/offline") {
          sState.adminOnline = false;
          sState.notifiedUsers = {};
          await tgSupport("sendMessage", { chat_id: chatId, text: "Admin Status: OFFLINE" });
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
  // MAIN RAPTOR PAY MENU BOT
  // =========================================================
  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";
  const botUsername = "raptorpayy_bot";
  const APP_URL = "https://raptorpay.vercel.app/";
  const FIREBASE_DB_URL = "https://quick-pay-3771c-default-rtdb.firebaseio.com";

  const PLANS = {
    p49: {
      key: "p49",
      planId: "bronze",
      title: "Bronze (₹49 / 30d)",
      pointsRequired: 15,
      bonusAmount: 10,
      code: "RP-BRONZE-49"
    },
    p99: {
      key: "p99",
      planId: "silver",
      title: "Silver (₹99 / 30d)",
      pointsRequired: 20,
      bonusAmount: 20,
      code: "RP-SILVER-99"
    },
    p199: {
      key: "p199",
      planId: "gold",
      title: "Gold (₹199 / 30d)",
      pointsRequired: 55,
      bonusAmount: 30,
      code: "RP-GOLD-199-FREE",
      freeForAll: true
    },
    p299: {
      key: "p299",
      planId: "plus",
      title: "Plus (₹299 / 30d)",
      pointsRequired: 100,
      bonusAmount: 50,
      code: "RP-PLUS-299"
    },
    p399: {
      key: "p399",
      planId: "developer",
      title: "Developer (₹399 / 30d)",
      pointsRequired: 150,
      bonusAmount: 75,
      code: "RP-DEV-399"
    },
    p499: {
      key: "p499",
      planId: "unlimited",
      title: "Unlimited (₹499 / 30d)",
      pointsRequired: 200,
      bonusAmount: 100,
      code: "RP-UNLIMITED-499"
    }
  };

  const toDbKey = (rawInput) => {
    const cleaned = String(rawInput || "").trim().toLowerCase();
    if (cleaned.includes("@")) {
      return cleaned.replace(/[^a-z0-9]/g, "_");
    }
    return String(rawInput || "").trim();
  };

  const fbBase = () => FIREBASE_DB_URL.replace(/\/+$/, "");

  globalThis.__raptorMenuState = globalThis.__raptorMenuState || {
    users: {},
    referredBySet: new Set()
  };
  const db = globalThis.__raptorMenuState;

  const getUser = (userId) => {
    const id = String(userId);
    if (!db.users[id]) {
      db.users[id] = {
        points: 0,
        bonus: 0,
        linkedId: null,
        activeMembership: null,
        free199Claimed: false,
        awaitingId: false,
        pendingPlanKey: null,
        lastBotMsgId: null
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
      console.error("Main Bot API Error:", err);
      return { ok: false };
    }
  };

  const hydrateUser = async (userId, user) => {
    if (!FIREBASE_DB_URL) return;
    try {
      if (!user.linkedId) {
        const r = await fetch(`${fbBase()}/botGiveawayUsers/${encodeURIComponent(String(userId))}.json`);
        if (r.ok) {
          const d = await r.json();
          if (d && d.input) {
            user.linkedId = d.input;
          }
        }
      }
      const uRes = await fetch(`${fbBase()}/botMenuProfile/${encodeURIComponent(String(userId))}.json`);
      if (uRes.ok) {
        const uData = await uRes.json();
        if (uData) {
          if (typeof uData.points === "number" && uData.points > user.points) {
            user.points = uData.points;
          }
          if (typeof uData.bonus === "number" && uData.bonus > user.bonus) {
            user.bonus = uData.bonus;
          }
          if (uData.activeMembership && !user.activeMembership) {
            user.activeMembership = uData.activeMembership;
          }
          if (uData.free199Claimed) {
            user.free199Claimed = true;
          }
        }
      }
    } catch {}
  };

  const saveUserProfile = async (userId, user) => {
    if (!FIREBASE_DB_URL) return;
    try {
      await fetch(`${fbBase()}/botMenuProfile/${encodeURIComponent(String(userId))}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          points: user.points,
          bonus: user.bonus,
          linkedId: user.linkedId,
          activeMembership: user.activeMembership,
          free199Claimed: user.free199Claimed,
          updatedAt: new Date().toISOString()
        })
      });
    } catch {}
  };

  const pushAutoRewardToRaptorApp = async ({ linkedId, telegramId, plan, isFreePromo = false }) => {
    if (!FIREBASE_DB_URL || !linkedId) return false;
    const dbKey = toDbKey(linkedId);
    const safeKey = encodeURIComponent(dbKey);
    const rewardKey = `tg_plan_${Date.now()}_${String(telegramId).replace(/[^0-9a-zA-Z_-]/g, "")}`;
    try {
      const res = await fetch(`${fbBase()}/botRewards/${safeKey}/${rewardKey}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: isFreePromo ? 0 : Number(plan.bonusAmount || 0),
          kind: isFreePromo ? "free_199_membership" : "membership_bonus",
          planId: plan.planId,
          planTitle: plan.title,
          code: plan.code,
          months: 1,
          autoApply: true,
          claimed: true,
          source: "RaptorPay Telegram Bot",
          telegramId: String(telegramId),
          input: String(linkedId).trim(),
          createdAt: Date.now()
        })
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const deletePrevious = async (chatId, user, cqMsgId = null) => {
    const ids = new Set([cqMsgId, user.lastBotMsgId].filter(Boolean));
    for (const mid of ids) {
      await tg("deleteMessage", { chat_id: chatId, message_id: mid });
    }
    user.lastBotMsgId = null;
  };

  const sendTracked = async (chatId, user, text, replyMarkup) => {
    const sent = await tg("sendMessage", {
      chat_id: chatId,
      text,
      reply_markup: replyMarkup
    });
    if (sent?.result?.message_id) {
      user.lastBotMsgId = sent.result.message_id;
    }
  };

  const mainMenuKeyboard = {
    inline_keyboard: [
      [
        { text: "🎯 Claim ID", callback_data: "opt_claim_id" },
        { text: "👑 Membership", callback_data: "opt_membership" }
      ],
      [
        { text: "💎 Wallet", callback_data: "opt_wallet" },
        { text: "🔗 Linked IDs", callback_data: "opt_linked_ids" }
      ],
      [
        { text: "🚀 Refer & Earn", callback_data: "opt_refer" },
        { text: "⚡ How It Works", callback_data: "opt_how_it_works" }
      ],
      [
        { text: "🎧 Support", callback_data: "opt_support" },
        { text: "🌐 Apply Now", url: APP_URL }
      ]
    ]
  };

  const backKeyboard = {
    inline_keyboard: [[{ text: "⬅️ Back", callback_data: "back_main" }]]
  };

  const membershipKeyboard = {
    inline_keyboard: [
      [{ text: "🥉 Bronze (₹49 / 30d) • 15 Coins", callback_data: "buy_plan_p49" }],
      [{ text: "🥈 Silver (₹99 / 30d) • 20 Coins", callback_data: "buy_plan_p99" }],
      [{ text: "🥇 Gold (₹199 / 30d) • FREE / 55 Coins", callback_data: "buy_plan_p199" }],
      [{ text: "💠 Plus (₹299 / 30d) • 100 Coins", callback_data: "buy_plan_p299" }],
      [{ text: "💻 Developer (₹399 / 30d) • 150 Coins", callback_data: "buy_plan_p399" }],
      [{ text: "♾️ Unlimited (₹499 / 30d) • 200 Coins", callback_data: "buy_plan_p499" }],
      [{ text: "⬅️ Back", callback_data: "back_main" }]
    ]
  };

  const sendMainMenu = async (chatId, user) => {
    user.awaitingId = false;
    user.pendingPlanKey = null;
    const text =
      `⚡ RAPTOR PAY MENU\n` +
      `━━━━━━━━━━━━━━━\n` +
      `⏳ Offer Valid Till January 2027 Only\n` +
      `(Expires After Jan 2027)\n\n` +
      `🪙 Coins: ${user.points}\n` +
      `🎁 Bonus: ₹${user.bonus}\n` +
      `🔗 Linked ID: ${user.linkedId || "Not Linked"}\n` +
      `👑 Plan: ${user.activeMembership || "None"}\n\n` +
      `Select an option below:`;

    await sendTracked(chatId, user, text, mainMenuKeyboard);
  };

  const applyFree199IfNeeded = async (userId, user) => {
    if (!user.linkedId || user.free199Claimed) return false;
    user.free199Claimed = true;
    if (!user.activeMembership) {
      user.activeMembership = PLANS.p199.title;
    }
    await saveUserProfile(userId, user);
    return await pushAutoRewardToRaptorApp({
      linkedId: user.linkedId,
      telegramId: userId,
      plan: PLANS.p199,
      isFreePromo: true
    });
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
    await hydrateUser(userId, user);
    await deletePrevious(chatId, user, cqMsgId);

    if (data === "back_main") {
      await sendMainMenu(chatId, user);
      return res.status(200).json({ ok: true });
    }

    if (data === "opt_claim_id") {
      if (user.linkedId) {
        const synced = await applyFree199IfNeeded(userId, user);
        await sendTracked(
          chatId,
          user,
          `🎯 CLAIM ID\n━━━━━━━━━━━━━━━\n` +
            `Your RaptorPay ID / Email is permanently saved:\n` +
            `🔗 ${user.linkedId}\n\n` +
            `🎁 Free ₹199 Plan: ${user.free199Claimed ? "Active & Synced" : synced ? "Auto-Synced to App" : "Ready"}\n` +
            `🎟️ Free ₹199 Code: ${PLANS.p199.code}\n` +
            `It is locked and cannot be entered again.`,
          backKeyboard
        );
      } else {
        user.awaitingId = true;
        user.pendingPlanKey = null;
        await sendTracked(
          chatId,
          user,
          `🎯 CLAIM ID\n━━━━━━━━━━━━━━━\n` +
            `Send your RaptorPay UID or Email ID once.\n` +
            `• Saved permanently (one-time only)\n` +
            `• ₹199 plan auto-syncs FREE to your RaptorPay main app\n` +
            `• You can also claim codes here`,
          backKeyboard
        );
      }
      return res.status(200).json({ ok: true });
    }

    if (data === "opt_membership") {
      await sendTracked(
        chatId,
        user,
        `👑 MEMBERSHIP PLANS\n━━━━━━━━━━━━━━━\n` +
          `🪙 Your Coins: ${user.points}\n` +
          `🔗 Linked ID: ${user.linkedId || "Not Linked"}\n` +
          `🎁 ₹199 Plan: FREE for all users (auto-syncs to main app)\n\n` +
          `Coin Requirements:\n` +
          `• Bronze (₹49): 15 Coins\n` +
          `• Silver (₹99): 20 Coins\n` +
          `• Gold (₹199): FREE / 55 Coins\n` +
          `• Plus (₹299): 100 Coins\n` +
          `• Developer (₹399): 150 Coins\n` +
          `• Unlimited (₹499): 200 Coins\n\n` +
          `Tap a plan button below:`,
        membershipKeyboard
      );
      return res.status(200).json({ ok: true });
    }

    if (data && data.startsWith("buy_plan_")) {
      const planKey = data.replace("buy_plan_", "");
      const plan = PLANS[planKey];
      if (!plan) {
        await sendMainMenu(chatId, user);
        return res.status(200).json({ ok: true });
      }

      if (!user.linkedId) {
        user.awaitingId = true;
        user.pendingPlanKey = planKey;
        await sendTracked(
          chatId,
          user,
          `🔗 LINK ID REQUIRED\n━━━━━━━━━━━━━━━\n` +
            `Please enter your RaptorPay UID or Email ID once so we can auto-sync to your main RaptorPay app.`,
          backKeyboard
        );
        return res.status(200).json({ ok: true });
      }

      // Special case: ₹199 plan is free for all users (auto-syncs to main app + gives code)
      if (plan.key === "p199") {
        const synced = await applyFree199IfNeeded(userId, user);
        if (!user.activeMembership) {
          user.activeMembership = plan.title;
        }
        await saveUserProfile(userId, user);
        await sendTracked(
          chatId,
          user,
          `🎉 GOLD (₹199) FREE UNLOCKED\n━━━━━━━━━━━━━━━\n` +
            `👑 Plan: ${plan.title}\n` +
            `🎟️ Claim Code: ${plan.code}\n` +
            `🔗 Linked ID: ${user.linkedId}\n` +
            `⚡ Main App Sync: ${synced || user.free199Claimed ? "Auto-Updated in RaptorPay App" : "Queued"}`,
          {
            inline_keyboard: [
              [{ text: "👑 Back to Plans", callback_data: "opt_membership" }],
              [{ text: "⬅️ Back", callback_data: "back_main" }]
            ]
          }
        );
        return res.status(200).json({ ok: true });
      }

      if (user.points < plan.pointsRequired) {
        const needed = plan.pointsRequired - user.points;
        await sendTracked(
          chatId,
          user,
          `⚠️ NOT ENOUGH COINS\n━━━━━━━━━━━━━━━\n` +
            `Plan: ${plan.title}\n` +
            `Required Coins: ${plan.pointsRequired}\n` +
            `Your Coins: ${user.points}\n` +
            `You need ${needed} more coin(s) to unlock this membership.`,
          {
            inline_keyboard: [
              [{ text: "👑 Back to Plans", callback_data: "opt_membership" }],
              [{ text: "⬅️ Back", callback_data: "back_main" }]
            ]
          }
        );
        return res.status(200).json({ ok: true });
      }

      user.points -= plan.pointsRequired;
      user.bonus += plan.bonusAmount;
      user.activeMembership = plan.title;
      await saveUserProfile(userId, user);
      const synced = await pushAutoRewardToRaptorApp({
        linkedId: user.linkedId,
        telegramId: userId,
        plan,
        isFreePromo: false
      });

      await sendTracked(
        chatId,
        user,
        `🎉 MEMBERSHIP UNLOCKED\n━━━━━━━━━━━━━━━\n` +
          `👑 Plan: ${plan.title}\n` +
          `🎟️ Claim Code: ${plan.code}\n` +
          `🎁 Bonus Added: +₹${plan.bonusAmount}\n` +
          `🪙 Remaining Coins: ${user.points}\n` +
          `🔗 Linked ID: ${user.linkedId}\n` +
          `⚡ Main App Sync: ${synced ? "Auto-Updated in RaptorPay App" : "Queued"}`,
        {
          inline_keyboard: [
            [{ text: "👑 Back to Plans", callback_data: "opt_membership" }],
            [{ text: "⬅️ Back", callback_data: "back_main" }]
          ]
        }
      );
      return res.status(200).json({ ok: true });
    }

    if (data === "opt_wallet") {
      await sendTracked(
        chatId,
        user,
        `💎 WALLET\n━━━━━━━━━━━━━━━\n` +
          `🪙 Coins: ${user.points}\n` +
          `🎁 Bonus: ₹${user.bonus}\n` +
          `👑 Active Plan: ${user.activeMembership || "None"}\n` +
          `🔗 Linked ID: ${user.linkedId || "Not Linked"}`,
        backKeyboard
      );
      return res.status(200).json({ ok: true });
    }

    if (data === "opt_linked_ids") {
      await sendTracked(
        chatId,
        user,
        `🔗 LINKED IDs\n━━━━━━━━━━━━━━━\n` +
          `Status: ${user.linkedId ? "Saved & Locked" : "Not Linked"}\n` +
          `Email / UID: ${user.linkedId || "Not Linked"}`,
        backKeyboard
      );
      return res.status(200).json({ ok: true });
    }

    if (data === "opt_refer") {
      const refLink = `https://t.me/${botUsername}?start=${userId}`;
      await sendTracked(
        chatId,
        user,
        `🚀 REFER & EARN\n━━━━━━━━━━━━━━━\n` +
          `🪙 Your Coins: ${user.points}\n` +
          `🎁 Total Bonus: ₹${user.bonus}\n\n` +
          `🏆 Coin Milestones:\n` +
          `• Bronze (₹49): 15 Coins\n` +
          `• Silver (₹99): 20 Coins\n` +
          `• Gold (₹199): FREE / 55 Coins\n` +
          `• Plus (₹299): 100 Coins\n` +
          `• Developer (₹399): 150 Coins\n` +
          `• Unlimited (₹499): 200 Coins\n\n` +
          `🔗 Your Referral Link:\n${refLink}`,
        backKeyboard
      );
      return res.status(200).json({ ok: true });
    }

    if (data === "opt_how_it_works") {
      await sendTracked(
        chatId,
        user,
        `⚡ HOW IT WORKS\n━━━━━━━━━━━━━━━\n` +
          `1️⃣ Tap 🎯 Claim ID and link your Email or UID once.\n` +
          `2️⃣ ₹199 Gold plan auto-syncs FREE to your RaptorPay main app.\n` +
          `3️⃣ Collect coins via 🚀 Refer & Earn.\n` +
          `4️⃣ Open 👑 Membership to claim codes when you have enough coins.`,
        backKeyboard
      );
      return res.status(200).json({ ok: true });
    }

    if (data === "opt_support") {
      await sendTracked(
        chatId,
        user,
        `🎧 SUPPORT\n━━━━━━━━━━━━━━━\n` +
          `Need help? Contact @raptorpayhelp_bot`,
        backKeyboard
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
      const refPairKey = `${String(refId)}_${String(userId)}`;
      if (
        refId &&
        String(refId) !== String(userId) &&
        !db.referredBySet.has(refPairKey)
      ) {
        db.referredBySet.add(refPairKey);
        const refUser = getUser(refId);
        await hydrateUser(refId, refUser);
        refUser.points += 1;
        await saveUserProfile(refId, refUser);
      }
      await deletePrevious(chatId, user);
      await sendMainMenu(chatId, user);
      return res.status(200).json({ ok: true });
    }

    if (user.awaitingId) {
      if (user.linkedId) {
        user.awaitingId = false;
        user.pendingPlanKey = null;
        await deletePrevious(chatId, user);
        await sendTracked(
          chatId,
          user,
          `🔒 ID ALREADY LINKED\n━━━━━━━━━━━━━━━\n` +
            `Your ID (${user.linkedId}) is already saved and cannot be entered again.`,
          backKeyboard
        );
        return res.status(200).json({ ok: true });
      }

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

      const free199Synced = await applyFree199IfNeeded(userId, user);
      await saveUserProfile(userId, user);

      await deletePrevious(chatId, user);
      await sendTracked(
        chatId,
        user,
        `✅ ID SAVED & LOCKED\n━━━━━━━━━━━━━━━\n` +
          `🔗 Email / UID: ${text}\n` +
          `🎁 Free ₹199 Plan: ${free199Synced ? "Auto-Synced to RaptorPay Main App" : "Applied"}\n` +
          `🎟️ Free ₹199 Code: ${PLANS.p199.code}\n` +
          `This ID is now locked for your account.`,
        backKeyboard
      );
      return res.status(200).json({ ok: true });
    }

    await deletePrevious(chatId, user);
    await sendMainMenu(chatId, user);
  }

  return res.status(200).json({ ok: true });
}
