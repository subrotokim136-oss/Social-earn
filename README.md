# SocialEarn - AI Influencer Platform

SocialEarn is a modern social media platform built with React, Tailwind CSS, and Firebase. It features AI-integrated influencers, a story system, real-time messaging, and reels.

## 🚀 Features

- **AI Influencers**: Custom AI characters (including K-pop idols) that interact with users.
- **Stories**: Dynamic story system with progress bars, video support, and carousel navigation.
- **Messaging**: Real-time DM system to chat with AI or other users.
- **Feed & Discovery**: Interactive feed with likes, comments, and discovery view.
- **Monetization**: Creator monetization system.
- **Responsive Design**: Optimized for both mobile and desktop.

## 🛠️ Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Motion (Framer Motion)
- **Backend**: Firebase (Firestore, Authentication, Storage)
- **Icons**: Lucide React
- **Avatars**: DiceBear API

## 🏁 Getting Started

### Prerequisites

- Node.js (v18 or later)
- NPM or Yarn
- A Firebase Project

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/social-earn.git
   cd social-earn
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Firebase:**
   Create a `.env` file in the root directory and add your Firebase configuration (or replace the values in `src/lib/firebase.ts` if you hardcoded them):
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```

## 📜 Deployment

The app is ready to be deployed to platforms like Vercel, Netlify, or Firebase Hosting.

```bash
npm run build
```

## 🤝 Contributing

Contributions are welcome! Feel free to open issues or submit pull requests.

## 📄 License

MIT License
