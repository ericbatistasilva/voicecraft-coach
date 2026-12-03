# VoiceCraft Coach — Practise Speaking & Singing with AI Feedback

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

**VoiceCraft Coach** is a frontend-only web app built for Pollinations Quest `#20022`. Practise singing, public speaking, or pronunciation right in your browser with real-time pitch & waveform visualization and personalized AI coaching powered by [pollinations.ai](https://pollinations.ai).

## Features

- **Real-Time Pitch & Note Tracker (Singing Mode)**: Uses Web Audio API autocorrelation to detect your live musical note (e.g. `A4`), cents off-pitch, and pitch stability percentage, plus a built-in reference piano tone generator.
- **Live Speech & Pacing Analyzer (Speaking & Pronunciation Modes)**: Measures speaking pace (WPM), tracks filler words, and captures live speech transcripts via Web Speech API.
- **AI Vocal & Speech Coaching**: Sends your session metrics and transcript to Pollinations models for specific feedback and a tailored next drill.
- **Pollinations Pay (BYOP)**: Official `<polli-connect>` component so users spend from their own Pollinations balance with zero manual API key pasting.
- **Bilingual UI (`EN` / `PT`) & Session Log**: Instant language toggle and local practice history.

## Running Locally

Static HTML/CSS/JS — no build step required:

```bash
npx serve .
```
