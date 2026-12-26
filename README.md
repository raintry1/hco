# 🏴‍☠️ HCO — Hackers Colony Official

A community-driven blog platform for developers and cybersecurity enthusiasts. Share knowledge, publish articles, and build a stronger security community.

## 🌟 Overview

HCO (Hackers Colony Official) is a serious technology/cybersecurity publication where practitioners share knowledge through articles on web security, cryptography, reverse engineering, malware analysis, DevOps security, secure programming, and security careers. The platform features a clean, responsive design with a dark modern interface and neon-purple accent on charcoal/black backgrounds.

## ✨ Features

- **📚 Blog Articles**: Read and publish cybersecurity articles
- **🏷️ Category System**: Organized content by security domains
- **🔍 Search Functionality**: Find articles by topic, tag, or author
- **👤 User Profiles**: Author bios and post collections
- **💫 Dark Theme**: Eye-comfortable dark mode interface
- **📱 Responsive Design**: Works seamlessly on mobile and desktop
- **🔒 SEO Optimized**: Full search engine optimization with metadata

## 🛠️ Tech Stack

- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS
- **Backend**: Express.js, Node.js
- **UI Components**: shadcn/ui-style components, Radix UI primitives
- **Icons**: Lucide React
- **Monorepo**: npm workspaces with shared types package

## 📁 Repository Structure

```
hco/
├── package.json              # Root workspace config
├── README.md                # This file
├── HCO_SPEC.md              # Phase 1 specification
├── apps/
│   ├── api/                 # Express backend
│   └── web/                 # Next.js frontend
├── packages/
│   └── shared/              # Shared TypeScript types
└── new.md                   # Agent instructions
```

## 🚀 Quick Start

```bash
# Install all dependencies
npm install

# Start development server
npm run dev

# Frontend: http://localhost:3000
# Backend:  http://localhost:4040
```

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Run frontend & backend concurrently |
| `npm run dev:web` | Frontend only (port 3000) |
| `npm run dev:api` | Backend only (port 4040) |
| `npm run build:web` | Production build |
| `npm run build:api` | Build backend |
| `npm run lint:web` | Lint frontend |
| `npm run typecheck:web` | TypeScript check frontend |

## 📦 API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | API health check |

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

## 📞 Contact

- **GitHub**: [@raintry1](https://github.com/raintry1)
- **Repository**: [https://github.com/raintry1/hco](https://github.com/raintry1/hco)
- **Documentation**: See `HCO_SPEC.md` for detailed phase specifications

---

⚡ **Community-driven cybersecurity publication** - Made with ❤️ for developers