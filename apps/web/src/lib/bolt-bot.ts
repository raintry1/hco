// Bolt Video Bot — the keyword chatbot rules.
//
// Ported 1:1 from the standalone `bolt-bot.html` the owner supplied (menu,
// welcome, fallback, rule list, exact/contains match, and the Levenshtein
// "Do you mean X?" fuzzy pass). Kept as data + pure functions so the UI
// (components/ai/bolt-chat.tsx) stays presentational.
//
// When the fuzzy pass finds nothing, we fall back to the older bot.js port in
// lib/bolt-content.ts, which still covers a handful of extra long-tail
// commands. Keep that fallback last so these rules always win.

import { getBoltReply } from '@/lib/bolt-content';

export interface BoltRule {
  patterns: string[];
  reply: string;
}

export const BOLT_MENU = `<b>Type any command below and send. Scout will instantly reply.</b>

<b>[ HCO BOT MENU ]</b>

📸 Camera Hack
🕸️ Dark Web
🔢 OTP Bypass
🔥 Attacks & Exploits
💣 DDoS Attack
🔨 Bruteforce Attack
📸 Instagram Bruteforce
👥 FB Cloning
📶 SS7 Attack
⚠️ WhatsApp Virus
💥 WhatsApp Crash
💣 WhatsApp Bombing
📩 SMS Bombing
📦 Payload
🦅 Dark Eagle
💀 Ransomware
🌐 Hack Website

🛠️ Hacking Tools
📂 Wordlist
📂 Wordlist Path
🧮 Cupp Tool
🔑 Hydra Tool
📡 Routersploit
🕷️ Nikto Tool
🖲️ USB Rubber Ducky
🛠️ Tool-X
📦 Apk Tool
⚡ Powerful Tool

🌑 Dark Web
👨‍💻 Hacking Machine
🆔 Recover Insta ID
🌐 Website Hack
🛰️ Info Gathering & OSINT
📱 Find Phone
📍 Hack Location
🌍 IP Hack
🎯 Scope Hunter
⌨️ Key Logger
📞 Fake Number
🇺🇸 USA Number
🌍 Free Proxy

🎮 Game Hacks
🎮 BGMI Hack
🎮 Free Fire Hack

🎓 Learning Zone
🕶️ Learn Hacking
💻 Learn Coding
🎓 Hacking Class
🎥 Hacking Videos
👨‍💻 Be a Hacker

📱 Mobile Hacks
🔥 WiFi Hack
🐉 Kali Nethunter
📲 Download Termux
🖥️ Termux X11
🛠️ Termux Toolkit
📖 Termux Tutorial
📱 Root Android
📱 Root Termux
📲 Andrax Hacking
🔌 Install ADB

💬 Social Media Hacks
📘 Facebook Hack
📸 Instagram Hack
📛 Insta ID Ban
💬 WhatsApp Hack
💬 WhatsApp Unban
⚠️ Report FB Account
🔓 Recover FB Account

🔗 Others & Extras
🔗 Hide Link
🔗 Hacking Link
📡 Ngrok Masking
🌐 Install Ngrok
📧 Fake Email
📧 Email Bombing
📱 Virtual Phone
🖼️ Recover Photos
⭐ Premium App
💰 Earn Money Online
🎬 Video
🤖 Bot
🔗 Channel Link
🚀 Metasploit
📧 Gmail Hack
💻 Bug Bounty

━━━━━━━━━━━━━━━━━━━━━━
<b>✨ More options coming soon...</b>
<b>🙏 Thank you</b>
<b>🧑‍💻 Team HCO</b>
━━━━━━━━━━━━━━━━━━━━━━`;

export const BOLT_RULES_TEXT = `<b>Hi there 👋</b>

<b>I'm Hackers Colony Bot 🤖 — Replying on behalf of the Admins</b>
👮👮👮👮👮👮👮👮👮👮
━━━━━━━━━━━━━━━━━━━━━━
<b>🚨 GROUP RULES 📢</b>

• NO Spamming in the group
• No Advertising in the group
• No Selling in the group
• No Promotion in the group
• No Sharing of Links
• No Sharing of Video
• No Sharing of Audio
• Do not DM anyone without permission
• Respect every person in the group
• Don't argue or fight in the group for silly stuff

<b>Anyone breaking rules will be kicked out and banned permanently</b> 🚫

<b>If anything serious contact any admin directly</b> 💬

<b>Team Hackers Colony</b> 🔥`;

export const BOLT_WELCOME = `<b>Scout is online.</b>

Your shortcut to hacking tutorials — type a command and the matching video or setup appears right here.

👉 <b>Type "menu" to see all available commands.</b>

Quick starts: learn hacking · termux tutorial · camera hack · bug bounty

<b>Team HCO</b> 🔥`;

export const BOLT_FALLBACK = `<b>Hmm, I don't recognize that command yet.</b>

Type <b>menu</b> to see all available commands, or try:
• learn hacking
• termux tutorial
• camera hack
• whatsapp hack
• bug bounty
• channel link

<b>Team HCO</b> 🔥`;

/** Quick-tap commands shown under the message list (order = display order). */
export const BOLT_CHIPS = [
  'menu',
  'learn hacking',
  'termux tutorial',
  'camera hack',
  'whatsapp hack',
  'bug bounty',
  'channel link',
  'rules',
] as const;

export const BOLT_RULES: BoltRule[] = [
  { patterns: ['menu', 'help', 'commands'], reply: BOLT_MENU },
  { patterns: ['rules', 'group rules', 'rule'], reply: BOLT_RULES_TEXT },
  {
    patterns: ['hlo', 'hello', 'hi', 'hey'],
    reply: `<b>Hi there 👋</b>

<b>I'm Hackers Colony Bot 🤖 — Replying on behalf of the Admins</b>

📢 <b>Hope you're doing good</b> 😊

Type <b>menu</b> to see all commands. Bot will reply instantly.

<b>Thank you, Team HCO</b> 🔥`,
  },
  {
    patterns: ['channel link'],
    reply: `<b>📺 Subscribe to our Channels 💕</b>

<b>Channel no 1️⃣</b>
https://youtube.com/channel/UCXnBZRpLD7QzcJsUKBF-cKw

<b>Channel no 2️⃣</b>
https://youtube.com/channel/UCEey4KPWqWGGktb4Me8exeA

<b>Channel no 3️⃣</b>
https://youtube.com/channel/UCdoWbP5TmqnrbpenTF7npSA

<b>Website:</b>
https://www.hackerscolonyofficial.blogspot.com`,
  },
  {
    patterns: ['camera hack'],
    reply: `<b>Hack Anyone's Phone Camera 📸 with just a link using Termux</b> 😲

🎥 https://youtu.be/EYp0QiQVi6g`,
  },
  {
    patterns: ['dark web', 'onion sites'],
    reply: `<b>Check if your Email ✉️, Phone 📱, or Password 🔑 has leaked on the Dark Web 🌑</b>

🎥 https://youtu.be/LDu8Vpcw2Ec

Top 5 Dark Web Sites:
🎥 https://youtube.com/shorts/NYgZdFB3yNI`,
  },
  {
    patterns: ['otp bypass', 'bypass otp', 'unlimited otp'],
    reply: `<b>Bypass OTP for any authority using Termux</b>

🎥 https://youtu.be/exxBhel2Bos

📖 https://hackerscolonyofficial.blogspot.com/2021/02/otp-bypass-in-termux-android.html`,
  },
  {
    patterns: ['ddos attack'],
    reply: `<b>Want to freeze or destroy any website? Try this powerful DDoS tool</b> 🔥

🎥 https://fb.watch/zbsARZ17C-/`,
  },
  {
    patterns: ['bruteforce attack', 'instagram bruteforce'],
    reply: `<b>BrutXInsta — Instagram Bruteforce tool</b>

<code>pkg update</code>
<code>pkg upgrade -y</code>
<code>pkg install git -y</code>
<code>git clone https://github.com/Hackerscolonyofficial/BrutXInsta.git</code>
<code>cd BrutXInsta</code>
<code>chmod +x *</code>
<code>bash start.sh</code>

<b>Team HCO</b>`,
  },
  {
    patterns: ['fb cloning', 'facebook cloning'],
    reply: `<b>Facebook Cloning Tool</b>

<code>apt update && apt upgrade</code>
<code>apt install python2</code>
<code>apt install git</code>
<code>git clone https://github.com/htr-tech/haxorbd.git</code>
<code>cd haxorbd</code>
<code>python2 haxor.py</code>

User: <b>haxor</b>
Pass: <b>htrtech</b>`,
  },
  {
    patterns: ['ss7 attack'],
    reply: `<b>What is SS7 Attack & how dangerous is it?</b>

🎥 https://youtu.be/jU4omNHuIdA`,
  },
  {
    patterns: ['whatsapp virus', 'whatsapp malware'],
    reply: `<b>📛 WhatsApp Virus/Malware 💀</b>

🎥 https://youtu.be/SU7DED9acwA`,
  },
  {
    patterns: ['whatsapp crash', 'whatsapp crashing'],
    reply: `<b>Freeze someone's WhatsApp</b> 🥶

🎥 https://www.instagram.com/tv/Ccc4nGflJsz/`,
  },
  {
    patterns: ['whatsapp bombing'],
    reply: `<b>Call and SMS Bombing using Termux</b>
🎥 https://youtu.be/KM6rISAH2Fw

<b>Bulk WhatsApp Bombing</b>
🎥 https://youtu.be/FyPrhNYTxiM`,
  },
  {
    patterns: ['sms bombing'],
    reply: `<b>SMS Bombing — 500 SMS at one time</b>

🎥 https://www.instagram.com/tv/Ccc4nGflJsz/`,
  },
  {
    patterns: ['payload', 'how to make payload'],
    reply: `<b>Create your own Payload using Termux</b> 🤖

🎥 https://fb.watch/bOy6hrzwxR/`,
  },
  {
    patterns: ['dark eagle'],
    reply: `<b>Run Dark Eagle Tool in Termux</b>

🎥 https://youtu.be/g69K-lI4c7A`,
  },
  {
    patterns: ['ransomware'],
    reply: `<b>Destroy anyone's computer/phone using Ransomware</b> 😲

🎥 https://youtu.be/JH1XsItFbbs`,
  },
  {
    patterns: ['hack website', 'hack any website', 'website hack', 'website hacking'],
    reply: `<b>Hack any Website using Termux</b> 🔥

🎥 https://youtu.be/ZRtfxVjl-3s`,
  },
  {
    patterns: ['wordlist'],
    reply: `<b>Generate your own Wordlist in Termux</b>

🎥 https://youtu.be/UOlDFFXz8v4`,
  },
  {
    patterns: ['wordlist path'],
    reply: `<b>Find the wordlist path in Termux</b>

🎥 https://youtu.be/pfYxcLDqBfE`,
  },
  {
    patterns: ['cupp tool'],
    reply: `<b>Create a Wordlist using CUPP Tool</b>

🎥 https://youtu.be/gcbkZ9-EWPQ`,
  },
  {
    patterns: ['hydra tool'],
    reply: `<b>Hydra 🔑 — most powerful Bruteforce tool</b>

🎥 https://youtu.be/I8SPDnT667g`,
  },
  {
    patterns: ['routersploit'],
    reply: `<b>Routersploit 🔓</b> — exploit default router credentials

🎥 https://youtu.be/zqNtEu0upVw`,
  },
  {
    patterns: ['nikto tool', 'nikto'],
    reply: `<b>Use Nikto Tool in Termux without root</b>

🎥 https://youtu.be/PnS4araiRT4`,
  },
  {
    patterns: ['usb rubber ducky'],
    reply: `<b>Make a USB Rubber Ducky</b>

🎥 https://youtu.be/7lDaarWfG-M`,
  },
  {
    patterns: ['tool x', 'tool-x'],
    reply: `<b>Install Tool-X in Termux</b> — 100+ hacking tools

🎥 https://youtu.be/V8JfmHcCi3A`,
  },
  {
    patterns: ['apk tool'],
    reply: `<b>Install Apktool in Termux without root</b>

🎥 https://youtu.be/4G1uQQ0fEwc`,
  },
  {
    patterns: ['powerful tool'],
    reply: `<b>Most powerful tool that runs in Termux without root</b>

🎥 https://youtu.be/IXdL1x1gpLU`,
  },
  {
    patterns: ['hacking machine', 'hacking phone'],
    reply: `<b>Turn your Phone 📱 into an Ethical Hacking Machine</b>

🎥 https://youtu.be/uJ4v6jZYcdo`,
  },
  {
    patterns: ['recover insta id'],
    reply: `<b>Recover banned/disabled Instagram ID</b> 🆔

🎥 https://youtu.be/HMzFTsRsN94`,
  },
  {
    patterns: ['info gathering', 'osint'],
    reply: `<b>Gather anyone's Information using Termux</b> 🕵️

🎥 https://youtu.be/e5_gxM1eQKQ`,
  },
  {
    patterns: ['find phone'],
    reply: `<b>Find your lost/stolen Phone using Termux</b> 📱

🎥 https://youtu.be/UTEfrqzVBB0`,
  },
  {
    patterns: ['hack location', 'location hack', 'track location'],
    reply: `<b>Track anyone's Live Location 📍</b>

<code>apt update && apt upgrade</code>
<code>pkg install git python</code>
<code>git clone https://github.com/thewhiteh4t/seeker.git</code>
<code>cd seeker</code>
<code>./termux-install.sh</code>
<code>python seeker.py</code>

New terminal:
<code>./ngrok http 8080</code>

🎥 https://youtu.be/thFhazjd_8c`,
  },
  {
    patterns: ['ip hack'],
    reply: `<b>Auto IP / Domain Attack Tool</b>

<code>apt update && apt upgrade</code>
<code>apt install git python python2</code>
<code>git clone https://github.com/Bhai4You/Ip-Attack</code>
<code>cd Ip-Attack</code>
<code>bash requirement.sh</code>
<code>python2 ip-attack.py</code>

🎥 https://youtu.be/e7ogIDP5BPg`,
  },
  {
    patterns: ['scope hunter'],
    reply: `<b>Start your first Bug Bounty Program with Termux</b> 🎯

🎥 https://youtu.be/w1FF1YoF1Yk`,
  },
  {
    patterns: ['key logger', 'keylogger'],
    reply: `<b>What is a Keylogger and how dangerous is it?</b> ⌨️

🎥 https://youtu.be/Ye-_iAjxIkU`,
  },
  {
    patterns: ['fake number', 'fake whatsapp'],
    reply: `<b>Fake WhatsApp account with fake number</b>

🎥 https://youtu.be/swhK_OfEFNw`,
  },
  {
    patterns: ['usa number', 'us number'],
    reply: `<b>Get a free USA virtual number</b>

🎥 https://youtu.be/dR4Na1jMN-s`,
  },
  {
    patterns: ['free proxy'],
    reply: `<b>Get free Proxy in Android using Termux</b>

🎥 https://youtu.be/p48HTajO38Y`,
  },
  {
    patterns: ['bgmi hack'],
    reply: `<b>Hack PUBG / BGMI Account</b> 🎮

🎥 https://youtu.be/0vUr4Ex6B1E`,
  },
  {
    patterns: ['free fire hack', 'freefire hack'],
    reply: `<b>Hack Free Fire Game Account</b> 🎮

🎥 https://youtu.be/d3phSxOgMRo`,
  },
  {
    patterns: ['learn hacking'],
    reply: `<b>Learn Hacking using Termux</b>

Part 1 🎥 https://youtu.be/UjpvEPvqL2c
Part 2 🎥 https://youtu.be/Dj4ncHFrkg0`,
  },
  {
    patterns: ['learn coding'],
    reply: `<b>Learn coding using your Smartphone</b> 📱

🎥 https://youtu.be/JN6HZvgTlbw`,
  },
  {
    patterns: ['hacking class'],
    reply: `<b>Watch our Live Hacking Classes</b> 🧑‍🎓

Session 1: https://youtube.com/live/4sKiRz7BKXQ
Session 2: https://youtube.com/live/MBkHWdivjOo
Session 3: https://youtube.com/live/yhvDA4GKExg`,
  },
  {
    patterns: ['hacking videos'],
    reply: `<b>Top Videos From Hackers Colony</b> 🎥

1️⃣ https://fb.watch/lMAqqa4bL2/
2️⃣ https://fb.watch/lMAwUotjsE/
3️⃣ https://fb.watch/lMAZLRICsM/
4️⃣ https://fb.watch/lMB0_ZYuER/
5️⃣ https://fb.watch/lMB4mtajvZ/
6️⃣ https://fb.watch/lMBjhGPdGq/
7️⃣ https://youtu.be/F52qX6srgyU
8️⃣ https://youtu.be/w1FF1YoF1Yk
9️⃣ https://youtu.be/28ZebW9qNY8
🔟 https://youtu.be/yH1HVc523zU`,
  },
  {
    patterns: ['be a hacker'],
    reply: `<b>How to become a Hacker</b> 👨‍💻

🎥 https://youtu.be/k9bTYNC1J8s`,
  },
  {
    patterns: ['wifi hack', 'hack wifi'],
    reply: `<b>Hack Anyone's WiFi 📶</b>

🎥 https://youtu.be/Q_OAPNkCPXU`,
  },
  {
    patterns: ['kali nethunter', 'nethunter'],
    reply: `<b>Install Kali Nethunter in Android without Root</b> 🐉

🎥 https://youtu.be/JzIn3655Tl8`,
  },
  {
    patterns: ['download termux'],
    reply: `<b>Download Termux without errors</b> 📲

🎥 https://youtu.be/WxQPb7RaEZg`,
  },
  {
    patterns: ['termux x11'],
    reply: `<b>Termux X11</b> — Kali Linux without Root

🎥 https://youtu.be/hKypVQuA7yk`,
  },
  {
    patterns: ['termux toolkit'],
    reply: `<b>Termux Toolkit — God of all tools</b> 🔥

🎥 https://youtu.be/uOgpi-o-qG8`,
  },
  {
    patterns: ['termux tutorial'],
    reply: `<b>Termux Tutorial</b>

Part 1: https://youtu.be/UjpvEPvqL2c
Part 2: https://youtu.be/Dj4ncHFrkg0`,
  },
  {
    patterns: ['termux package'],
    reply: `<b>Install all Termux packages in one go</b>

🎥 https://youtu.be/BLYq25x7NCc`,
  },
  {
    patterns: ['root android'],
    reply: `<b>Root Android Phone</b> 📱

🎥 https://youtu.be/F52qX6srgyU`,
  },
  {
    patterns: ['root termux'],
    reply: `<b>Get ROOT access in Termux</b> without rooting your phone

🎥 https://youtu.be/WCwOhcLFxSA`,
  },
  {
    patterns: ['andrax hacking', 'andrax'],
    reply: `<b>Andrax — Portable Hacking Machine for Android</b>

🎥 https://youtu.be/ZFhC9t_rxuc`,
  },
  {
    patterns: ['install adb', 'adb'],
    reply: `<b>Install ADB sploit in Termux without root</b>

🎥 https://youtu.be/mJQuQ4UHku0`,
  },
  {
    patterns: [
      'facebook hack',
      'hack facebook',
      'instagram hack',
      'hack instagram',
      'instagram hacking',
    ],
    reply: `<b>Hack Instagram, Facebook, Snapchat, Telegram</b>

🎥 https://youtu.be/_fC0Eju8uMo`,
  },
  {
    patterns: ['insta id ban', 'instagram account ban', 'report instagram'],
    reply: `<b>Report & Ban Instagram ID Permanently</b> 🎯

🎥 https://youtu.be/NEyK-4Mv8Ac`,
  },
  {
    patterns: ['whatsapp hack', 'hack whatsapp'],
    reply: `<b>Hack WhatsApp without touching their phone</b> 🤖

🎥 https://fb.watch/cuiRNh3Qoh/`,
  },
  {
    patterns: ['whatsapp unban'],
    reply: `<b>Unban WhatsApp account</b>

🎥 https://youtu.be/lmhm4pCPidU`,
  },
  {
    patterns: [
      'report fb account',
      'report facebook',
      'facebook account hacked',
      'recover facebook account',
    ],
    reply: `<b>Recover Hacked Facebook / Report Fake FB Account</b>

🎥 https://youtu.be/QHB5FKnSVis`,
  },
  {
    patterns: ['hide link'],
    reply: `<b>Hide a Phishing Link behind a genuine URL</b>

🎥 https://youtu.be/aKyKYL-GM90`,
  },
  {
    patterns: ['hacking link'],
    reply: `<b>What are Hacking Links and how they work</b>

🎥 https://youtu.be/istQKYc1ebw`,
  },
  {
    patterns: ['ngrok masking'],
    reply: `<b>Hide a Phishing Link under a genuine website</b>

🎥 https://youtu.be/nNLS_f8BS88`,
  },
  {
    patterns: ['install ngrok', 'ngrok'],
    reply: `<b>Install Ngrok in Termux</b>

🎥 https://fb.watch/bOz6eBZcHF/`,
  },
  {
    patterns: ['fake email'],
    reply: `<b>Get unlimited Free Fake Emails</b>

🎥 https://youtu.be/_xa02jswUZ4`,
  },
  {
    patterns: ['email bombing'],
    reply: `<b>Email Bombing in Termux Android</b>

🎥 https://youtu.be/FytQ_YCir0c`,
  },
  {
    patterns: ['virtual phone'],
    reply: `<b>Make a Virtual Android on your Phone</b>

🎥 https://youtu.be/BqaLJM357CM`,
  },
  {
    patterns: ['recover photos'],
    reply: `<b>Recover any deleted photos</b>

🎥 https://youtu.be/iITgUcE3V1I`,
  },
  {
    patterns: ['premium app'],
    reply: `<b>Get premium apps for free</b>

🎥 https://youtu.be/j-Vd2zGL8NM`,
  },
  {
    patterns: ['earn money online'],
    reply: `<b>Earn money online sitting at home</b> 🤯

🎥 https://youtu.be/BRHr50K4BEk`,
  },
  {
    patterns: ['metasploit'],
    reply: `<b>Install Metasploit in Termux in 3 minutes</b> 🚀

🎥 https://youtu.be/BBT-T33Hf2k`,
  },
  {
    patterns: ['gmail hack', 'hack gmail', 'how to hack gmail'],
    reply: `<b>Hack anyone's Gmail password</b> 🔑

🎥 https://youtu.be/MlNrxlhuqXQ`,
  },
  {
    patterns: ['bug bounty'],
    reply: `<b>Bug Bounty 📱💸</b>

Part 1 🎥 https://youtu.be/8ICn2KeBzoU
Part 2 🎥 https://youtu.be/QI5Yg9PbO6k`,
  },
  {
    patterns: ['dictionary attack'],
    reply: `<b>Dictionary Attack commands:</b>

<code>git clone --depth=1 --branch=master https://www.github.com/landgrey/pydictor.git</code>
<code>cd pydictor</code>
<code>chmod +x pydictor.py</code>
<code>python pydictor.py</code>`,
  },
  {
    patterns: ['zphisher', 'zp hisher'],
    reply: `<b>Install Zphisher:</b>

<code>apt update</code>
<code>apt upgrade</code>
<code>apt install git php openssh curl -y</code>
<code>git clone https://github.com/htr-tech/zphisher</code>
<code>cd zphisher</code>
<code>chmod +x zphisher.sh</code>
<code>bash zphisher.sh</code>`,
  },
  {
    patterns: ['port forwarding'],
    reply: `<b>Port Forwarding in Android for Termux</b>

🎥 https://youtu.be/6NzFE_s3gok`,
  },
  {
    patterns: ['hacking apps'],
    reply: `<b>Banned apps for hacking purposes</b>

🎥 https://youtu.be/cpg_oj7W2iU`,
  },
  {
    patterns: ['sim cloning'],
    reply: `<b>SIM card cloning & how hackers use it</b>

🎥 https://youtu.be/mUQo2C3jHwE`,
  },
  {
    patterns: ['termux tool'],
    reply: `<b>Termux Tool — bunch of hacking tools</b>

🎥 https://youtu.be/lnCfrutxfgM`,
  },
  {
    patterns: ['android pentesting'],
    reply: `<b>Android Pentesting with Termux</b> 🕵️

🎥 https://youtu.be/niyI-LJlnWw`,
  },
  {
    patterns: ['how to hack website'],
    reply: `<b>Hack any website / get info from URL or IP</b>

🎥 https://youtu.be/maLmsAfh7S8`,
  },
  {
    patterns: ['password hack'],
    reply: `<b>How social media passwords get hacked & how to stay safe</b> 🔐

🎥 https://youtu.be/lA8s2-Tgj5Y`,
  },
  {
    patterns: ['rat tool'],
    reply: `<b>Hack Android with undetectable RAT</b>

✅ SMS · Calls · Contacts
✅ Record Screen · Live Location
✅ WhatsApp · Social Accounts
✅ Camera · Storage

🎥 https://youtu.be/thFhazjd_8c`,
  },
  {
    patterns: ['zip cracker'],
    reply: `<b>Crack any Zip File password</b> 🗜️

🎥 https://youtu.be/6_VDrJAJyuE`,
  },
  {
    patterns: ['server'],
    reply: `<b>Create your own server for free internet</b>

🎥 https://youtu.be/_g4UzbD4nlU`,
  },
  {
    patterns: ['youtube', 'yt video'],
    reply: `<b>Subscribe to our Channels 💕</b>

🎥 https://youtube.com/channel/UCXnBZRpLD7QzcJsUKBF-cKw
🎥 https://youtube.com/channel/UCEey4KPWqWGGktb4Me8exeA
🎥 https://youtube.com/channel/UCdoWbP5TmqnrbpenTF7npSA

https://www.hackerscolonyofficial.blogspot.com`,
  },
];

/**
 * Emoji removal for bot replies.
 *
 * The rules were ported from the original standalone bot and are full of
 * decorative emoji (⚡ 🔥 👉 …). The site draws icons instead of emoji, so the
 * glyphs are dropped at display time — the stored copy stays untouched.
 */
// Surrogate pairs cover every emoji outside the BMP (the whole content is
// English), and the explicit BMP ranges cover ⚡ ✅ ➜ style symbols.
const EMOJI_RE =
  /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D\u20E3]/g;

export function stripEmoji(text: string): string {
  return text
    .replace(EMOJI_RE, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n');
}

/** Escapes everything — every reply/user string passes through this first. */
export function escapeBoltText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Renders a stored reply into the small HTML subset the bubbles style:
 * <b>…</b> -> strong, <code>…</code> -> command chip, bare URLs -> links.
 * Nothing is trusted: the text is escaped first, and only the tags we emit
 * ourselves exist in the output.
 */
export function formatBoltHtml(text: string): string {
  let html = escapeBoltText(stripEmoji(text));
  html = html.replace(/&lt;b&gt;([\s\S]*?)&lt;\/b&gt;/g, '<strong>$1</strong>');
  html = html.replace(/\*\*([\s\S]*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(
    /&lt;code&gt;([\s\S]*?)&lt;\/code&gt;/g,
    '<code class="rounded border border-border bg-black/50 px-1.5 py-0.5 font-mono text-[12px] text-primary">$1</code>'
  );
  html = html.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  return html.replace(/\n/g, '<br>');
}

/**
 * A pattern matches when it is the whole message, or when a `*word*` variant
 * of it appears in the message as a whole word. `a//b` means "a or b".
 */
function matchesPattern(message: string, pattern: string): boolean {
  if (pattern.includes('//')) {
    return pattern.split('//').some((part) => matchesPattern(message, part));
  }

  const trimmed = pattern.trim();
  const isWildcardBoth =
    trimmed.startsWith('*') && trimmed.endsWith('*') && trimmed.length > 2;

  if (isWildcardBoth) {
    const core = trimmed.slice(1, -1);
    const escapedCore = core.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${escapedCore}(?:$|\\s|[!?.,])`, 'i').test(message);
  }

  const regexStr = trimmed
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\*/g, '.*');
  return new RegExp(`^${regexStr}$`, 'i').test(message);
}

/** Strict pass: exact equality first, then whole-word containment. */
function findRule(message: string): BoltRule | null {
  const lower = message.toLowerCase().trim();

  for (const rule of BOLT_RULES) {
    for (const pattern of rule.patterns) {
      if (lower === pattern.replace(/\*/g, '').toLowerCase().trim()) return rule;
    }
  }

  for (const rule of BOLT_RULES) {
    for (const pattern of rule.patterns) {
      if (matchesPattern(message, `*${pattern.replace(/\*/g, '')}*`)) return rule;
    }
  }

  return null;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }

  return dp[n];
}

/** Fuzzy pass: nearest keyword within a small edit distance. */
function findFuzzyRule(
  message: string
): { rule: BoltRule; keyword: string } | null {
  const input = message.toLowerCase().trim();
  if (input.length < 3 || input.length > 40) return null;

  let best: { rule: BoltRule; keyword: string; distance: number } | null = null;

  for (const rule of BOLT_RULES) {
    for (const pattern of rule.patterns) {
      const clean = pattern.replace(/\*/g, '').toLowerCase().trim();
      if (clean.length < 3) continue;

      const maxDist = Math.min(3, Math.max(2, Math.floor(clean.length / 3)));
      if (Math.abs(input.length - clean.length) > maxDist) continue;

      const distance = levenshtein(input, clean);
      if (distance <= maxDist && (!best || distance < best.distance)) {
        best = { rule, keyword: clean, distance };
      }
    }
  }

  return best ? { rule: best.rule, keyword: best.keyword } : null;
}

export interface BoltResolution {
  reply: string;
  /** Keyword the answer came from after a fuzzy match ("Do you mean X?"). */
  suggestion?: string;
}

/**
 * Resolves a command into a reply:
 *   1. exact / whole-word rule match,
 *   2. fuzzy "Do you mean X?" match,
 *   3. the older bot.js keyword engine (extra long-tail commands),
 *   4. the fallback card.
 */
export function resolveBoltReply(input: string): BoltResolution {
  const text = input.trim();
  if (!text) return { reply: BOLT_FALLBACK };

  const rule = findRule(text);
  if (rule) return { reply: rule.reply };

  const fuzzy = findFuzzyRule(text);
  if (fuzzy) return { reply: fuzzy.rule.reply, suggestion: fuzzy.keyword };

  const legacy = getBoltReply(text);
  // bolt-content signals "no answer" two ways: the placeholder used for menu
  // entries without a link, and its own fallback sentence. Both mean miss.
  if (!LEGACY_MISSES.some((miss) => legacy.includes(miss))) return { reply: legacy };

  return { reply: BOLT_FALLBACK };
}

const LEGACY_MISSES = ['no specific link available', 'Command not found'];

/** The "Do you mean ..." strip shown above a fuzzy reply. */
export function boltSuggestionStrip(keyword: string): string {
  return `<span class="text-[11px] text-muted-foreground">Do you mean</span><span class="font-mono text-[12px] font-semibold text-primary">"${escapeBoltText(
    keyword
  )}"</span><span class="text-[11px] text-muted-foreground">?</span>`;
}
