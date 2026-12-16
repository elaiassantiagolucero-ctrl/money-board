// Wallet widget for Scriptable (iPhone). Shows your total balance and your savings on the Home Screen.
// It reads your bank through SimpleFIN Bridge, read-only. It cannot move money.
// The bank key is kept in this phone's Keychain. Nothing is sent anywhere except to SimpleFIN.
// Setup: run this script once inside the Scriptable app and paste a NEW SimpleFIN setup token when it asks.

const KEY = "wallet-widget-access";   // the read-only bank key
const CACHE = "wallet-widget-cache";  // last numbers, so the widget asks SimpleFIN at most once an hour (SimpleFIN allows about 24 asks a day)
const WALLET = "https://elaiassantiagolucero-ctrl.github.io/money-board/";
const HOUR = 60 * 60 * 1000;

function money(n) { return n.toLocaleString("en-US", { style: "currency", currency: "USD" }); }

// A SimpleFIN address split into its parts, or null if it is anything else.
function parts(access) {
  const m = /^https:\/\/([^:@\/]+):([^@\/]+)@([a-z0-9.-]+)(\/.*)?$/i.exec(String(access).trim());
  if (!m || !/(^|\.)simplefin\.org$/i.test(m[3])) return null;
  return { user: decodeURIComponent(m[1]), pass: decodeURIComponent(m[2]), base: "https://" + m[3] + (m[4] || "").replace(/\/$/, "") };
}

async function ask(title, message, actions, field) {
  const a = new Alert();
  a.title = title; a.message = message;
  if (field) a.addTextField(field, "");
  actions.forEach(x => a.addAction(x));
  a.addCancelAction("Cancel");
  const i = await a.presentAlert();
  return { i, text: field ? a.textFieldValue(0) : "" };
}

// One-time setup: swap the setup token for the read-only key.
async function connect() {
  const r = await ask("Connect your bank", "Paste a NEW setup token from SimpleFIN Bridge. A token works once, so make a new one there for this widget.", ["Connect"], "Setup token");
  if (r.i < 0) return false;
  let claim = "";
  try { claim = Data.fromBase64String(r.text.trim()).toRawString(); } catch (e) {}
  if (!/^https:\/\/([a-z0-9-]+\.)*simplefin\.org\//i.test(claim || "")) { await ask("That did not work", "That does not look like a SimpleFIN setup token. Copy it again and run this script once more.", ["OK"]); return false; }
  const req = new Request(claim); req.method = "POST";
  const access = (await req.loadString()).trim();
  if (!parts(access)) { await ask("That did not work", "SimpleFIN did not accept the token. Make a new one there and run this script again.", ["OK"]); return false; }
  Keychain.set(KEY, access);
  if (Keychain.contains(CACHE)) Keychain.remove(CACHE);
  return true;
}

// The numbers to show: fresh from SimpleFIN when the saved ones are over an hour old, else the saved ones.
async function numbers() {
  let old = null;
  try { if (Keychain.contains(CACHE)) old = JSON.parse(Keychain.get(CACHE)); } catch (e) {}
  if (old && Date.now() - old.at < HOUR) return old;
  try {
    const p = parts(Keychain.get(KEY));
    const req = new Request(p.base + "/accounts?balances-only=1");
    req.headers = { Authorization: "Basic " + Data.fromString(p.user + ":" + p.pass).toBase64String() };
    const j = await req.loadJSON();
    const accounts = (j.accounts || []).map(a => ({ name: String(a.name || ""), balance: Number(a.balance) || 0 }));
    if (!accounts.length) throw new Error("no accounts");
    const sav = accounts.filter(a => /sav/i.test(a.name));
    const now = { at: Date.now(), total: accounts.reduce((s, a) => s + a.balance, 0), savings: sav.length ? sav.reduce((s, a) => s + a.balance, 0) : null };
    Keychain.set(CACHE, JSON.stringify(now));
    return now;
  } catch (e) {
    if (old) { old.stale = true; return old; } // no internet or SimpleFIN is down: show the last numbers
    return null;
  }
}

function line(w, text, size, color, bold) {
  const t = w.addText(text);
  t.font = bold ? Font.boldRoundedSystemFont(size) : Font.mediumSystemFont(size);
  t.textColor = new Color(color); t.minimumScaleFactor = 0.6; t.lineLimit = 1;
  return t;
}

function build(n, message) {
  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = [new Color("#3a1c0c"), new Color("#0c0806")]; g.locations = [0, 1];
  w.backgroundGradient = g;
  w.url = WALLET;
  line(w, "WALLET", 11, "#f5812f", true);
  w.addSpacer(6);
  if (!n) { line(w, message, 13, "#fff7f0", false).lineLimit = 4; return w; }
  line(w, "Balance", 11, "#b3a49a", false);
  line(w, money(n.total), 24, "#fff7f0", true);
  w.addSpacer(6);
  if (n.savings != null) {
    line(w, "Savings", 11, "#b3a49a", false);
    line(w, money(n.savings), 17, "#5fe3a1", true);
  }
  w.addSpacer();
  const df = new DateFormatter(); df.dateFormat = "MMM d, h:mm a";
  line(w, (n.stale ? "Old: " : "") + df.string(new Date(n.at)), 9, "#b3a49a", false);
  w.refreshAfterDate = new Date(Date.now() + HOUR);
  return w;
}

let ready = Keychain.contains(KEY);
if (!config.runsInWidget) {
  if (!ready) ready = await connect();
  else {
    const r = await ask("Wallet widget", "Your bank is connected.", ["Show the widget", "Remove the bank key"]);
    if (r.i === 1) { Keychain.remove(KEY); if (Keychain.contains(CACHE)) Keychain.remove(CACHE); ready = false; }
  }
}
const data = ready ? await numbers() : null;
const widget = build(data, ready ? "Could not reach your bank. It will try again later." : "Open Scriptable and run Wallet once to connect your bank.");
if (config.runsInWidget) Script.setWidget(widget); else await widget.presentSmall();
Script.complete();
