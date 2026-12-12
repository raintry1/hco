/**
 * Hackers Colony GitHub tools catalog.
 *
 * Snapshot of the public repositories at github.com/Hackerscolonyofficial
 * (captured 2026-12-12). Descriptions and categories are curated; names,
 * URLs, languages and star counts come from the GitHub API. Update this file
 * when a new tool is published, then rebuild. The HiveMind `hco_resources`
 * tool reads the same list, so the page and the assistant stay in sync.
 */

export const HCO_GITHUB_URL = 'https://github.com/Hackerscolonyofficial';
export const HCO_TOOLS_UPDATED = '2026-12-12';

export const HCO_TOOL_CATEGORIES = [
  "OSINT & Recon",
  "Web Security",
  "Network & Wi-Fi",
  "Passwords & Cracking",
  "Phishing & Social Engineering",
  "AI & Automation",
  "Termux & Linux",
  "Forensics & Steganography",
  "Mobile & Messaging",
  "Learning & Utilities"
] as const;

export type HcoToolCategory = (typeof HCO_TOOL_CATEGORIES)[number];

export interface HcoTool {
  /** GitHub repository name. */
  name: string;
  /** One-line description shown on cards and to the assistant. */
  description: string;
  category: HcoToolCategory;
  /** Primary language reported by GitHub. */
  language?: string;
  stars: number;
  /** Canonical GitHub URL. */
  url: string;
  /** Optional video guide linked from the repository homepage. */
  guide?: string;
}

export const HCO_TOOLS: HcoTool[] = [
  { name: "HCO-Info-Finder", description: "IP and domain reconnaissance: IP location, hash lookup, HTTP grabber and more.", category: "OSINT & Recon", language: "Python", stars: 11, url: "https://github.com/Hackerscolonyofficial/HCO-Info-Finder" },
  { name: "HCO-Location-Finder", description: "Location lookup and OSINT helper.", category: "OSINT & Recon", language: "Python", stars: 8, url: "https://github.com/Hackerscolonyofficial/HCO-Location-Finder" },
  { name: "HCO-Track-Phone", description: "Location-sharing demo that receives live device location through a Cloudflare tunnel.", category: "OSINT & Recon", language: "Python", stars: 8, url: "https://github.com/Hackerscolonyofficial/HCO-Track-Phone" },
  { name: "HCO-NUMBER-INFO", description: "Phone-number intelligence: validation, carrier, region, timezone and number type in one CLI.", category: "OSINT & Recon", language: "Python", stars: 5, url: "https://github.com/Hackerscolonyofficial/HCO-NUMBER-INFO" },
  { name: "HCO-OSINT", description: "OSINT starter toolkit for social and username footprint research.", category: "OSINT & Recon", language: "Python", stars: 4, url: "https://github.com/Hackerscolonyofficial/HCO-OSINT" },
  { name: "HCO-NumX", description: "Phone-number intelligence tool (HCO-NumX Pro).", category: "OSINT & Recon", language: "HTML", stars: 3, url: "https://github.com/Hackerscolonyofficial/HCO-NumX" },
  { name: "HCO-DataSnag", description: "Data collection and OSINT helper for Termux.", category: "OSINT & Recon", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-DataSnag" },
  { name: "HCO-GHunt", description: "GitHub account and OSINT reconnaissance utility (HCO-OSINT PRO).", category: "OSINT & Recon", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-GHunt" },
  { name: "HCO-Social-Check", description: "Multi-platform username OSINT scanner.", category: "OSINT & Recon", language: "Python", stars: 1, url: "https://github.com/Hackerscolonyofficial/HCO-Social-Check" },
  { name: "HCO-BUG-HUNTER", description: "Web security assessment toolkit for authorized recon and bug-bounty reporting.", category: "Web Security", language: "Python", stars: 8, url: "https://github.com/Hackerscolonyofficial/HCO-BUG-HUNTER", guide: "https://youtube.com/@hackers_colony_tech?si=1FPgob0BbxZW40po" },
  { name: "HCO-COOKIE-STEALER", description: "Browser cookie extraction demo for educational security testing.", category: "Web Security", language: "Python", stars: 5, url: "https://github.com/Hackerscolonyofficial/HCO-COOKIE-STEALER" },
  { name: "HCO-Web-Sentry", description: "Web vulnerability scanner and reconnaissance helper for ethical testing.", category: "Web Security", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-Web-Sentry" },
  { name: "HCO-SECRET-SENTINEL", description: "Passive secret scanner for websites, public GitHub repos and local projects.", category: "Web Security", language: "Python", stars: 0, url: "https://github.com/Hackerscolonyofficial/HCO-SECRET-SENTINEL" },
  { name: "HCO-WifiSnag", description: "Wi-Fi security testing toolkit for Termux and Linux.", category: "Network & Wi-Fi", language: "Python", stars: 16, url: "https://github.com/Hackerscolonyofficial/HCO-WifiSnag" },
  { name: "HCO-MITM-Attack", description: "Man-in-the-middle attack simulation lab for learning network security.", category: "Network & Wi-Fi", language: "Python", stars: 3, url: "https://github.com/Hackerscolonyofficial/HCO-MITM-Attack" },
  { name: "HCO-Remote-Admin", description: "Educational remote-administration demo built with Python sockets.", category: "Network & Wi-Fi", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-Remote-Admin", guide: "https://youtube.com/@hackers_colony_tech?si=jPAsmVexbYkoGyG_" },
  { name: "HCO-Phone-Connect", description: "Phone connection utility for Termux.", category: "Network & Wi-Fi", language: "Python", stars: 0, url: "https://github.com/Hackerscolonyofficial/HCO-Phone-Connect" },
  { name: "HCO-Wifi-SPY", description: "Wi-Fi security testing utility for Termux.", category: "Network & Wi-Fi", language: "Python", stars: 0, url: "https://github.com/Hackerscolonyofficial/HCO-Wifi-SPY" },
  { name: "BrutXInsta", description: "Instagram brute-force testing tool for authorized account-security audits.", category: "Passwords & Cracking", language: "Python", stars: 19, url: "https://github.com/Hackerscolonyofficial/BrutXInsta" },
  { name: "BrutXGmail", description: "Gmail brute-force testing tool for authorized account-security audits.", category: "Passwords & Cracking", language: "Python", stars: 12, url: "https://github.com/Hackerscolonyofficial/BrutXGmail" },
  { name: "BrutXFB", description: "Facebook brute-force testing tool for authorized account-security audits.", category: "Passwords & Cracking", language: "Python", stars: 10, url: "https://github.com/Hackerscolonyofficial/BrutXFB" },
  { name: "HCO-Gmail-Recovery", description: "Gmail account-recovery helper script for Termux and Linux.", category: "Passwords & Cracking", language: "Shell", stars: 6, url: "https://github.com/Hackerscolonyofficial/HCO-Gmail-Recovery" },
  { name: "HCO-Wordlist", description: "Simple wordlist maker for password testing, CTFs and lab work.", category: "Passwords & Cracking", stars: 6, url: "https://github.com/Hackerscolonyofficial/HCO-Wordlist" },
  { name: "HCO-Zip_Crack", description: "ZIP password auditing tool with dictionary support.", category: "Passwords & Cracking", language: "Python", stars: 6, url: "https://github.com/Hackerscolonyofficial/HCO-Zip_Crack" },
  { name: "HCO-Bruteforce-X", description: "Password-auditing framework for password-protected PDF files.", category: "Passwords & Cracking", language: "Python", stars: 4, url: "https://github.com/Hackerscolonyofficial/HCO-Bruteforce-X", guide: "https://youtube.com/@hackers_colony_tech?si=k-zWpfXGJ-0pGyYC" },
  { name: "HCO-Pass-Finder", description: "Password finding and auditing utility for Termux.", category: "Passwords & Cracking", language: "Python", stars: 3, url: "https://github.com/Hackerscolonyofficial/HCO-Pass-Finder" },
  { name: "HCO-Wordlist-Generator", description: "Wordlist generator for password testing and CTFs.", category: "Passwords & Cracking", language: "Python", stars: 1, url: "https://github.com/Hackerscolonyofficial/HCO-Wordlist-Generator" },
  { name: "HCO-Phisher", description: "Phishing simulation toolkit with 35+ templates for security-awareness training.", category: "Phishing & Social Engineering", language: "HTML", stars: 19, url: "https://github.com/Hackerscolonyofficial/HCO-Phisher" },
  { name: "HCO-SocailKit", description: "Social-media OSINT and automation toolkit for Termux.", category: "Phishing & Social Engineering", language: "Python", stars: 15, url: "https://github.com/Hackerscolonyofficial/HCO-SocailKit" },
  { name: "HCO-Phish", description: "Phishing awareness and testing toolkit for Termux.", category: "Phishing & Social Engineering", language: "Python", stars: 11, url: "https://github.com/Hackerscolonyofficial/HCO-Phish" },
  { name: "HCO-Prank", description: "Browser-based phone-lock prank page for fun and awareness demos.", category: "Phishing & Social Engineering", language: "HTML", stars: 10, url: "https://github.com/Hackerscolonyofficial/HCO-Prank" },
  { name: "HCO-InstaReport", description: "Instagram reporting helper tool for Termux.", category: "Phishing & Social Engineering", language: "Python", stars: 6, url: "https://github.com/Hackerscolonyofficial/HCO-InstaReport" },
  { name: "HCO-Cam-Tam", description: "Camera capture demo that works through a Cloudflare tunnel, for consented testing.", category: "Phishing & Social Engineering", language: "Python", stars: 5, url: "https://github.com/Hackerscolonyofficial/HCO-Cam-Tam" },
  { name: "HCO-Fake-Tracker", description: "Camera, location and device prank tracker for consented awareness demos.", category: "Phishing & Social Engineering", language: "Python", stars: 4, url: "https://github.com/Hackerscolonyofficial/HCO-Fake-Tracker" },
  { name: "HCO-OTP-Snag", description: "OTP phishing simulation for security-awareness training.", category: "Phishing & Social Engineering", language: "Python", stars: 3, url: "https://github.com/Hackerscolonyofficial/HCO-OTP-Snag" },
  { name: "HCO-MUSK", description: "Consent-first surprise-link toolkit with camera previews and location sharing.", category: "Phishing & Social Engineering", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-MUSK" },
  { name: "hco-camera", description: "Browser camera demo page for awareness and testing.", category: "Phishing & Social Engineering", language: "HTML", stars: 0, url: "https://github.com/Hackerscolonyofficial/hco-camera" },
  { name: "HCO-Matrix", description: "AI command-line assistant for Termux and Linux, focused on code and cybersecurity.", category: "AI & Automation", language: "Python", stars: 10, url: "https://github.com/Hackerscolonyofficial/HCO-Matrix" },
  { name: "HCO-CYBER-Ai-Assistant", description: "Free cybersecurity learning and troubleshooting assistant for Termux and Linux.", category: "AI & Automation", language: "Python", stars: 3, url: "https://github.com/Hackerscolonyofficial/HCO-CYBER-Ai-Assistant", guide: "https://youtube.com/@hackers_colony_tech?si=B2xVJOPqQXS6kYmx" },
  { name: "HCO-Termux-Ai-Assistant", description: "Beginner-friendly security diagnostics assistant for Android and Termux.", category: "AI & Automation", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-Termux-Ai-Assistant", guide: "https://youtube.com/@hackers_colony_tech?si=PjMJ2cM5y-UdgREZ" },
  { name: "HCO-NETHUNTER", description: "Kali NetHunter installer for Termux with a Rich terminal UI.", category: "Termux & Linux", language: "Python", stars: 5, url: "https://github.com/Hackerscolonyofficial/HCO-NETHUNTER" },
  { name: "HCO-KALI-Termux", description: "One-file Kali Linux (XFCE + VNC) installer for Termux, no root required.", category: "Termux & Linux", language: "Shell", stars: 4, url: "https://github.com/Hackerscolonyofficial/HCO-KALI-Termux" },
  { name: "HCO-NEXUS", description: "Single-file recon framework for Termux with red-team and blue-team views.", category: "Termux & Linux", language: "Shell", stars: 3, url: "https://github.com/Hackerscolonyofficial/HCO-NEXUS" },
  { name: "HCO-Terminal", description: "Termux dashboard with shortcuts and tutorials for ethical-hacking learners.", category: "Termux & Linux", language: "Python", stars: 3, url: "https://github.com/Hackerscolonyofficial/HCO-Terminal" },
  { name: "HCO-Anon-Termux", description: "Tor-based anonymity setup for Termux.", category: "Termux & Linux", language: "Shell", stars: 0, url: "https://github.com/Hackerscolonyofficial/HCO-Anon-Termux" },
  { name: "HCO-Terminal-Pro", description: "Extended Termux terminal dashboard.", category: "Termux & Linux", language: "Python", stars: 0, url: "https://github.com/Hackerscolonyofficial/HCO-Terminal-Pro" },
  { name: "HCO-Meta-X", description: "Image forensics and OSINT utility that extracts 22+ metadata and fingerprint fields.", category: "Forensics & Steganography", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-Meta-X", guide: "https://youtube.com/@hackers_colony_tech?si=GuaTHcpliwhHFwzf" },
  { name: "HCO-Photo-Hide", description: "Steganography tool for hiding encrypted data inside images.", category: "Forensics & Steganography", language: "Python", stars: 1, url: "https://github.com/Hackerscolonyofficial/HCO-Photo-Hide" },
  { name: "HCO-Steganography", description: "AES-256 encrypted messaging with secure links and steganographic delivery.", category: "Forensics & Steganography", language: "Python", stars: 1, url: "https://github.com/Hackerscolonyofficial/HCO-Steganography" },
  { name: "HCO-MetaLoad", description: "Metadata extraction and loading utility.", category: "Forensics & Steganography", language: "Python", stars: 0, url: "https://github.com/Hackerscolonyofficial/HCO-MetaLoad" },
  { name: "WaCrasher", description: "WhatsApp crash testing tool for Termux. Use only on your own devices.", category: "Mobile & Messaging", language: "Python", stars: 49, url: "https://github.com/Hackerscolonyofficial/WaCrasher" },
  { name: "HCO-FreeFire-Hacks", description: "Free Fire account-security demonstration tool, published for awareness only.", category: "Mobile & Messaging", language: "PHP", stars: 12, url: "https://github.com/Hackerscolonyofficial/HCO-FreeFire-Hacks" },
  { name: "HCO-sms-bomber", description: "SMS bomber prank tool for consented testing only.", category: "Mobile & Messaging", language: "Python", stars: 7, url: "https://github.com/Hackerscolonyofficial/HCO-sms-bomber" },
  { name: "HCO-BGMI-Hacks", description: "BGMI account-security demonstration tool, published for awareness only.", category: "Mobile & Messaging", language: "PHP", stars: 5, url: "https://github.com/Hackerscolonyofficial/HCO-BGMI-Hacks" },
  { name: "HCO-BGMI-Recovery", description: "BGMI account-recovery helper that prepares support requests.", category: "Mobile & Messaging", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-BGMI-Recovery" },
  { name: "HCO-7_Tools", description: "Seven-tool starter pack for learning ethical hacking in Termux.", category: "Learning & Utilities", language: "Python", stars: 17, url: "https://github.com/Hackerscolonyofficial/HCO-7_Tools" },
  { name: "HCO_ZIPPER.py", description: "Python ZIP utility for Termux and Linux.", category: "Learning & Utilities", language: "Python", stars: 8, url: "https://github.com/Hackerscolonyofficial/HCO_ZIPPER.py" },
  { name: "HCO-ENGINE", description: "Flask learning project showing dynamic forms and real-time terminal interaction.", category: "Learning & Utilities", language: "HTML", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-ENGINE" },
  { name: "HCO-Python-Tutor", description: "Step-by-step Python learning CLI with challenges, progress tracking and an AI tutor.", category: "Learning & Utilities", language: "Python", stars: 2, url: "https://github.com/Hackerscolonyofficial/HCO-Python-Tutor", guide: "https://youtube.com/@hackers_colony_tech?si=m3l2kARea-rPfXoQ" },
  { name: "HCO-CEH-VERSE", description: "Ethical-hacking learning environment for Android and Termux.", category: "Learning & Utilities", language: "Shell", stars: 1, url: "https://github.com/Hackerscolonyofficial/HCO-CEH-VERSE" },
];

/** Categories in display order, with the number of tools in each. */
export const HCO_TOOL_CATEGORY_COUNTS = HCO_TOOL_CATEGORIES.map((category) => ({
  category,
  count: HCO_TOOLS.filter((tool) => tool.category === category).length,
})).filter((entry) => entry.count > 0);

/** Total number of public HCO tools in this catalog. */
export const HCO_TOOL_COUNT = HCO_TOOLS.length;
