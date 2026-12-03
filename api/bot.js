export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("RAPTOR PAY Giveaway Bot Active");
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

      // Admin controls: /online and /offline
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

        // Admin replying directly to a forwarded customer message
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

      // When Admin is ONLINE: AI does NOT reply; only admin & customer talk; notify user once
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

      // When Admin is OFFLINE: AI talks directly with the user who sent the message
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
  // MAIN GIVEAWAY BOT (UNCHANGED)
  // =========================================================
  const token = process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ";[span_1](start_span)[span_1](end_span)
  const adminId = process.env.ADMIN_ID || "5358005527";[span_2](start_span)[span_2](end_span)
  const botUsername = "raptorpayy_bot";[span_3](start_span)[span_3](end_span)

  const APP_URL = "https://raptorpay.vercel.app/";[span_4](start_span)[span_4](end_span)
  const FIREBASE_DB_URL = "https://quick-pay-3771c-default-rtdb.firebaseio.com";[span_5](start_span)[span_5](end_span)
  const ACTIVITY_CHANNEL_ID = "";[span_6](start_span)[span_6](end_span)

  const CHANNELS = [[span_7](start_span)[span_7](end_span)
    {[span_8](start_span)[span_8](end_span)
      name: "RaptorPay Main Channel",[span_9](start_span)[span_9](end_span)
      chatId: "@raptorpay",[span_10](start_span)[span_10](end_span)
      url: "https://t.me/raptorpay",[span_11](start_span)[span_11](end_span)
      verifyCheck: true[span_12](start_span)[span_12](end_span)
    },[span_13](start_span)[span_13](end_span)
    {[span_14](start_span)[span_14](end_span)
      name: "RaptorPay History Channel",[span_15](start_span)[span_15](end_span)
      chatId: "",[span_16](start_span)[span_16](end_span)
      url: "https://t.me/+QyUcMHb-LOgzYjBl",[span_17](start_span)[span_17](end_span)
      verifyCheck: false[span_18](start_span)[span_18](end_span)
    }[span_19](start_span)[span_19](end_span)
  ];[span_20](start_span)[span_20](end_span)

  const PLANS = {[span_21](start_span)[span_21](end_span)
    p49: {[span_22](start_span)[span_22](end_span)
      key: "p49",[span_23](start_span)[span_23](end_span)
      title: "Bronze ( 49 / 30 days)",[span_24](start_span)[span_24](end_span)
      pointsRequired: 2,[span_25](start_span)[span_25](end_span)
      code: "RP-BRONZE-30D",[span_26](start_span)[span_26](end_span)
      benefits: [[span_27](start_span)[span_27](end_span)
        "1 Month (30 Days) Validity",[span_28](start_span)[span_28](end_span)
        "Monthly Payment Links & Higher Wallet Limit",[span_29](start_span)[span_29](end_span)
        "Lower Commission & Faster Payouts[span_30](start_span)"[span_30](end_span)
      ][span_31](start_span)[span_31](end_span)
    },[span_32](start_span)[span_32](end_span)
    p99: {[span_33](start_span)[span_33](end_span)
      key: "p99",[span_34](start_span)[span_34](end_span)
      title: "Silver ( 99 / 30 days)",[span_35](start_span)[span_35](end_span)
      pointsRequired: 3,[span_36](start_span)[span_36](end_span)
      code: "RP-SILVER-30D",[span_37](start_span)[span_37](end_span)
      benefits: [[span_38](start_span)[span_38](end_span)
        "1 Month (30 Days) Validity",[span_39](start_span)[span_39](end_span)
        "Higher Monthly Links & Wallet Limit",[span_40](start_span)[span_40](end_span)
        "Reduced Commission & Extra Pay Themes[span_41](start_span)"[span_41](end_span)
      ][span_42](start_span)[span_42](end_span)
    },[span_43](start_span)[span_43](end_span)
    p199: {[span_44](start_span)[span_44](end_span)
      key: "p199",[span_45](start_span)[span_45](end_span)
      title: "Gold ( 199 / 30 days)",[span_46](start_span)[span_46](end_span)
      pointsRequired: 5,[span_47](start_span)[span_47](end_span)
      code: "RP-GOLD-199-50U",[span_48](start_span)[span_48](end_span)
      benefits: [[span_49](start_span)[span_49](end_span)
        "1 Month (30 Days) Validity",[span_50](start_span)[span_50](end_span)
        "First 50 Users Special Offer",[span_51](start_span)[span_51](end_span)
        "Expanded Limits, Low Commission & Store Access[span_52](start_span)"[span_52](end_span)
      ][span_53](start_span)[span_53](end_span)
    },[span_54](start_span)[span_54](end_span)
    p399: {[span_55](start_span)[span_55](end_span)
      key: "p399",[span_56](start_span)[span_56](end_span)
      title: "Developer ( 399 / 30 days)",[span_57](start_span)[span_57](end_span)
      pointsRequired: 10,[span_58](start_span)[span_58](end_span)
      code: "RP-DEV-399-VIP",[span_59](start_span)[span_59](end_span)
      benefits: [[span_60](start_span)[span_60](end_span)
        "1 Month (30 Days) Validity",[span_61](start_span)[span_61](end_span)
        "Top-Tier Limits & Priority Features",[span_62](start_span)[span_62](end_span)
        "Full Access & Wallet Credit Boost[span_63](start_span)"[span_63](end_span)
      ][span_64](start_span)[span_64](end_span)
    },[span_65](start_span)[span_65](end_span)
    p499: {[span_66](start_span)[span_66](end_span)
      key: "p499",[span_67](start_span)[span_67](end_span)
      title: "Unlimited ( 499 / 30 days)",[span_68](start_span)[span_68](end_span)
      pointsRequired: 15,[span_69](start_span)[span_69](end_span)
      code: "RP-UNLIMITED-499",[span_70](start_span)[span_70](end_span)
      benefits: [[span_71](start_span)[span_71](end_span)
        "1 Month (30 Days) Validity",[span_72](start_span)[span_72](end_span)
        "Unlimited Links, Wallet Limit & Withdrawals",[span_73](start_span)[span_73](end_span)
        "0% Commission & All Premium Features[span_74](start_span)"[span_74](end_span)
      ][span_75](start_span)[span_75](end_span)
    }[span_76](start_span)[span_76](end_span)
  };[span_77](start_span)[span_77](end_span)

  const toDbKey = (rawInput) => {[span_78](start_span)[span_78](end_span)
    const cleaned = String(rawInput || "").trim().toLowerCase();[span_79](start_span)[span_79](end_span)
    if (cleaned.includes("@")) {[span_80](start_span)[span_80](end_span)
      return cleaned.replace(/[^a-z0-9]/g, "_");[span_81](start_span)[span_81](end_span)
    }[span_82](start_span)[span_82](end_span)
    return String(rawInput || "").trim();[span_83](start_span)[span_83](end_span)
  };[span_84](start_span)[span_84](end_span)

  const rollRandomCreditsUpTo10 = () => {[span_85](start_span)[span_85](end_span)
    const isLuckyTen = Math.random() < 0.12;[span_86](start_span)[span_86](end_span)
    if (isLuckyTen) return 10;[span_87](start_span)[span_87](end_span)
    const pool = [2, 3, 4, 5, 6, 7];[span_88](start_span)[span_88](end_span)
    return pool[Math.floor(Math.random() * pool.length)];[span_89](start_span)[span_89](end_span)
  };[span_90](start_span)[span_90](end_span)

  globalThis.__raptorGiveawayState = globalThis.__raptorGiveawayState || {[span_91](start_span)[span_91](end_span)
    users: {},[span_92](start_span)[span_92](end_span)
    verifiedUids: new Set(),[span_93](start_span)[span_93](end_span)
    first50GoldCount: 0[span_94](start_span)[span_94](end_span)
  };[span_95](start_span)[span_95](end_span)
  const db = globalThis.__raptorGiveawayState;[span_96](start_span)[span_96](end_span)
  db.uidOwners = db.uidOwners || {};[span_97](start_span)[span_97](end_span)

  const getUser = (userId) => {[span_98](start_span)[span_98](end_span)
    const id = String(userId);[span_99](start_span)[span_99](end_span)
    if (!db.users[id]) {[span_100](start_span)[span_100](end_span)
      db.users[id] = {[span_101](start_span)[span_101](end_span)
        joinedDone: false,[span_102](start_span)[span_102](end_span)
        points: 0,[span_103](start_span)[span_103](end_span)
        uid: null,[span_104](start_span)[span_104](end_span)
        dbKey: null,[span_105](start_span)[span_105](end_span)
        activePlanKey: null,[span_106](start_span)[span_106](end_span)
        activeCode: null,[span_107](start_span)[span_107](end_span)
        creditsReceived: 0,[span_108](start_span)[span_108](end_span)
        referredBy: null,[span_109](start_span)[span_109](end_span)
        awaitingUid: false[span_110](start_span)[span_110](end_span)
      };[span_111](start_span)[span_111](end_span)
    }[span_112](start_span)[span_112](end_span)
    return db.users[id];[span_113](start_span)[span_113](end_span)
  };[span_114](start_span)[span_114](end_span)

  const tg = async (method, payload) => {[span_115](start_span)[span_115](end_span)
    try {[span_116](start_span)[span_116](end_span)
      const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {[span_117](start_span)[span_117](end_span)
        method: "POST",[span_118](start_span)[span_118](end_span)
        headers: { "Content-Type": "application/json" },[span_119](start_span)[span_119](end_span)
        body: JSON.stringify(payload)[span_120](start_span)[span_120](end_span)
      });[span_121](start_span)[span_121](end_span)
      return await response.json();[span_122](start_span)[span_122](end_span)
    } catch (err) {[span_123](start_span)[span_123](end_span)
      console.error(`Telegram API Error (${method}):`, err);[span_124](start_span)[span_124](end_span)
      return { ok: false };[span_125](start_span)[span_125](end_span)
    }[span_126](start_span)[span_126](end_span)
  };[span_127](start_span)[span_127](end_span)

  const checkBothChannels = async (userId) => {[span_128](start_span)[span_128](end_span)
    const missing = [];[span_129](start_span)[span_129](end_span)
    for (const ch of CHANNELS) {[span_130](start_span)[span_130](end_span)
      if (!ch.verifyCheck || !ch.chatId) continue;[span_131](start_span)[span_131](end_span)
      const resData = await tg("getChatMember", {[span_132](start_span)[span_132](end_span)
        chat_id: ch.chatId,[span_133](start_span)[span_133](end_span)
        user_id: userId[span_134](start_span)[span_134](end_span)
      });[span_135](start_span)[span_135](end_span)
      const status = resData?.result?.status;[span_136](start_span)[span_136](end_span)
      const isMember = ["creator", "administrator", "member", "restricted"].includes(status);[span_137](start_span)[span_137](end_span)
      if (!isMember) missing.push(ch);[span_138](start_span)[span_138](end_span)
    }[span_139](start_span)[span_139](end_span)
    return { ok: missing.length === 0, missing };[span_140](start_span)[span_140](end_span)
  };[span_141](start_span)[span_141](end_span)

  const isUidAlreadyUsed = async (rawInput) => {[span_142](start_span)[span_142](end_span)
    const dbKey = toDbKey(rawInput);[span_143](start_span)[span_143](end_span)
    const upper = dbKey.toUpperCase();[span_144](start_span)[span_144](end_span)
    if (db.verifiedUids.has(upper)) return { telegramId: db.uidOwners[upper] || null };[span_145](start_span)[span_145](end_span)

    if (FIREBASE_DB_URL) {[span_146](start_span)[span_146](end_span)
      const base = FIREBASE_DB_URL.replace(/\/+$/, "");[span_147](start_span)[span_147](end_span)
      const safeKey = encodeURIComponent(dbKey);[span_148](start_span)[span_148](end_span)
      try {[span_149](start_span)[span_149](end_span)
        const res = await fetch(`${base}/botGiveawayUsed/${safeKey}.json`);[span_150](start_span)[span_150](end_span)
        if (res.ok) {[span_151](start_span)[span_151](end_span)
          const data = await res.json();[span_152](start_span)[span_152](end_span)
          if (data && data.verified) return data;[span_153](start_span)[span_153](end_span)
        }[span_154](start_span)[span_154](end_span)
      } catch {}[span_155](start_span)[span_155](end_span)
    }[span_156](start_span)[span_156](end_span)
    return false;[span_157](start_span)[span_157](end_span)
  };[span_158](start_span)[span_158](end_span)

  const fbBase = () => FIREBASE_DB_URL.replace(/\/+$/, "");[span_159](start_span)[span_159](end_span)
  const jsonHeaders = { "Content-Type": "application/json" };[span_160](start_span)[span_160](end_span)

  const reserveUid = async (rawInput, telegramId) => {[span_161](start_span)[span_161](end_span)
    const dbKey = toDbKey(rawInput);[span_162](start_span)[span_162](end_span)
    db.uidOwners[dbKey.toUpperCase()] = String(telegramId);[span_163](start_span)[span_163](end_span)
    if (!FIREBASE_DB_URL) return;[span_164](start_span)[span_164](end_span)
    const stamp = new Date().toISOString();[span_165](start_span)[span_165](end_span)
    try {[span_166](start_span)[span_166](end_span)
      await fetch(`${fbBase()}/botGiveawayUsed/${encodeURIComponent(dbKey)}.json`, {[span_167](start_span)[span_167](end_span)
        method: "PUT", headers: jsonHeaders,[span_168](start_span)[span_168](end_span)
        body: JSON.stringify({ verified: true, telegramId: String(telegramId), updatedAt: stamp })[span_169](start_span)[span_169](end_span)
      });[span_170](start_span)[span_170](end_span)
    } catch {}[span_171](start_span)[span_171](end_span)
    try {[span_172](start_span)[span_172](end_span)
      await fetch(`${fbBase()}/botGiveawayUsers/${encodeURIComponent(String(telegramId))}.json`, {[span_173](start_span)[span_173](end_span)
        method: "PUT", headers: jsonHeaders,[span_174](start_span)[span_174](end_span)
        body: JSON.stringify({ input: String(rawInput).trim(), dbKey, updatedAt: stamp })[span_175](start_span)[span_175](end_span)
      });[span_176](start_span)[span_176](end_span)
    } catch {}[span_177](start_span)[span_177](end_span)
  };[span_178](start_span)[span_178](end_span)

  const hydrateUser = async (userId, user) => {[span_179](start_span)[span_179](end_span)
    if (user.uid || !FIREBASE_DB_URL) return;[span_180](start_span)[span_180](end_span)
    try {[span_181](start_span)[span_181](end_span)
      const r = await fetch(`${fbBase()}/botGiveawayUsers/${encodeURIComponent(String(userId))}.json`);[span_182](start_span)[span_182](end_span)
      if (r.ok) {[span_183](start_span)[span_183](end_span)
        const d = await r.json();[span_184](start_span)[span_184](end_span)
        if (d && d.input) { user.uid = d.input; user.dbKey = d.dbKey || toDbKey(d.input); }[span_185](start_span)[span_185](end_span)
      }[span_186](start_span)[span_186](end_span)
    } catch {}[span_187](start_span)[span_187](end_span)
  };[span_188](start_span)[span_188](end_span)

  const recordReferral = async (refId, newUserId) => {[span_189](start_span)[span_189](end_span)
    if (!FIREBASE_DB_URL) return;[span_190](start_span)[span_190](end_span)
    try {[span_191](start_span)[span_191](end_span)
      await fetch(`${fbBase()}/botReferrals/${encodeURIComponent(String(refId))}/${encodeURIComponent(String(newUserId))}.json`, {[span_192](start_span)[span_192](end_span)
        method: "PUT", headers: jsonHeaders,[span_193](start_span)[span_193](end_span)
        body: JSON.stringify({ userId: String(newUserId), points: 1, at: Date.now() })[span_194](start_span)[span_194](end_span)
      });[span_195](start_span)[span_195](end_span)
    } catch {}[span_196](start_span)[span_196](end_span)
  };[span_197](start_span)[span_197](end_span)

  const PLAN_IDS = { p49: "bronze", p99: "silver", p199: "gold", p399: "developer", p499: "unlimited" };[span_198](start_span)[span_198](end_span)

  const syncToRaptorFirebase = async ({ rawInput, telegramId, planObj, credits }) => {[span_199](start_span)[span_199](end_span)
    if (!FIREBASE_DB_URL || !rawInput) return { ok: false, wallet: 0, dbKey: "" };[span_200](start_span)[span_200](end_span)
    const base = FIREBASE_DB_URL.replace(/\/+$/, "");[span_201](start_span)[span_201](end_span)
    const trimmed = String(rawInput).trim();[span_202](start_span)[span_202](end_span)
    const dbKey = toDbKey(trimmed);[span_203](start_span)[span_203](end_span)
    const safeKey = encodeURIComponent(dbKey);[span_204](start_span)[span_204](end_span)

    try {[span_205](start_span)[span_205](end_span)
      const rewardKey = `tg_${Date.now()}_${String(telegramId).replace(/[^0-9a-zA-Z_-]/g, "")}`;[span_206](start_span)[span_206](end_span)
      const rewardRes = await fetch(`${base}/botRewards/${safeKey}/${rewardKey}.json`, {[span_207](start_span)[span_207](end_span)
        method: "PUT",[span_208](start_span)[span_208](end_span)
        headers: { "Content-Type": "application/json" },[span_209](start_span)[span_209](end_span)
        body: JSON.stringify({[span_210](start_span)[span_210](end_span)
          amount: Number(credits || 0),[span_211](start_span)[span_211](end_span)
          kind: "bonus",[span_212](start_span)[span_212](end_span)
          planId: PLAN_IDS[planObj.key] || "",[span_213](start_span)[span_213](end_span)
          months: 1,[span_214](start_span)[span_214](end_span)
          note: `Giveaway Bot - ${planObj.title}`,[span_215](start_span)[span_215](end_span)
          source: "RaptorPay Giveaway Bot",[span_216](start_span)[span_216](end_span)
          telegramId: String(telegramId),[span_217](start_span)[span_217](end_span)
          input: trimmed,[span_218](start_span)[span_218](end_span)
          claimed: false,[span_219](start_span)[span_219](end_span)
          createdAt: Date.now()[span_220](start_span)[span_220](end_span)
        })[span_221](start_span)[span_221](end_span)
      });[span_222](start_span)[span_222](end_span)

      if (rewardRes.ok) {[span_223](start_span)[span_223](end_span)
        await fetch(`${base}/botGiveawayUsed/${safeKey}.json`, {[span_224](start_span)[span_224](end_span)
          method: "PUT",[span_225](start_span)[span_225](end_span)
          headers: { "Content-Type": "application/json" },[span_226](start_span)[span_226](end_span)
          body: JSON.stringify({[span_227](start_span)[span_227](end_span)
            verified: true,[span_228](start_span)[span_228](end_span)
            telegramId: String(telegramId),[span_229](start_span)[span_229](end_span)
            planId: PLAN_IDS[planObj.key] || "",[span_230](start_span)[span_230](end_span)
            updatedAt: new Date().toISOString()[span_231](start_span)[span_231](end_span)
          })[span_232](start_span)[span_232](end_span)
        });[span_233](start_span)[span_233](end_span)
      }[span_234](start_span)[span_234](end_span)

      return { ok: rewardRes.ok, wallet: Number(credits || 0), dbKey };[span_235](start_span)[span_235](end_span)
    } catch (err) {[span_236](start_span)[span_236](end_span)
      console.error("Firebase Sync Error:", err);[span_237](start_span)[span_237](end_span)
      return { ok: false, wallet: 0, dbKey };[span_238](start_span)[span_238](end_span)
    }[span_239](start_span)[span_239](end_span)
  };[span_240](start_span)[span_240](end_span)

  const BOT_DISPLAY_NAME = "RaptorPay Giveaway Bot";[span_241](start_span)[span_241](end_span)

  const maskIdentity = (raw) => {[span_242](start_span)[span_242](end_span)
    const v = String(raw || "").trim();[span_243](start_span)[span_243](end_span)
    if (!v) return "****";[span_244](start_span)[span_244](end_span)
    const at = v.lastIndexOf("@");[span_245](start_span)[span_245](end_span)
    if (at > 0) {[span_246](start_span)[span_246](end_span)
      const name = v.slice(0, at);[span_247](start_span)[span_247](end_span)
      const domain = v.slice(at + 1);[span_248](start_span)[span_248](end_span)
      const show = Math.min(3, Math.max(1, Math.floor(name.length / 2)));[span_249](start_span)[span_249](end_span)
      return `${name.slice(0, show)}****@${domain}`;[span_250](start_span)[span_250](end_span)
    }[span_251](start_span)[span_251](end_span)
    return `${v.slice(0, 3)}*******`;[span_252](start_span)[span_252](end_span)
  };[span_253](start_span)[span_253](end_span)

  const postActivityLog = async ({ uid, membershipTitle, credits, ok }) => {[span_254](start_span)[span_254](end_span)
    if (!ok) return;[span_255](start_span)[span_255](end_span)
    const logText =[span_256](start_span)[span_256](end_span)
      `*RAPTOR PAY ACTIVITY*\n` +[span_257](start_span)[span_257](end_span)
      `\n` +[span_258](start_span)[span_258](end_span)
      `*User:* \`${maskIdentity(uid)}\`\n` +[span_259](start_span)[span_259](end_span)
      `*Membership:* ${membershipTitle}\n` +[span_260](start_span)[span_260](end_span)
      `*Credits:* +${Number(credits || 0)}\n` +[span_261](start_span)[span_261](end_span)
      `*Bot:* \`${BOT_DISPLAY_NAME} (@${botUsername})\`\n` +[span_262](start_span)[span_262](end_span)
      `*Status:* Verified | Success`;[span_263](start_span)[span_263](end_span)

    if (ACTIVITY_CHANNEL_ID) {[span_264](start_span)[span_264](end_span)
      await tg("sendMessage", { chat_id: ACTIVITY_CHANNEL_ID, text: logText, parse_mode: "Markdown" });[span_265](start_span)[span_265](end_span)
    } else if (adminId) {[span_266](start_span)[span_266](end_span)
      await tg("sendMessage", { chat_id: adminId, text: logText, parse_mode: "Markdown" });[span_267](start_span)[span_267](end_span)
    }[span_268](start_span)[span_268](end_span)
  };[span_269](start_span)[span_269](end_span)

  const joinGateKeyboard = {[span_270](start_span)[span_270](end_span)
    inline_keyboard: [[span_271](start_span)[span_271](end_span)
      ...CHANNELS.map((ch) => [{ text: `  Join ${ch.name}`, url: ch.url }]),[span_272](start_span)[span_272](end_span)
      [{ text: "  Verify & Unlock RaptorPay", callback_data: "verify_channels" }][span_273](start_span)[span_273](end_span)
    ][span_274](start_span)[span_274](end_span)
  };[span_275](start_span)[span_275](end_span)

  const mainMenuKeyboard = {[span_276](start_span)[span_276](end_span)
    inline_keyboard: [[span_277](start_span)[span_277](end_span)
      [[span_278](start_span)[span_278](end_span)
        { text: "  Claim Membership / UID", callback_data: "claim_uid_start" },[span_279](start_span)[span_279](end_span)
        { text: "  Refer & Earn Points", callback_data: "refer_points" }[span_280](start_span)[span_280](end_span)
      ],[span_281](start_span)[span_281](end_span)
      [[span_282](start_span)[span_282](end_span)
        { text: "  Plans & Points", callback_data: "plans_points" },[span_283](start_span)[span_283](end_span)
        { text: "  How It Works", callback_data: "how_it_works" }[span_284](start_span)[span_284](end_span)
      ],[span_285](start_span)[span_285](end_span)
      [[span_286](start_span)[span_286](end_span)
        { text: "  RaptorPay Apply Now", url: APP_URL }[span_287](start_span)[span_287](end_span)
      ],[span_288](start_span)[span_288](end_span)
      [[span_289](start_span)[span_289](end_span)
        { text: "  Referral History", callback_data: "ref_history" }[span_290](start_span)[span_290](end_span)
      ],[span_291](start_span)[span_291](end_span)
      [[span_292](start_span)[span_292](end_span)
        { text: "  Contact Support", callback_data: "contact_support" }[span_293](start_span)[span_293](end_span)
      ][span_294](start_span)[span_294](end_span)
    ][span_295](start_span)[span_295](end_span)
  };[span_296](start_span)[span_296](end_span)

  const sendJoinGate = async (chatId, note = "") => {[span_297](start_span)[span_297](end_span)
    await tg("sendMessage", {[span_298](start_span)[span_298](end_span)
      chat_id: chatId,[span_299](start_span)[span_299](end_span)
      text:[span_300](start_span)[span_300](end_span)
        `  *RAPTOR PAY GIVEAWAY BOT*  \n` +[span_301](start_span)[span_301](end_span)
        `                    \n` +[span_302](start_span)[span_302](end_span)
        `${note ? `${note}\n\n` : ""}` +[span_303](start_span)[span_303](end_span)
        `1   *Step 1:*                              \n` +[span_304](start_span)[span_304](end_span)
        `2   *Step 2:*                  *Verify & Unlock RaptorPay*      `,[span_305](start_span)[span_305](end_span)
      parse_mode: "Markdown",[span_306](start_span)[span_306](end_span)
      reply_markup: joinGateKeyboard[span_307](start_span)[span_307](end_span)
    });[span_308](start_span)[span_308](end_span)
  };[span_309](start_span)[span_309](end_span)

  const body = req.body || {};[span_310](start_span)[span_310](end_span)

  if (body.callback_query) {[span_311](start_span)[span_311](end_span)
    const cq = body.callback_query;[span_312](start_span)[span_312](end_span)
    const chatId = cq.message?.chat?.id;[span_313](start_span)[span_313](end_span)
    const userId = cq.from?.id;[span_314](start_span)[span_314](end_span)
    const data = cq.data;[span_315](start_span)[span_315](end_span)

    await tg("answerCallbackQuery", { callback_query_id: cq.id });[span_316](start_span)[span_316](end_span)
    if (!chatId || !userId) return res.status(200).json({ ok: true });[span_317](start_span)[span_317](end_span)

    const user = getUser(userId);[span_318](start_span)[span_318](end_span)
    await hydrateUser(userId, user);[span_319](start_span)[span_319](end_span)

    if (data === "verify_channels") {[span_320](start_span)[span_320](end_span)
      const check = await checkBothChannels(userId);[span_321](start_span)[span_321](end_span)
      if (!check.ok) {[span_322](start_span)[span_322](end_span)
        await sendJoinGate([span_323](start_span)[span_323](end_span)
          chatId,[span_324](start_span)[span_324](end_span)
          "                            ,     *Verify & Unlock RaptorPay*      [span_325](start_span)"[span_325](end_span)
        );[span_326](start_span)[span_326](end_span)
        return res.status(200).json({ ok: true });[span_327](start_span)[span_327](end_span)
      }[span_328](start_span)[span_328](end_span)

      user.joinedDone = true;[span_329](start_span)[span_329](end_span)
      await tg("sendMessage", {[span_330](start_span)[span_330](end_span)
        chat_id: chatId,[span_331](start_span)[span_331](end_span)
        text:[span_332](start_span)[span_332](end_span)
          `  *RAPTOR PAY ACCESS UNLOCKED*  \n` +[span_333](start_span)[span_333](end_span)
          `                    \n` +[span_334](start_span)[span_334](end_span)
          `                         !\n` +[span_335](start_span)[span_335](end_span)
          `  *                  :* \`${user.points}\`\n` +[span_336](start_span)[span_336](end_span)
          `  *First 50 Users:* Gold ( 199 / 30 days)     \n\n` +[span_337](start_span)[span_337](end_span)
          `                     UID    Email                       :`,[span_338](start_span)[span_338](end_span)
        parse_mode: "Markdown",[span_339](start_span)[span_339](end_span)
        reply_markup: mainMenuKeyboard[span_340](start_span)[span_340](end_span)
      });[span_341](start_span)[span_341](end_span)
      return res.status(200).json({ ok: true });[span_342](start_span)[span_342](end_span)
    }[span_343](start_span)[span_343](end_span)

    if (!user.joinedDone) {[span_344](start_span)[span_344](end_span)
      await sendJoinGate(chatId, "                            ,     Verify      ");[span_345](start_span)[span_345](end_span)
      return res.status(200).json({ ok: true });[span_346](start_span)[span_346](end_span)
    }[span_347](start_span)[span_347](end_span)

    if (data === "claim_uid_start") {[span_348](start_span)[span_348](end_span)
      if (user.uid && user.activePlanKey) {[span_349](start_span)[span_349](end_span)
        const currentPlan = PLANS[user.activePlanKey];[span_350](start_span)[span_350](end_span)
        await tg("sendMessage", {[span_351](start_span)[span_351](end_span)
          chat_id: chatId,[span_352](start_span)[span_352](end_span)
          text:[span_353](start_span)[span_353](end_span)
            `  *                                    !*\n` +[span_354](start_span)[span_354](end_span)
            `                    \n` +[span_355](start_span)[span_355](end_span)
            `  *RaptorPay UID / Email:* \`${user.uid}\`\n` +[span_356](start_span)[span_356](end_span)
            `  *Plan:* ${currentPlan.title}\n` +[span_357](start_span)[span_357](end_span)
            `   *Code:* \`${currentPlan.code}\`\n` +[span_358](start_span)[span_358](end_span)
            `  *Credits Received:* +${user.creditsReceived}\n` +[span_359](start_span)[span_359](end_span)
            `  *Message:*      *RaptorPay Giveaway Bot*                       `,[span_360](start_span)[span_360](end_span)
          parse_mode: "Markdown",[span_361](start_span)[span_361](end_span)
          reply_markup: mainMenuKeyboard[span_362](start_span)[span_362](end_span)
        });[span_363](start_span)[span_363](end_span)
        return res.status(200).json({ ok: true });[span_364](start_span)[span_364](end_span)
      }[span_365](start_span)[span_365](end_span)

      user.awaitingUid = true;[span_366](start_span)[span_366](end_span)
      await tg("sendMessage", {[span_367](start_span)[span_367](end_span)
        chat_id: chatId,[span_368](start_span)[span_368](end_span)
        text:[span_369](start_span)[span_369](end_span)
          `  *CLAIM YOUR RAPTOR PAY MEMBERSHIP*\n` +[span_370](start_span)[span_370](end_span)
          `                    \n` +[span_371](start_span)[span_371](end_span)
          `       *RaptorPay UID*    *Email*            \n` +[span_372](start_span)[span_372](end_span)
          `         :    UID / Email                                 \n` +[span_373](start_span)[span_373](end_span)
          `   UID/Email          ,                                  \n` +[span_374](start_span)[span_374](end_span)
          `                                                          `,[span_375](start_span)[span_375](end_span)
        parse_mode: "Markdown",[span_376](start_span)[span_376](end_span)
        reply_markup: mainMenuKeyboard[span_377](start_span)[span_377](end_span)
      });[span_378](start_span)[span_378](end_span)
    } else if (data === "refer_points") {[span_379](start_span)[span_379](end_span)
      const shareLink = `https://t.me/${botUsername}?start=${userId}`;[span_380](start_span)[span_380](end_span)
      const p = user.points;[span_381](start_span)[span_381](end_span)

      let nextGoalText = "2            Bronze ( 49 / 30 days)       ";[span_382](start_span)[span_382](end_span)
      if (p >= 15) nextGoalText = "Top plan Unlimited ( 499 / 30 days) unlocked";[span_383](start_span)[span_383](end_span)
      else if (p >= 10) nextGoalText = `15 points = Unlimited ( 499 / 30 days) (${15 - p} more)`;[span_384](start_span)[span_384](end_span)
      else if (p >= 5) nextGoalText = `10            Developer ( 399 / 30 days) (${10 - p}         )`;[span_385](start_span)[span_385](end_span)
      else if (p >= 3) nextGoalText = `5            Gold ( 199 / 30 days) (${5 - p}         )`;[span_386](start_span)[span_386](end_span)
      else if (p >= 2) nextGoalText = `3            Silver ( 99 / 30 days) (${3 - p}         )`;[span_387](start_span)[span_387](end_span)

      await tg("sendMessage", {[span_388](start_span)[span_388](end_span)
        chat_id: chatId,[span_389](start_span)[span_389](end_span)
        text:[span_390](start_span)[span_390](end_span)
          `  *RAPTOR PAY REFER & EARN (LIFETIME POINTS)*\n` +[span_391](start_span)[span_391](end_span)
          `                    \n` +[span_392](start_span)[span_392](end_span)
          `  *                :* \`${p}\`\n` +[span_393](start_span)[span_393](end_span)
          `  *           :* ${nextGoalText}\n\n` +[span_394](start_span)[span_394](end_span)
          `  *2 Points* = Bronze ( 49 / 30 days)\n` +[span_395](start_span)[span_395](end_span)
          `  *3 Points* = Silver ( 99 / 30 days)\n` +[span_396](start_span)[span_396](end_span)
          `  *5 Points* = Gold ( 199 / 30 days)\n` +[span_397](start_span)[span_397](end_span)
          `  *10 Points* = Developer ( 399 / 30 days)\n` +[span_398](start_span)[span_398](end_span)
          `  *15 Points* = Unlimited ( 499 / 30 days)\n\n` +[span_399](start_span)[span_399](end_span)
          `  *     RaptorPay           :*\n\`${shareLink}\``,[span_400](start_span)[span_400](end_span)
        parse_mode: "Markdown",[span_401](start_span)[span_401](end_span)
        reply_markup: {[span_402](start_span)[span_402](end_span)
          inline_keyboard: [[span_403](start_span)[span_403](end_span)
            [{ text: "  Redeem By My Points", callback_data: "redeem_by_points" }],[span_404](start_span)[span_404](end_span)
            [{ text: "  RaptorPay Apply Now", url: APP_URL }],[span_405](start_span)[span_405](end_span)
            [{ text: "  Main Menu", callback_data: "verify_channels" }][span_406](start_span)[span_406](end_span)
          ][span_407](start_span)[span_407](end_span)
        }[span_408](start_span)[span_408](end_span)
      });[span_409](start_span)[span_409](end_span)
    } else if (data === "redeem_by_points") {[span_410](start_span)[span_410](end_span)
      if (!user.uid) {[span_411](start_span)[span_411](end_span)
        user.awaitingUid = true;[span_412](start_span)[span_412](end_span)
        await tg("sendMessage", {[span_413](start_span)[span_413](end_span)
          chat_id: chatId,[span_414](start_span)[span_414](end_span)
          text:[span_415](start_span)[span_415](end_span)
            `            *RaptorPay UID*    *Email*      ,                                    `,[span_416](start_span)[span_416](end_span)
          parse_mode: "Markdown",[span_417](start_span)[span_417](end_span)
          reply_markup: mainMenuKeyboard[span_418](start_span)[span_418](end_span)
        });[span_419](start_span)[span_419](end_span)
        return res.status(200).json({ ok: true });[span_420](start_span)[span_420](end_span)
      }[span_421](start_span)[span_421](end_span)

      let unlockedPlan = null;[span_422](start_span)[span_422](end_span)
      if (user.points >= 15) unlockedPlan = PLANS.p499;[span_423](start_span)[span_423](end_span)
      else if (user.points >= 10) unlockedPlan = PLANS.p399;[span_424](start_span)[span_424](end_span)
      else if (user.points >= 5) unlockedPlan = PLANS.p199;[span_425](start_span)[span_425](end_span)
      else if (user.points >= 3) unlockedPlan = PLANS.p99;[span_426](start_span)[span_426](end_span)
      else if (user.points >= 2) unlockedPlan = PLANS.p49;[span_427](start_span)[span_427](end_span)

      if (!unlockedPlan) {[span_428](start_span)[span_428](end_span)
        await tg("sendMessage", {[span_429](start_span)[span_429](end_span)
          chat_id: chatId,[span_430](start_span)[span_430](end_span)
          text:[span_431](start_span)[span_431](end_span)
            `   *              *\n\n` +[span_432](start_span)[span_432](end_span)
            `         \`${user.points}\`                                       *2        *       (Bronze  49 / 30 days) `,[span_433](start_span)[span_433](end_span)
          parse_mode: "Markdown",[span_434](start_span)[span_434](end_span)
          reply_markup: mainMenuKeyboard[span_435](start_span)[span_435](end_span)
        });[span_436](start_span)[span_436](end_span)
        return res.status(200).json({ ok: true });[span_437](start_span)[span_437](end_span)
      }[span_438](start_span)[span_438](end_span)

      const bonusCredits = rollRandomCreditsUpTo10();[span_439](start_span)[span_439](end_span)
      user.activePlanKey = unlockedPlan.key;[span_440](start_span)[span_440](end_span)
      user.activeCode = unlockedPlan.code;[span_441](start_span)[span_441](end_span)
      user.creditsReceived = bonusCredits;[span_442](start_span)[span_442](end_span)

      const fbRes = await syncToRaptorFirebase({[span_443](start_span)[span_443](end_span)
        rawInput: user.uid,[span_444](start_span)[span_444](end_span)
        telegramId: userId,[span_445](start_span)[span_445](end_span)
        planObj: unlockedPlan,[span_446](start_span)[span_446](end_span)
        credits: bonusCredits[span_447](start_span)[span_447](end_span)
      });[span_448](start_span)[span_448](end_span)

      await postActivityLog({[span_449](start_span)[span_449](end_span)
        from: cq.from,[span_450](start_span)[span_450](end_span)
        uid: user.uid,[span_451](start_span)[span_451](end_span)
        membershipTitle: unlockedPlan.title,[span_452](start_span)[span_452](end_span)
        credits: bonusCredits,[span_453](start_span)[span_453](end_span)
        ok: fbRes.ok[span_454](start_span)[span_454](end_span)
      });[span_455](start_span)[span_455](end_span)

      await tg("sendMessage", {[span_456](start_span)[span_456](end_span)
        chat_id: chatId,[span_457](start_span)[span_457](end_span)
        text:[span_458](start_span)[span_458](end_span)
          `  *MEMBERSHIP UNLOCKED BY POINTS*  \n` +[span_459](start_span)[span_459](end_span)
          `                    \n` +[span_460](start_span)[span_460](end_span)
          `  *Plan:* ${unlockedPlan.title}\n` +[span_461](start_span)[span_461](end_span)
          `   *Code:* \`${unlockedPlan.code}\`\n` +[span_462](start_span)[span_462](end_span)
          `  *Wallet Credit:* +${bonusCredits} Credits${fbRes.ok ? " (will be added to your RaptorPay account)" : ""}\n` +[span_463](start_span)[span_463](end_span)
          `  *Message:*      *RaptorPay Giveaway Bot*                                      `,[span_464](start_span)[span_464](end_span)
        parse_mode: "Markdown",[span_465](start_span)[span_465](end_span)
        reply_markup: mainMenuKeyboard[span_466](start_span)[span_466](end_span)
      });[span_467](start_span)[span_467](end_span)
    } else if (data === "plans_points") {[span_468](start_span)[span_468](end_span)
      await tg("sendMessage", {[span_469](start_span)[span_469](end_span)
        chat_id: chatId,[span_470](start_span)[span_470](end_span)
        text:[span_471](start_span)[span_471](end_span)
          `  *RAPTOR PAY MEMBERSHIP PLANS (30 DAYS)*\n` +[span_472](start_span)[span_472](end_span)
          `                    \n` +[span_473](start_span)[span_473](end_span)
          `  *Bronze ( 49 / 30 days)*   *2 Points*\n` +[span_474](start_span)[span_474](end_span)
          `  ${PLANS.p49.benefits.join("   ")}\n\n` +[span_475](start_span)[span_475](end_span)
          `  *Silver ( 99 / 30 days)*   *3 Points*\n` +[span_476](start_span)[span_476](end_span)
          `  ${PLANS.p99.benefits.join("   ")}\n\n` +[span_477](start_span)[span_477](end_span)
          `  *Gold ( 199 / 30 days)*   *5 Points* (First 50 Users Offer)\n` +[span_478](start_span)[span_478](end_span)
          `  ${PLANS.p199.benefits.join("   ")}\n\n` +[span_479](start_span)[span_479](end_span)
          `  *Developer ( 399 / 30 days)*   *10 Points*\n` +[span_480](start_span)[span_480](end_span)
          `  ${PLANS.p399.benefits.join("   ")}\n\n` +[span_481](start_span)[span_481](end_span)
          `  *Unlimited ( 499 / 30 days)*   *15 Points*\n` +[span_482](start_span)[span_482](end_span)
          `  ${PLANS.p499.benefits.join(" | ")}\n\n` +[span_483](start_span)[span_483](end_span)
          `            ,                                    `,[span_484](start_span)[span_484](end_span)
        parse_mode: "Markdown",[span_485](start_span)[span_485](end_span)
        reply_markup: mainMenuKeyboard[span_486](start_span)[span_486](end_span)
      });[span_487](start_span)[span_487](end_span)
    } else if (data === "how_it_works") {[span_488](start_span)[span_488](end_span)
      await tg("sendMessage", {[span_489](start_span)[span_489](end_span)
        chat_id: chatId,[span_490](start_span)[span_490](end_span)
        text:[span_491](start_span)[span_491](end_span)
          `  *HOW TO USE RAPTOR PAY GIVEAWAY BOT*\n` +[span_492](start_span)[span_492](end_span)
          `                    \n` +[span_493](start_span)[span_493](end_span)
          `1   *Verify:*                      *Verify & Unlock RaptorPay*      \n` +[span_494](start_span)[span_494](end_span)
          `2   *UID / Email & Membership:*      *RaptorPay UID*    *Email*      ,                                             \n` +[span_495](start_span)[span_495](end_span)
          `3   *Points (Lifetime):*\n` +[span_496](start_span)[span_496](end_span)
          `     2 Points = Bronze ( 49 / 30 days)\n` +[span_497](start_span)[span_497](end_span)
          `     3 Points = Silver ( 99 / 30 days)\n` +[span_498](start_span)[span_498](end_span)
          `     5 Points = Gold ( 199 / 30 days)\n` +[span_499](start_span)[span_499](end_span)
          `     10 Points = Developer ( 399 / 30 days)\n` +[span_500](start_span)[span_500](end_span)
          `     15 Points = Unlimited ( 499 / 30 days)\n` +[span_501](start_span)[span_501](end_span)
          `4   *Open RaptorPay:* ${APP_URL}`,[span_502](start_span)[span_502](end_span)
        parse_mode: "Markdown",[span_503](start_span)[span_503](end_span)
        reply_markup: mainMenuKeyboard[span_504](start_span)[span_504](end_span)
      });[span_505](start_span)[span_505](end_span)
    } else if (data === "ref_history") {[span_506](start_span)[span_506](end_span)
      let rows = [];[span_507](start_span)[span_507](end_span)
      if (FIREBASE_DB_URL) {[span_508](start_span)[span_508](end_span)
        try {[span_509](start_span)[span_509](end_span)
          const r = await fetch(`${fbBase()}/botReferrals/${encodeURIComponent(String(userId))}.json`);[span_510](start_span)[span_510](end_span)
          if (r.ok) { const d = await r.json(); rows = d ? Object.values(d) : []; }[span_511](start_span)[span_511](end_span)
        } catch {}[span_512](start_span)[span_512](end_span)
      }[span_513](start_span)[span_513](end_span)
      rows.sort((a, b) => (b.at || 0) - (a.at || 0));[span_514](start_span)[span_514](end_span)
      const total = rows.reduce((sum, x) => sum + (Number(x.points) || 1), 0);[span_515](start_span)[span_515](end_span)
      const lines = rows.slice(0, 15).map((x, i) =>[span_516](start_span)[span_516](end_span)
        `${i + 1}. ID ending ${String(x.userId || "").slice(-4)} | +${Number(x.points) || 1} pt | ${new Date(x.at || 0).toISOString().slice(0, 10)}`[span_517](start_span)[span_517](end_span)
      );[span_518](start_span)[span_518](end_span)
      await tg("sendMessage", {[span_519](start_span)[span_519](end_span)
        chat_id: chatId,[span_520](start_span)[span_520](end_span)
        text:[span_521](start_span)[span_521](end_span)
          `*REFERRAL HISTORY*\n\n` +[span_522](start_span)[span_522](end_span)
          `Total referrals: \`${rows.length}\`\n` +[span_523](start_span)[span_523](end_span)
          `Points earned: \`${total}\`\n\n` +[span_524](start_span)[span_524](end_span)
          (lines.length ? lines.join("\n") : "No referrals yet. Share your link from Refer & Earn."),[span_525](start_span)[span_525](end_span)
        parse_mode: "Markdown",[span_526](start_span)[span_526](end_span)
        reply_markup: mainMenuKeyboard[span_527](start_span)[span_527](end_span)
      });[span_528](start_span)[span_528](end_span)
    } else if (data === "contact_support") {[span_529](start_span)[span_529](end_span)
      await tg("sendMessage", {[span_530](start_span)[span_530](end_span)
        chat_id: chatId,[span_531](start_span)[span_531](end_span)
        text: "*Contact Support*\n\n@raptorpayhelp_bot",[span_532](start_span)[span_532](end_span)
        parse_mode: "Markdown",[span_533](start_span)[span_533](end_span)
        reply_markup: mainMenuKeyboard[span_534](start_span)[span_534](end_span)
      });[span_535](start_span)[span_535](end_span)
    }[span_536](start_span)[span_536](end_span)

    return res.status(200).json({ ok: true });[span_537](start_span)[span_537](end_span)
  }[span_538](start_span)[span_538](end_span)

  const msg = body.message;[span_539](start_span)[span_539](end_span)
  if (msg?.text) {[span_540](start_span)[span_540](end_span)
    const chatId = msg.chat.id;[span_541](start_span)[span_541](end_span)
    const userId = msg.from?.id;[span_542](start_span)[span_542](end_span)
    const text = msg.text.trim();[span_543](start_span)[span_543](end_span)
    const user = getUser(userId);[span_544](start_span)[span_544](end_span)
    await hydrateUser(userId, user);[span_545](start_span)[span_545](end_span)

    if (text.startsWith("/start")) {[span_546](start_span)[span_546](end_span)
      const refId = text.split(/\s+/)[1];[span_547](start_span)[span_547](end_span)
      if (refId && String(refId) !== String(userId) && !user.referredBy) {[span_548](start_span)[span_548](end_span)
        user.referredBy = String(refId);[span_549](start_span)[span_549](end_span)
        const checkNewUser = await checkBothChannels(userId);[span_550](start_span)[span_550](end_span)
        if (checkNewUser.ok) {[span_551](start_span)[span_551](end_span)
          const refUser = getUser(refId);[span_552](start_span)[span_552](end_span)
          refUser.points += 1;[span_553](start_span)[span_553](end_span)
          await recordReferral(refId, userId);[span_554](start_span)[span_554](end_span)
          await tg("sendMessage", {[span_555](start_span)[span_555](end_span)
            chat_id: refId,[span_556](start_span)[span_556](end_span)
            text:[span_557](start_span)[span_557](end_span)
              `  *                   !*\n` +[span_558](start_span)[span_558](end_span)
              `                : \`${refUser.points}\``,[span_559](start_span)[span_559](end_span)
            parse_mode: "Markdown[span_560](start_span)"[span_560](end_span)
          });[span_561](start_span)[span_561](end_span)
        }[span_562](start_span)[span_562](end_span)
      }[span_563](start_span)[span_563](end_span)

      await sendJoinGate([span_564](start_span)[span_564](end_span)
        chatId,[span_565](start_span)[span_565](end_span)
        `  *RAPTOR PAY GIVEAWAY BOT*                   !\n1 Month Plans: Bronze  49 | Silver  99 | Gold  199 | Developer  399 | Unlimited  499`[span_566](start_span)[span_566](end_span)
      );[span_567](start_span)[span_567](end_span)
      return res.status(200).json({ ok: true });[span_568](start_span)[span_568](end_span)
    }[span_569](start_span)[span_569](end_span)

    if (user.awaitingUid) {[span_570](start_span)[span_570](end_span)
      const cleanInput = text.trim();[span_571](start_span)[span_571](end_span)
      const alreadyUsed = await isUidAlreadyUsed(cleanInput);[span_572](start_span)[span_572](end_span)

      if (alreadyUsed) {[span_573](start_span)[span_573](end_span)
        const mine = String(alreadyUsed.telegramId || "") === String(userId);[span_574](start_span)[span_574](end_span)
        await tg("sendMessage", {[span_575](start_span)[span_575](end_span)
          chat_id: chatId,[span_576](start_span)[span_576](end_span)
          text:[span_577](start_span)[span_577](end_span)
            `*UID / Email already registered*\n` +[span_578](start_span)[span_578](end_span)
            `\n` +[span_579](start_span)[span_579](end_span)
            `\`${maskIdentity(cleanInput)}\` ` +[span_580](start_span)[span_580](end_span)
            (mine[span_581](start_span)[span_581](end_span)
              ? `is already linked to your Telegram account. Your reward is in your RaptorPay account.`[span_582](start_span)[span_582](end_span)
              : `has already been used on another Telegram account, so it cannot be used again.`) +[span_583](start_span)[span_583](end_span)
            `\n\nSend a different RaptorPay UID / Email to continue.`,[span_584](start_span)[span_584](end_span)
          parse_mode: "Markdown",[span_585](start_span)[span_585](end_span)
          reply_markup: mainMenuKeyboard[span_586](start_span)[span_586](end_span)
        });[span_587](start_span)[span_587](end_span)
        return res.status(200).json({ ok: true });[span_588](start_span)[span_588](end_span)
      }[span_589](start_span)[span_589](end_span)

      let assignedPlan = PLANS.p199;[span_590](start_span)[span_590](end_span)
      if (db.first50GoldCount < 50) {[span_591](start_span)[span_591](end_span)
        db.first50GoldCount += 1;[span_592](start_span)[span_592](end_span)
        assignedPlan = PLANS.p199;[span_593](start_span)[span_593](end_span)
      } else if (user.points >= 15) {[span_594](start_span)[span_594](end_span)
        assignedPlan = PLANS.p499;[span_595](start_span)[span_595](end_span)
      } else if (user.points >= 10) {[span_596](start_span)[span_596](end_span)
        assignedPlan = PLANS.p399;[span_597](start_span)[span_597](end_span)
      } else if (user.points >= 5) {[span_598](start_span)[span_598](end_span)
        assignedPlan = PLANS.p199;[span_599](start_span)[span_599](end_span)
      } else if (user.points >= 3) {[span_600](start_span)[span_600](end_span)
        assignedPlan = PLANS.p99;[span_601](start_span)[span_601](end_span)
      } else if (user.points >= 2) {[span_602](start_span)[span_602](end_span)
        assignedPlan = PLANS.p49;[span_603](start_span)[span_603](end_span)
      }[span_604](start_span)[span_604](end_span)

      const credits = rollRandomCreditsUpTo10();[span_605](start_span)[span_605](end_span)
      const dbKey = toDbKey(cleanInput);[span_606](start_span)[span_606](end_span)
      await reserveUid(cleanInput, userId);[span_607](start_span)[span_607](end_span)
      db.verifiedUids.add(dbKey.toUpperCase());[span_608](start_span)[span_608](end_span)
      user.uid = cleanInput;[span_609](start_span)[span_609](end_span)
      user.dbKey = dbKey;[span_610](start_span)[span_610](end_span)
      user.activePlanKey = assignedPlan.key;[span_611](start_span)[span_611](end_span)
      user.activeCode = assignedPlan.code;[span_612](start_span)[span_612](end_span)
      user.creditsReceived = credits;[span_613](start_span)[span_613](end_span)
      user.awaitingUid = false;[span_614](start_span)[span_614](end_span)

      const fbSync = await syncToRaptorFirebase({[span_615](start_span)[span_615](end_span)
        rawInput: cleanInput,[span_616](start_span)[span_616](end_span)
        telegramId: userId,[span_617](start_span)[span_617](end_span)
        planObj: assignedPlan,[span_618](start_span)[span_618](end_span)
        credits[span_619](start_span)[span_619](end_span)
      });[span_620](start_span)[span_620](end_span)

      await postActivityLog({[span_621](start_span)[span_621](end_span)
        from: msg.from,[span_622](start_span)[span_622](end_span)
        uid: cleanInput,[span_623](start_span)[span_623](end_span)
        membershipTitle: assignedPlan.title,[span_624](start_span)[span_624](end_span)
        credits,[span_625](start_span)[span_625](end_span)
        ok: fbSync.ok[span_626](start_span)[span_626](end_span)
      });[span_627](start_span)[span_627](end_span)

      await tg("sendMessage", {[span_628](start_span)[span_628](end_span)
        chat_id: chatId,[span_629](start_span)[span_629](end_span)
        text:[span_630](start_span)[span_630](end_span)
          `  *RAPTOR PAY MEMBERSHIP APPLIED*  \n` +[span_631](start_span)[span_631](end_span)
          `                    \n` +[span_632](start_span)[span_632](end_span)
          `  *Message:*      *RaptorPay Giveaway Bot*                    \n` +[span_633](start_span)[span_633](end_span)
          `  *RaptorPay UID / Email:* \`${cleanInput}\`\n` +[span_634](start_span)[span_634](end_span)
          `  *Plan:* ${assignedPlan.title}\n` +[span_635](start_span)[span_635](end_span)
          `   *Code:* \`${assignedPlan.code}\`\n` +[span_636](start_span)[span_636](end_span)
          `  *Wallet Credits:* +${credits} Credits${fbSync.ok ? " (will be added to your RaptorPay account)" : ""}\n` +[span_637](start_span)[span_637](end_span)
          `  *Notification:* RaptorPay                              \n\n` +[span_638](start_span)[span_638](end_span)
          `  *      :* ${assignedPlan.benefits.join("   ")}`,[span_639](start_span)[span_639](end_span)
        parse_mode: "Markdown",[span_640](start_span)[span_640](end_span)
        reply_markup: mainMenuKeyboard[span_641](start_span)[span_641](end_span)
      });[span_642](start_span)[span_642](end_span)
      return res.status(200).json({ ok: true });[span_643](start_span)[span_643](end_span)
    }[span_644](start_span)[span_644](end_span)

    if (!user.joinedDone) {[span_645](start_span)[span_645](end_span)
      await sendJoinGate(chatId, "                            ,     *Verify & Unlock RaptorPay*      ");[span_646](start_span)[span_646](end_span)
    } else {[span_647](start_span)[span_647](end_span)
      await tg("sendMessage", {[span_648](start_span)[span_648](end_span)
        chat_id: chatId,[span_649](start_span)[span_649](end_span)
        text: "                  RaptorPay                           ",[span_650](start_span)[span_650](end_span)
        parse_mode: "Markdown",[span_651](start_span)[span_651](end_span)
        reply_markup: mainMenuKeyboard[span_652](start_span)[span_652](end_span)
      });[span_653](start_span)[span_653](end_span)
    }[span_654](start_span)[span_654](end_span)
  }[span_655](start_span)[span_655](end_span)

  return res.status(200).json({ ok: true });[span_656](start_span)[span_656](end_span)
}[span_657](start_span)[span_657](end_span)
