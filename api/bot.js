// ===== KEYS (Vercel Environment Variables ho to wahi use honge) =====
const KEYS = {
  BOT_TOKEN: process.env.BOT_TOKEN || "9046788234:AAFpk-zQwTTV0_6PrIeo8MceuQSA8hY-TxQ",
  SUPPORT_BOT_TOKEN: process.env.SUPPORT_BOT_TOKEN || "9133650751:AAGpr6BwY5PS2MA1dMFODGJmIO_dH-2AsKw",
  COHERE_API_KEY: process.env.COHERE_API_KEY || "F6rOc6mb9zXIbOfr69RfyBgFbBMMZ78HCbpLmyGa",
  ADMIN_ID: String(process.env.ADMIN_ID || "5358005527")
};

const BOT_USERNAME = "raptorpayy_bot";
const APP_URL = "https://raptorpay.vercel.app/";
const DB = "https://quick-pay-3771c-default-rtdb.firebaseio.com";
const FREE_CODE = "1KSPECIALUSER199";

const PLANS = {
  p49: { planId: "bronze", emoji: "🥉", name: "Bronze", price: 49, coins: 15, bonus: 10 },
  p99: { planId: "silver", emoji: "🥈", name: "Silver", price: 99, coins: 20, bonus: 20 },
  p199: { planId: "gold", emoji: "🥇", name: "Gold", price: 199, coins: 55, bonus: 30 },
  p299: { planId: "plus", emoji: "💠", name: "Plus", price: 299, coins: 100, bonus: 50 },
  p399: { planId: "developer", emoji: "💻", name: "Developer", price: 399, coins: 150, bonus: 75 },
  p499: { planId: "unlimited", emoji: "♾️", name: "Unlimited", price: 499, coins: 200, bonus: 100 }
};
// "Plus" plan app me tabhi lagega jab app ke database me "plus" plan bana ho
const APP_PLANS = ["bronze", "silver", "gold", "developer", "unlimited"];
const titleOf = (p) => `${p.name} (₹${p.price} / 30d)`;

// ---------- helpers ----------
const telegram = async (token, method, payload) => {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return await r.json();
  } catch (err) {
    console.error("Telegram error:", err);
    return { ok: false };
  }
};

const path = (p) => `${DB}/${p.split("/").map(encodeURIComponent).join("/")}.json`;

// Padhne me galti ho to error aata hai, taaki purana data khali se overwrite na ho
const dbGet = async (p) => {
  const r = await fetch(path(p));
  if (!r.ok) throw new Error(`DB read failed ${r.status}`);
  return await r.json();
};

const dbPut = async (p, value) => {
  try {
    const r = await fetch(path(p), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(value)
    });
    return r.ok;
  } catch {
    return false;
  }
};

const toDbKey = (input) => {
  const s = String(input || "").trim();
  return s.includes("@") ? s.toLowerCase().replace(/[^a-z0-9]/g, "_") : s;
};

const validId = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || /^[A-Za-z0-9]{6,40}$/.test(s);

// =========================================================
// SUPPORT BOT (?mode=support)
// =========================================================
let adminOnlineMemory = false;

async function supportBot(req, res) {
  const send = (chat_id, text) => telegram(KEYS.SUPPORT_BOT_TOKEN, "sendMessage", { chat_id, text });
  const done = () => res.status(200).json({ ok: true });
  const msg = req.body?.message;
  if (!msg?.text) return done();

  const chatId = msg.chat.id;
  const senderId = String(msg.from?.id || "");
  const text = msg.text.trim();
  const isAdmin = senderId === KEYS.ADMIN_ID;
  const hindi =
    /[\u0900-\u097F]/.test(text) ||
    /\b(kya|hai|hain|kaise|kahan|kab|kyun|mera|meri|mere|aap|tum|chahiye|nahi|haan|batao|karo|karna|milega|bhejo|sawal|madad)\b/i.test(text);

  if (isAdmin && (text === "/online" || text === "/offline")) {
    adminOnlineMemory = text === "/online";
    await dbPut("supportBot/adminOnline", adminOnlineMemory);
    await send(chatId, `Admin Status: ${adminOnlineMemory ? "ONLINE" : "OFFLINE"}`);
    return done();
  }

  if (isAdmin && msg.reply_to_message) {
    const target = msg.reply_to_message.text?.match(/^ID: (\d+)$/m)?.[1];
    if (target) {
      await send(target, text);
      return done();
    }
  }

  let online = adminOnlineMemory;
  try {
    const saved = await dbGet("supportBot/adminOnline");
    if (typeof saved === "boolean") online = saved;
  } catch {}

  if (online && !isAdmin) {
    const name = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") || "User";
    const fwd = await send(KEYS.ADMIN_ID, `ID: ${senderId}\nName: ${name}\nMessage: ${text}`);
    await send(
      chatId,
      fwd.ok
        ? hindi ? "आपका मैसेज एडमिन को भेज दिया है।" : "Your message was sent to the admin."
        : hindi ? "मैसेज नहीं भेजा जा सका, फिर कोशिश करें।" : "Message could not be sent, please try again."
    );
    return done();
  }
  if (online) return done();

  let reply = null;
  try {
    const r = await fetch("https://api.cohere.ai/compatibility/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEYS.COHERE_API_KEY}` },
      body: JSON.stringify({
        model: "command-a-03-2025",
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content: hindi
              ? "आप RaptorPay के AI सपोर्ट असिस्टेंट हैं। साफ़ और मददगार जवाब हिंदी में दें।"
              : "You are a helpful AI support assistant for RaptorPay. Answer clearly and concisely in English."
          },
          { role: "user", content: text }
        ]
      })
    });
    if (r.ok) reply = (await r.json())?.choices?.[0]?.message?.content?.trim();
  } catch (err) {
    console.error("Support AI error:", err);
  }
  await send(
    chatId,
    reply || (hindi ? "एडमिन अभी ऑफलाइन हैं, थोड़ी देर बाद प्रयास करें।" : "Admin is offline, please try again shortly.")
  );
  return done();
}

// =========================================================
// MAIN MENU BOT
// =========================================================
const tg = (method, payload) => telegram(KEYS.BOT_TOKEN, method, payload);

const loadUser = async (id) => {
  const d = (await dbGet(`botMenuProfile/${id}`)) || {};
  let linkedId = d.linkedId || null;
  if (!linkedId) linkedId = (await dbGet(`botGiveawayUsers/${id}`))?.input || null;
  return {
    points: Number(d.points) || 0,
    bonus: Number(d.bonus) || 0,
    linkedId,
    activeMembership: d.activeMembership || null,
    free199Sent: !!d.free199Sent,
    awaitingId: !!d.awaitingId,
    pendingPlanKey: d.pendingPlanKey || null,
    lastBotMsgId: d.lastBotMsgId || null
  };
};

const saveUser = (id, user) => dbPut(`botMenuProfile/${id}`, { ...user, updatedAt: new Date().toISOString() });

const pushReward = ({ user, telegramId, plan, free }) =>
  dbPut(`botRewards/${toDbKey(user.linkedId)}/tg_${Date.now()}_${telegramId}`, {
    amount: free ? 0 : plan.bonus,
    kind: "bonus",
    planId: plan.planId,
    planTitle: titleOf(plan),
    months: 1,
    claimed: false, // false hona zaruri hai, tabhi app me lagega
    source: "RaptorPay Telegram Bot",
    telegramId: String(telegramId),
    input: user.linkedId,
    createdAt: Date.now()
  });

const giveFreeGold = async (userId, user) => {
  if (!user.linkedId) return false;
  if (user.free199Sent) return true;
  const ok = await pushReward({ user, telegramId: userId, plan: PLANS.p199, free: true });
  if (ok) {
    user.free199Sent = true;
    if (!user.activeMembership) user.activeMembership = titleOf(PLANS.p199);
  }
  return ok;
};

const back = [{ text: "⬅️ Back", callback_data: "back_main" }];
const backKeyboard = { inline_keyboard: [back] };
const planNav = { inline_keyboard: [[{ text: "👑 Back to Plans", callback_data: "opt_membership" }], back] };
const copyRow = [{ text: `📋 Copy ${FREE_CODE}`, copy_text: { text: FREE_CODE } }];
const codeKeyboard = { inline_keyboard: [copyRow, back] };

const mainKeyboard = {
  inline_keyboard: [
    [{ text: "🎯 Claim ID", callback_data: "opt_claim_id" }, { text: "👑 Membership", callback_data: "opt_membership" }],
    [{ text: "💎 Wallet", callback_data: "opt_wallet" }, { text: "🔗 Linked IDs", callback_data: "opt_linked_ids" }],
    [{ text: "🚀 Refer & Earn", callback_data: "opt_refer" }, { text: "⚡ How It Works", callback_data: "opt_how" }],
    [{ text: "🎧 Support", callback_data: "opt_support" }, { text: "🌐 Apply Now", url: APP_URL }]
  ]
};

const planLines = () =>
  Object.values(PLANS)
    .map((p) => `• ${p.name} (₹${p.price}): ${p.planId === "gold" ? "FREE" : `${p.coins} Coins`}`)
    .join("\n");

const membershipKeyboard = {
  inline_keyboard: [
    ...Object.entries(PLANS).map(([key, p]) => [
      {
        text: `${p.emoji} ${titleOf(p)} • ${p.planId === "gold" ? "FREE" : `${p.coins} Coins`}`,
        callback_data: `buy_${key}`
      }
    ]),
    back
  ]
};

// Purana message hata kar naya bhejta hai
const show = async (chatId, user, text, reply_markup, extra = {}) => {
  if (user.lastBotMsgId) await tg("deleteMessage", { chat_id: chatId, message_id: user.lastBotMsgId });
  const sent = await tg("sendMessage", { chat_id: chatId, text, reply_markup, ...extra });
  user.lastBotMsgId = sent?.result?.message_id || null;
};

// Code par tap karte hi copy ho jata hai
const showCode = (chatId, user, heading) =>
  show(
    chatId,
    user,
    `${heading}\n━━━━━━━━━━━━━━━\n` +
      `🔗 Linked ID: ${user.linkedId.replace(/[<>&]/g, "")}\n` +
      `⚡ Gold plan aapki ID par bhej diya gaya hai. RaptorPay app kholein.\n\n` +
      `🎟️ Promo Code (tap to copy):\n<code>${FREE_CODE}</code>`,
    codeKeyboard,
    { parse_mode: "HTML" }
  );

const mainMenu = (chatId, user) => {
  user.awaitingId = false;
  user.pendingPlanKey = null;
  return show(
    chatId,
    user,
    `⚡ RAPTOR PAY MENU\n━━━━━━━━━━━━━━━\n` +
      `⏳ Offer Valid Till January 2027 Only\n\n` +
      `🪙 Coins: ${user.points}\n🎁 Bonus: ₹${user.bonus}\n` +
      `🔗 Linked ID: ${user.linkedId || "Not Linked"}\n👑 Plan: ${user.activeMembership || "None"}\n\n` +
      `Select an option below:`,
    mainKeyboard
  );
};

const offerOpen = () => Date.now() < Date.UTC(2027, 1, 1);

const buyPlan = async (chatId, userId, user, key) => {
  const plan = PLANS[key];
  if (!plan) return mainMenu(chatId, user);
  if (!offerOpen()) return show(chatId, user, "⏳ Ye offer khatam ho chuka hai.", backKeyboard);

  if (!user.linkedId) {
    user.awaitingId = true;
    user.pendingPlanKey = key;
    return show(chatId, user, `🔗 LINK ID REQUIRED\n━━━━━━━━━━━━━━━\nSend your RaptorPay UID or Email ID.`, backKeyboard);
  }

  if (plan.planId === "gold") {
    if (await giveFreeGold(userId, user)) return showCode(chatId, user, "🎉 GOLD (₹199) FREE UNLOCKED");
    return show(chatId, user, "⚠️ Abhi sync nahi hua, thodi der baad try karein.", planNav);
  }

  if (!APP_PLANS.includes(plan.planId)) {
    return show(chatId, user, `⚠️ ${plan.name} plan abhi available nahi hai.`, planNav);
  }

  if (user.points < plan.coins) {
    return show(
      chatId,
      user,
      `⚠️ NOT ENOUGH COINS\n━━━━━━━━━━━━━━━\nPlan: ${titleOf(plan)}\nRequired: ${plan.coins}\nYour Coins: ${user.points}`,
      planNav
    );
  }

  // Coins tabhi katenge jab reward app tak pahunch jaye
  if (!(await pushReward({ user, telegramId: userId, plan, free: false }))) {
    return show(chatId, user, "⚠️ Sync fail hua. Aapke coins nahi kate.", planNav);
  }
  user.points -= plan.coins;
  user.bonus += plan.bonus;
  user.activeMembership = titleOf(plan);
  return show(
    chatId,
    user,
    `🎉 MEMBERSHIP SENT\n━━━━━━━━━━━━━━━\n👑 ${titleOf(plan)}\n🎁 Bonus: +₹${plan.bonus}\n` +
      `🪙 Remaining Coins: ${user.points}\n⚡ RaptorPay app kholein, plan apne aap lag jayega.`,
    planNav
  );
};

const onButton = async (chatId, userId, user, data) => {
  user.awaitingId = false;
  user.pendingPlanKey = null;

  if (data === "opt_claim_id") {
    if (!user.linkedId) {
      user.awaitingId = true;
      return show(
        chatId,
        user,
        `🎯 CLAIM ID\n━━━━━━━━━━━━━━━\nSend your RaptorPay UID or Email ID once.\n• Saved permanently\n• ₹199 plan FREE`,
        backKeyboard
      );
    }
    if (offerOpen() && (await giveFreeGold(userId, user))) return showCode(chatId, user, "🎯 CLAIM ID");
    return show(chatId, user, `🎯 Saved ID: ${user.linkedId}\n⚠️ Offer abhi apply nahi ho saka.`, backKeyboard);
  }
  if (data === "opt_membership") {
    return show(
      chatId,
      user,
      `👑 MEMBERSHIP PLANS\n━━━━━━━━━━━━━━━\n🪙 Your Coins: ${user.points}\n\n${planLines()}`,
      membershipKeyboard
    );
  }
  if (data.startsWith("buy_")) return buyPlan(chatId, userId, user, data.replace(/^buy_(plan_)?/, ""));
  if (data === "opt_wallet") {
    return show(
      chatId,
      user,
      `💎 WALLET\n━━━━━━━━━━━━━━━\n🪙 Coins: ${user.points}\n🎁 Bonus: ₹${user.bonus}\n👑 Plan: ${user.activeMembership || "None"}`,
      backKeyboard
    );
  }
  if (data === "opt_linked_ids") {
    return show(chatId, user, `🔗 LINKED ID\n━━━━━━━━━━━━━━━\n${user.linkedId || "Not Linked"}`, backKeyboard);
  }
  if (data === "opt_refer") {
    return show(
      chatId,
      user,
      `🚀 REFER & EARN\n━━━━━━━━━━━━━━━\n🪙 Coins: ${user.points}\n\n${planLines()}\n\n` +
        `🔗 Your Link:\nhttps://t.me/${BOT_USERNAME}?start=${userId}`,
      backKeyboard
    );
  }
  if (data === "opt_how" || data === "opt_how_it_works") {
    return show(
      chatId,
      user,
      `⚡ HOW IT WORKS\n━━━━━━━━━━━━━━━\n1️⃣ Claim ID me Email ya UID bhejein.\n2️⃣ ₹199 Gold plan FREE milega.\n` +
        `3️⃣ Refer karke coins jodein.\n4️⃣ Membership me jaakar plan lein.`,
      backKeyboard
    );
  }
  if (data === "opt_support") {
    return show(chatId, user, `🎧 SUPPORT\n━━━━━━━━━━━━━━━\nContact @raptorpayhelp_bot`, backKeyboard);
  }
  return mainMenu(chatId, user);
};

const onText = async (chatId, userId, user, text) => {
  if (text.startsWith("/start")) {
    const refId = text.split(/\s+/)[1];
    // Har naye user ka referral sirf ek baar gina jayega
    if (/^\d+$/.test(refId || "") && refId !== String(userId) && !user.lastBotMsgId && !user.linkedId) {
      if (!(await dbGet(`botReferrals/${userId}`)) && (await dbPut(`botReferrals/${userId}`, refId))) {
        const ref = await loadUser(refId);
        ref.points += 1;
        await saveUser(refId, ref);
      }
    }
    return mainMenu(chatId, user);
  }

  if (user.awaitingId && !user.linkedId) {
    if (!validId(text)) {
      return show(chatId, user, "⚠️ Sahi Email ID ya UID bhejein (bina space ke).", backKeyboard);
    }
    const pending = user.pendingPlanKey;
    user.linkedId = text;
    user.awaitingId = false;
    user.pendingPlanKey = null;
    await dbPut(`botGiveawayUsers/${userId}`, { input: text, dbKey: toDbKey(text), updatedAt: new Date().toISOString() });
    const ok = offerOpen() && (await giveFreeGold(userId, user));
    if (pending && pending !== "p199") return buyPlan(chatId, userId, user, pending);
    if (ok) return showCode(chatId, user, "✅ ID SAVED & LOCKED");
    return show(chatId, user, `✅ ID saved: ${text}\n⚠️ Offer abhi apply nahi ho saka.`, backKeyboard);
  }

  return mainMenu(chatId, user);
};

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(200).send("RAPTOR PAY Bot Active");
  if (req.query?.mode === "support") return supportBot(req, res);

  const cq = req.body?.callback_query;
  const msg = req.body?.message;
  const chatId = cq ? cq.message?.chat?.id : msg?.chat?.id;
  const userId = cq ? cq.from?.id : msg?.from?.id;
  if (cq) await tg("answerCallbackQuery", { callback_query_id: cq.id });
  if (!chatId || !userId || (!cq && !msg?.text)) return res.status(200).json({ ok: true });

  try {
    const user = await loadUser(userId);
    if (cq) {
      user.lastBotMsgId = cq.message.message_id;
      await onButton(chatId, userId, user, cq.data || "");
    } else {
      await onText(chatId, userId, user, msg.text.trim());
    }
    await saveUser(userId, user);
  } catch (err) {
    console.error("Main bot error:", err);
    await tg("sendMessage", { chat_id: chatId, text: "⚠️ Server busy hai, /start dobara bhejein." });
  }
  return res.status(200).json({ ok: true });
  }
