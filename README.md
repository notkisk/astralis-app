# 🚀 Astralis

### *We couldn't afford a trip to space... so we built the next best thing.*

**An AI-powered interactive 3D Solar System & Star Explorer**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![Three.js](https://img.shields.io/badge/Three.js-WebGL-black?logo=three.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![R3F](https://img.shields.io/badge/React%20Three%20Fiber-3D-orange)
![License](https://img.shields.io/badge/License-MIT-green)

Explore planets, stars, and the universe through beautiful real-time graphics, cinematic interactions, and contextual AI.

</div>

---

## 🌌 Overview

Astralis is a modern web-based space exploration experience built with React Three Fiber and Three.js.

Instead of treating astronomy like a static encyclopedia, Astra turns it into an interactive journey where users can freely fly through the Solar System, inspect planets in 3D, explore their internal structures, visit famous stars, and ask an AI assistant questions about everything they discover.

HOW WE BUILT ASTRALIS WITH CODEX AND GPT-5.6

We built Astralis through short development loops with Codex and GPT-5.6.

Codex worked inside the repository. GPT-5.6 helped reason about product behavior, camera systems, state flow, tests, and user experience.

OUR WORKFLOW

1. We described one feature or bug in plain language.
2. Codex inspected the related React, Three.js, Zustand, and test files.
3. GPT-5.6 traced state changes and camera ownership across each scene.
4. Codex edited the source files and added regression tests.
5. We ran lint, the full test suite, and a production build.
6. We reviewed the result and repeated the loop.

PROJECT EXAMPLES

We linked the AI assistant to the active black hole observatory context.

We connected pause and speed controls to the black hole simulation clock.

We replaced unstable camera direction blending with quaternion rotation.

We kept nebula wheel zoom local to its focused target.

We added tests for camera transitions, deep-sky focus, AI context, and scene state.

CURRENT VERIFICATION

117 automated tests pass.

The production Vite build succeeds.

Lint completes with no errors.

HOW TO USE THE SAME PROCESS

Give Codex one clear outcome.

Include exact steps to reproduce each bug.

Ask for regression tests with every fix.

Run npm test, npm run lint, and npm run build before review.

Keep camera ownership explicit. One controller should drive the camera during each transition.

Keep API secrets on the server. Never place provider keys behind a VITE_ prefix.

Codex handled repository edits, test execution, and build checks. GPT-5.6 supported reasoning and implementation decisions. Human review set priorities and judged each interaction.

The shipped Astra assistant uses the Qwen API. Codex and GPT-5.6 supported development of the project.

---

# ✨ Features

## 🪐 Interactive Solar System

- Real-time animated Solar System
- Freely orbit, pan and zoom
- Fly Mode for spaceship-like navigation
- Smooth cinematic camera transitions
- Time controls (Pause / Play / Speed)

---

## 🌍 Planet Explorer

Explore every planet with detailed scientific information.

Includes:

- Radius
- Mass
- Gravity
- Atmosphere
- Temperature
- Moons
- Rotation
- Orbital period
- Interesting facts

---

## 🔬 Planet Internal Structure

One of Astra's signature features.

Inspect realistic interactive cutaway views of planets including:

- Earth
- Mercury
- Venus
- Mars
- Jupiter
- Saturn
- Uranus
- Neptune

Visualize:

- Crust
- Mantle
- Core
- Gas layers
- Ice layers

using realistic shaders, lighting and textures.

---

## ⭐ Star Explorer

Travel beyond our Solar System and visit famous stars including:

- Sirius
- Betelgeuse
- Rigel
- Proxima Centauri
- Earendel
- Stephenson 2-18
- UY Scuti
- R136a1
- and many more...

Each star contains:

- Classification
- Distance
- Radius
- Mass
- Luminosity
- Temperature
- Age
- Interesting facts

---

## 🤖 AI Science Assistant

Ask questions directly about the object you're exploring.

For deployment, Netlify uses the included `netlify/functions/ask.mjs` route and
the `/api/ask` redirect in `netlify.toml`. Configure `QWEN_API_KEY`,
`QWEN_BASE_URL`, and `QWEN_MODEL` in Netlify with Functions scope (or all
scopes), then trigger a new deploy. These values are read only by the server
function; never configure provider credentials with a `VITE_` prefix. Local
development and `npm run preview` load the same server-only values from `.env`.

Examples:

- Why is Mars red?
- Why does Saturn have rings?
- Could humans live here?
- Compare Jupiter with Earth.
- Explain this like I'm 10.

Built-in questions return instantly, while custom questions are answered using an LLM.

---

## 🌠 Deep Space Environment

Beautiful procedural space environment featuring:

- HDR skybox
- Thousands of stars
- Constellation overlay
- Asteroid belt
- Comets
- Meteors
- Atmospheric effects
- Bloom
- Cinematic post-processing

---

## 🎬 Cinematic Experience

Designed to feel like a futuristic spacecraft navigation system.

Includes:

- Smooth camera interpolation
- Dynamic framing
- Premium UI animations
- Context-aware side panels
- Immersive lighting
- Beautiful transitions

---

# 🛠 Tech Stack

- React
- TypeScript
- Vite
- Three.js
- React Three Fiber
- Drei
- Postprocessing
- TailwindCSS
- Zustand

AI

- Alibaba Cloud Qwen API (OpenAI Compatible)

---

# 🚀 Getting Started

Clone the repository

```bash
git clone https://github.com/yourusername/astralis.git
```

Install dependencies

```bash
npm install
```

Start development

```bash
npm run dev
```

Build

```bash
npm run build
```

---

---

# 🎯 Vision

Most astronomy applications feel like digital textbooks.

Astra aims to transform learning about space into an immersive interactive experience where graphics, education and AI work together.

Rather than simply reading about planets, users can explore them.

Rather than searching for information, users can ask questions naturally.

---

# 🔮 Roadmap

- 🌌 Galaxy Explorer
- 🛰 Space mission timeline
- 🌍 Exoplanet systems
- 🌙 More moons
- 🧭 Scientifically accurate night sky
- 🚀 Surface exploration mode
- 🥽 VR support
- 👥 Multiplayer classroom mode

---

# 📸 Screenshots
<h2 align="center">Screenshots</h2>

<p align="center">
  <img src="https://github.com/user-attachments/assets/c651a2ee-8077-47c8-9376-c1d2db3b327d" width="49%" alt="Screenshot 1" />
  <img src="https://github.com/user-attachments/assets/574c56b4-c966-4482-97e2-13610fe1c6e0" width="49%" alt="Screenshot 2" />
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/901c773d-6507-481e-a474-abb4ad260757" width="49%" alt="Screenshot 3" />
  <img src="https://github.com/user-attachments/assets/5eea9e00-e7ab-41b8-8a2b-bf9cb36d75c4" width="49%" alt="Screenshot 4" />
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/eecb9b9d-e9b7-48a0-a456-81ef98a1fbf2" width="49%" alt="Screenshot 5" />
  <img src="https://github.com/user-attachments/assets/92923143-2f82-4b09-8005-d7963093ea1a" width="49%" alt="Screenshot 6" />
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/06a5f9c8-9285-4b4b-8c7c-7e51f5bff9f4" width="49%" alt="Screenshot 7" />
  <img src="https://github.com/user-attachments/assets/4ceec0a2-42f1-4123-bf17-b0ba5acd1e17" width="49%" alt="Screenshot 8" />
</p>

---


# 🤝 Contributing

Contributions, suggestions and feature requests are always welcome.

Feel free to open an issue or submit a pull request.

---

# 📜 License

This project is released under the MIT License.

---

<div align="center">

### ⭐ If you enjoyed Astralis, consider giving it a star!


</div>
